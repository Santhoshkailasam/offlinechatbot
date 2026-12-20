import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Platform,
  Animated,
  ScrollView,
  Modal,
  Alert,
  Keyboard,
} from "react-native";
import * as Clipboard from "expo-clipboard";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";

// Lazy-load expo-speech-recognition so the app still opens in Expo Go
let ExpoSpeechRecognitionModule = null;
try {
  ExpoSpeechRecognitionModule =
    require("expo-speech-recognition").ExpoSpeechRecognitionModule;
} catch {
  ExpoSpeechRecognitionModule = null;
}
import AsyncStorage from "@react-native-async-storage/async-storage";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import {
  loadModel,
  generateResponse,
  stopGeneration,
} from "../utils/llamaService";
import { StatusBar } from "expo-status-bar";
import InteractiveLogo from "../components/InteractiveLogo";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
// ─── Theme Palettes ──────────────────────────────────────────────────────────
const DARK = {
  bg: "#0B0D12",
  card: "#141821",
  border: "#222938",
  gold: "#D4AF5A",
  goldDim: "#80662C",
  goldSoft: "rgba(212,175,90,0.14)",
  user: "#1E2B47",
  userBorder: "#314876",
  text: "#F3F4F6",
  muted: "#8B95A7",
  panel: "#0E1118",
  panelItem: "#151A24",
  panelActive: "#1E2636",
  overlay: "rgba(0,0,0,0.65)",
  toggleTrack: "#222938",
  danger: "#2E1518",
  dangerText: "#F87171",
  sendIcon: "#0B0D12",
  inputBg: "#1C2230",
  composerShadow: 0.4,
  bubbleShadow: 0.25,
};

const LIGHT = {
  bg: "#FAF9F6",
  card: "#FFFFFF",
  border: "#E6E1D6",
  gold: "#9E7218",
  goldDim: "#C9A145",
  goldSoft: "rgba(158,114,24,0.10)",
  user: "#E8EFFD",
  userBorder: "#C5D6F7",
  text: "#18181B",
  muted: "#6E6A61",
  panel: "#F3F1EC",
  panelItem: "#FFFFFF",
  panelActive: "#ECE7DC",
  overlay: "rgba(15,15,20,0.35)",
  toggleTrack: "#DBD5C9",
  danger: "#FEE2E2",
  dangerText: "#B91C1C",
  sendIcon: "#FFFFFF",
  inputBg: "#F1EEE7",
  composerShadow: 0.1,
  bubbleShadow: 0.06,
};

const QUICK_PROMPTS = [
  { icon: "bulb-outline", label: "Explain edge AI simply" },
  { icon: "code-slash-outline", label: "Write a JS debounce function" },
  { icon: "swap-horizontal-outline", label: "React vs React Native" },
  { icon: "list-outline", label: "5 daily focus tips" },
];

const AI_MODES = [
  { id: "assistant", label: "Assistant", desc: "Brief & direct answers", icon: "sparkles-outline" },
  { id: "teacher", label: "Teacher", desc: "Step-by-step explanations", icon: "school-outline" },
  { id: "coder", label: "Coder", desc: "Clean code & debugging", icon: "code-slash-outline" },
];

const ACTION_TEMPLATES = [
  { icon: "document-text-outline", label: "Summarize", prefix: "Summarize this: " },
  { icon: "bulb-outline", label: "Explain simply", prefix: "Explain simply: " },
  { icon: "bug-outline", label: "Fix code", prefix: "Fix this code:\n" },
  { icon: "language-outline", label: "Translate", prefix: "Translate to English: " },
];

// ─── Animated Loading Bubble ──────────────────────────────────────────────────
function AnimatedLoadingBubble({ C }) {
  const floatAnims = [
    useRef(new Animated.Value(0)).current,
    useRef(new Animated.Value(0)).current,
    useRef(new Animated.Value(0)).current,
  ];

  useEffect(() => {
    const anims = floatAnims.map((anim, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 150),
          Animated.timing(anim, {
            toValue: 1,
            duration: 400,
            useNativeDriver: true,
          }),
          Animated.timing(anim, {
            toValue: 0,
            duration: 400,
            useNativeDriver: true,
          }),
          Animated.delay(300 - i * 100),
        ]),
      ),
    );
    Animated.parallel(anims).start();
    return () => anims.forEach((a) => a.stop());
  }, []);

  return (
    <Animated.View
      style={{
        flexDirection: "row",
        marginBottom: 12,
        alignItems: "flex-end",
        justifyContent: "flex-start",
        opacity: 1,
      }}
    >
      <View
        style={{
          width: 28,
          height: 28,
          borderRadius: 14,
          backgroundColor: C.card,
          borderWidth: 1,
          borderColor: C.goldDim,
          alignItems: "center",
          justifyContent: "center",
          marginRight: 8,
          marginBottom: 2,
        }}
      >
        <Text style={{ fontSize: 11, color: C.gold }}>✦</Text>
      </View>

      <View
        style={{
          maxWidth: "78%",
          borderRadius: 16,
          paddingHorizontal: 16,
          paddingVertical: 14,
          backgroundColor: C.card,
          borderWidth: 1,
          borderColor: C.border,
          borderBottomLeftRadius: 4,
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
        }}
      >
        {floatAnims.map((anim, i) => (
          <Animated.View
            key={i}
            style={{
              width: 7,
              height: 7,
              borderRadius: 3.5,
              backgroundColor: C.gold,
              transform: [
                {
                  translateY: anim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, -8],
                  }),
                },
                {
                  scale: anim.interpolate({
                    inputRange: [0, 0.5, 1],
                    outputRange: [1, 1.3, 1],
                  }),
                },
              ],
            }}
          />
        ))}
      </View>
    </Animated.View>
  );
}

// ─── Format Response Text for Better UI ─────────────────────────────────────
function FormattedText({ text, C }) {
  // Split text by double newlines (sections) and single newlines (lines)
  const sections = text.split(/\n\n+/);

  return (
    <View>
      {sections.map((section, sectionIdx) => {
        const lines = section.split(/\n/);
        return (
          <View
            key={sectionIdx}
            style={{ marginBottom: sectionIdx !== sections.length - 1 ? 8 : 0 }}
          >
            {lines.map((line, lineIdx) => {
              const isBold = line.match(/^[A-Z][a-z\s]+:|^\d+\.|^[•\-*]/);
              const isPaddedPoint = line.match(/^\s+[A-Z•\-*]/);

              return (
                <Text
                  key={lineIdx}
                  style={{
                    fontSize: 14,
                    color: C.text,
                    lineHeight: 20,
                    letterSpacing: 0.1,
                    fontWeight: isBold ? "600" : "400",
                    marginLeft: isPaddedPoint ? 12 : 0,
                    marginBottom: line.trim() === "" ? 4 : 2,
                  }}
                >
                  {line}
                </Text>
              );
            })}
          </View>
        );
      })}
    </View>
  );
}

// ─── Message Bubble ───────────────────────────────────────────────────────────
function MessageBubble({ item, C }) {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(12)).current;
  const isUser = item.sender === "user";
  const [copied, setCopied] = useState(false);
  const isLoading = item.text === "...";

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 320,
        delay: 40,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 320,
        delay: 40,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const handleCopy = async () => {
    try {
      await Clipboard.setStringAsync(item.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000); // Reset after 2 seconds
    } catch (err) {
      console.log("❌ Copy error:", err);
    }
  };

  // Show animated loading bubble instead of regular message
  if (isLoading) {
    return <AnimatedLoadingBubble C={C} />;
  }

  return (
    <Animated.View
      style={{
        flexDirection: "row",
        marginBottom: 12,
        alignItems: "flex-end",
        justifyContent: isUser ? "flex-end" : "flex-start",
        opacity: fadeAnim,
        transform: [{ translateY: slideAnim }],
      }}
    >
      {!isUser && (
        <View
          style={{
            width: 28,
            height: 28,
            borderRadius: 14,
            backgroundColor: C.card,
            borderWidth: 1,
            borderColor: C.goldDim,
            alignItems: "center",
            justifyContent: "center",
            marginRight: 8,
            marginBottom: 2,
          }}
        >
          <Text style={{ fontSize: 11, color: C.gold }}>✦</Text>
        </View>
      )}

      <View
        style={{
          maxWidth: "80%",
          borderRadius: 18,
          paddingHorizontal: 14,
          paddingVertical: 11,
          backgroundColor: isUser ? C.user : C.card,
          borderWidth: 1,
          borderColor: isUser ? C.userBorder : C.border,
          borderBottomRightRadius: isUser ? 4 : 18,
          borderBottomLeftRadius: isUser ? 18 : 4,
          shadowColor: "#000",
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: C.bubbleShadow,
          shadowRadius: 6,
          elevation: 2,
        }}
      >
        {isUser ? (
          <Text
            style={{
              fontSize: 15,
              color: C.text,
              lineHeight: 22,
              letterSpacing: 0.1,
            }}
          >
            {item.text}
          </Text>
        ) : (
          <FormattedText text={item.text} C={C} />
        )}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            marginTop: 5,
            gap: 4,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Text style={{ fontSize: 10, color: C.muted, letterSpacing: 0.5 }}>
              {new Date(parseInt(item.id)).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </Text>
            {/* Sent checkmark for user messages */}
            {isUser && <Text style={{ fontSize: 11, color: C.gold }}>✓</Text>}
          </View>

          {/* Copy button */}
          <TouchableOpacity
            onPress={handleCopy}
            accessibilityLabel="Copy message"
            style={{
              padding: 5,
              borderRadius: 7,
              backgroundColor: copied ? C.goldSoft : "transparent",
              borderWidth: 1,
              borderColor: copied ? C.gold : C.border,
            }}
            activeOpacity={0.7}
          >
            <MaterialCommunityIcons
              name={copied ? "check-circle" : "content-copy"}
              size={14}
              color={copied ? C.gold : C.muted}
            />
          </TouchableOpacity>
        </View>
      </View>
    </Animated.View>
  );
}

// ─── Theme Toggle ─────────────────────────────────────────────────────────────
function ThemeToggle({ isDark, onToggle, C }) {
  const anim = useRef(new Animated.Value(isDark ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(anim, {
      toValue: isDark ? 1 : 0,
      duration: 250,
      useNativeDriver: false,
    }).start();
  }, [isDark]);
  const knobX = anim.interpolate({ inputRange: [0, 1], outputRange: [2, 20] });

  return (
    <TouchableOpacity onPress={onToggle} activeOpacity={0.8}>
      <View
        style={{
          width: 44,
          height: 26,
          borderRadius: 13,
          backgroundColor: isDark ? C.goldDim : C.toggleTrack,
          justifyContent: "center",
          paddingHorizontal: 2,
          borderWidth: 1,
          borderColor: C.goldDim,
        }}
      >
        <Animated.View
          style={{
            width: 20,
            height: 20,
            borderRadius: 10,
            backgroundColor: C.gold,
            transform: [{ translateX: knobX }],
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={{ fontSize: 10 }}>{isDark ? "🌙" : "☀️"}</Text>
        </Animated.View>
      </View>
    </TouchableOpacity>
  );
}

// ─── Side Panel ───────────────────────────────────────────────────────────────
function SidePanel({
  visible,
  onClose,
  sessions,
  currentId,
  onSelectSession,
  onDeleteSession,
  onNewChat,
  isDark,
  onToggleTheme,
  C,
}) {
  const slideAnim = useRef(new Animated.Value(-300)).current;

  useEffect(() => {
    Animated.timing(slideAnim, {
      toValue: visible ? 0 : -300,
      duration: 280,
      useNativeDriver: true,
    }).start();
  }, [visible]);

  const confirmDelete = (id) => {
    Alert.alert(
      "Delete Chat",
      "Are you sure you want to delete this conversation?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => onDeleteSession(id),
        },
      ],
    );
  };

  const confirmDeleteAll = () => {
    Alert.alert(
      "Clear All History",
      "Delete all conversations? This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete All",
          style: "destructive",
          onPress: () => {
            sessions.forEach((s) => onDeleteSession(s.id));
            onClose();
          },
        },
      ],
    );
  };

  const getPreview = (messages) => {
    const first = messages.find((m) => m.sender === "user");
    return first
      ? first.text.slice(0, 38) + (first.text.length > 38 ? "…" : "")
      : "New conversation";
  };

  const getDateLabel = (session) => {
    if (!session.messages.length) return "Just now";
    const ts = parseInt(session.messages[0].id);
    return new Date(ts).toLocaleDateString([], {
      month: "short",
      day: "numeric",
    });
  };

  return (
    <Modal
      transparent
      visible={visible}
      animationType="none"
      onRequestClose={onClose}
    >
      <View style={{ flex: 1, flexDirection: "row" }}>
        {/* Dim overlay */}
        <TouchableOpacity
          style={{ flex: 1, backgroundColor: C.overlay }}
          onPress={onClose}
          activeOpacity={1}
        />
        {/* Sliding Panel */}
        <Animated.View
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            bottom: 0,
            width: 288,
            backgroundColor: C.panel,
            transform: [{ translateX: slideAnim }],
            borderRightWidth: StyleSheet.hairlineWidth,
            borderRightColor: C.border,
          }}
        >
          <SafeAreaView
            style={{ flex: 1, backgroundColor: C.bg }}
            edges={["top"]}
          >
            {/* Panel Header */}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingHorizontal: 18,
                paddingVertical: 15,
                borderBottomWidth: StyleSheet.hairlineWidth,
                borderBottomColor: C.border,
              }}
            >
              <Text
                style={{
                  fontSize: 15,
                  fontWeight: "700",
                  color: C.gold,
                  letterSpacing: 2.5,
                }}
              >
                HISTORY
              </Text>
              <TouchableOpacity
                onPress={onClose}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Text style={{ fontSize: 18, color: C.muted }}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* New Chat Button */}
            <TouchableOpacity
              onPress={() => {
                onNewChat();
                onClose();
              }}
              activeOpacity={0.75}
              style={{
                flexDirection: "row",
                alignItems: "center",
                marginHorizontal: 14,
                marginTop: 14,
                marginBottom: 10,
                paddingVertical: 11,
                paddingHorizontal: 14,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: C.gold,
                gap: 10,
              }}
            >
              <View
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 12,
                  backgroundColor: C.gold,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text
                  style={{
                    color: C.sendIcon,
                    fontSize: 18,
                    fontWeight: "600",
                    lineHeight: 24,
                  }}
                >
                  +
                </Text>
              </View>
              <Text
                style={{
                  color: C.gold,
                  fontSize: 14,
                  letterSpacing: 0.5,
                  fontWeight: "500",
                }}
              >
                New Chat
              </Text>
            </TouchableOpacity>

            {/* Section Label */}
            {sessions.length > 0 && (
              <Text
                style={{
                  color: C.muted,
                  fontSize: 10,
                  letterSpacing: 1.5,
                  textTransform: "uppercase",
                  marginHorizontal: 18,
                  marginBottom: 6,
                }}
              >
                Recent
              </Text>
            )}

            {/* Session List */}
            <ScrollView
              style={{ flex: 1 }}
              showsVerticalScrollIndicator={false}
            >
              {sessions.length === 0 ? (
                <Text
                  style={{
                    color: C.muted,
                    textAlign: "center",
                    marginTop: 40,
                    fontSize: 13,
                    lineHeight: 20,
                  }}
                >
                  No conversations yet.{"\n"}Start chatting!
                </Text>
              ) : (
                // Reverse to show newest first
                [...sessions].reverse().map((session) => {
                  const isActive = session.id === currentId;
                  return (
                    <View
                      key={session.id}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        marginHorizontal: 14,
                        marginBottom: 6,
                        borderRadius: 10,
                        backgroundColor: isActive ? C.panelActive : C.panelItem,
                        borderWidth: 1,
                        borderColor: isActive ? C.goldDim : C.border,
                        overflow: "hidden",
                      }}
                    >
                      {/* Active indicator strip */}
                      {isActive && (
                        <View
                          style={{
                            width: 3,
                            alignSelf: "stretch",
                            backgroundColor: C.gold,
                          }}
                        />
                      )}
                      <TouchableOpacity
                        style={{
                          flex: 1,
                          paddingVertical: 11,
                          paddingHorizontal: 12,
                        }}
                        onPress={() => {
                          onSelectSession(session.id);
                          onClose();
                        }}
                        activeOpacity={0.7}
                      >
                        <Text
                          style={{
                            color: C.text,
                            fontSize: 13,
                            fontWeight: "500",
                            marginBottom: 3,
                          }}
                          numberOfLines={1}
                        >
                          {getPreview(session.messages)}
                        </Text>
                        <View
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 5,
                          }}
                        >
                          <Text style={{ color: C.muted, fontSize: 11 }}>
                            {getDateLabel(session)}
                          </Text>
                          <Text style={{ color: C.muted, fontSize: 11 }}>
                            ·
                          </Text>
                          <Text style={{ color: C.muted, fontSize: 11 }}>
                            {session.messages.length} msg
                            {session.messages.length !== 1 ? "s" : ""}
                          </Text>
                        </View>
                      </TouchableOpacity>
                      {/* Delete single */}
                      <TouchableOpacity
                        onPress={() => confirmDelete(session.id)}
                        style={{
                          paddingVertical: 14,
                          paddingHorizontal: 13,
                          borderLeftWidth: StyleSheet.hairlineWidth,
                          borderLeftColor: C.border,
                        }}
                        hitSlop={{ top: 4, bottom: 4 }}
                      >
                        <Ionicons name="trash" size={18} color={C.dangerText} />
                      </TouchableOpacity>
                    </View>
                  );
                })
              )}
              <View style={{ height: 16 }} />
            </ScrollView>

            {/* Appearance / Theme Toggle Row */}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                marginHorizontal: 14,
                marginBottom: 10,
                paddingVertical: 10,
                paddingHorizontal: 14,
                borderRadius: 10,
                backgroundColor: C.panelItem,
                borderWidth: 1,
                borderColor: C.border,
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Ionicons
                  name={isDark ? "moon-outline" : "sunny-outline"}
                  size={16}
                  color={C.gold}
                />
                <Text
                  style={{
                    color: C.text,
                    fontSize: 13,
                    fontWeight: "500",
                  }}
                >
                  {isDark ? "Dark Mode" : "Light Mode"}
                </Text>
              </View>
              <ThemeToggle isDark={isDark} onToggle={onToggleTheme} C={C} />
            </View>

            {/* Clear All Footer */}
            {sessions.length > 0 && (
              <TouchableOpacity
                onPress={confirmDeleteAll}
                style={{
                  marginHorizontal: 14,
                  marginBottom: 12,
                  paddingVertical: 11,
                  borderRadius: 10,
                  backgroundColor: C.danger,
                  borderWidth: 1,
                  borderColor: C.dangerText + "44",
                  alignItems: "center",
                  flexDirection: "row",
                  justifyContent: "center",
                  gap: 8,
                }}
              >
                <Ionicons name="trash" size={18} color={C.dangerText} />
                <Text
                  style={{
                    color: C.dangerText,
                    fontSize: 13,
                    fontWeight: "500",
                  }}
                >
                  Clear All History
                </Text>
              </TouchableOpacity>
            )}
          </SafeAreaView>
        </Animated.View>
      </View>
    </Modal>
  );
}

// ─── Root Export ──────────────────────────────────────────────────────────────
export default function App() {
  return (
    <SafeAreaProvider>
      <ChatScreen />
    </SafeAreaProvider>
  );
}

// ─── Chat Screen ──────────────────────────────────────────────────────────────
function ChatScreen() {
  const [isDark, setIsDark] = useState(true);
  const C = isDark ? DARK : LIGHT;

  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [inputFocused, setInputFocused] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);

  // sessions: Array<{ id: string, messages: Message[] }>
  const [sessions, setSessions] = useState([]);
  const [currentSessionId, setCurrentSessionId] = useState(null);
  const [isInitialized, setIsInitialized] = useState(false);

  const currentChat =
    sessions.find((s) => s.id === currentSessionId)?.messages ?? [];

  const flatListRef = useRef();
  const sendScale = useRef(new Animated.Value(1)).current;
  const shouldContinueStreaming = useRef(true);
  const currentBotMsgId = useRef(null);
  const [isListening, setIsListening] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [personality, setPersonality] = useState("assistant");
  const [attachedDoc, setAttachedDoc] = useState(null);
  const [toastMsg, setToastMsg] = useState(null);

  const handleAttachDocument = async () => {
    setActionsOpen(false);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["text/plain", "text/markdown", "text/csv", "application/json"],
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      const raw = await FileSystem.readAsStringAsync(asset.uri);
      const maxChars = 4000;
      const content =
        raw.length > maxChars ? raw.slice(0, maxChars) + "\n...[truncated]" : raw;
      setAttachedDoc({
        name: asset.name || "document.txt",
        content,
        truncated: raw.length > maxChars,
      });
      showToast(`Attached: ${asset.name || "document.txt"}`);
    } catch (err) {
      Alert.alert(
        "Unable to Read File",
        "Please select a plain text file (.txt, .md, .csv, or .json).",
      );
    }
  };
  const chatFadeAnim = useRef(new Animated.Value(1)).current;
  const toastAnim = useRef(new Animated.Value(0)).current;

  const showToast = (text) => {
    setToastMsg(text);
    toastAnim.setValue(0);
    Animated.sequence([
      Animated.timing(toastAnim, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.delay(1400),
      Animated.timing(toastAnim, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true,
      }),
    ]).start(() => setToastMsg(null));
  };

  useEffect(() => {
    if (!ExpoSpeechRecognitionModule?.addListener) return undefined;
    const subs = [
      ExpoSpeechRecognitionModule.addListener("start", () =>
        setIsListening(true),
      ),
      ExpoSpeechRecognitionModule.addListener("end", () =>
        setIsListening(false),
      ),
      ExpoSpeechRecognitionModule.addListener("result", (event) => {
        const transcript = event?.results?.[0]?.transcript;
        if (transcript) setMessage(transcript);
      }),
      ExpoSpeechRecognitionModule.addListener("error", (event) => {
        setIsListening(false);
        if (
          event?.error &&
          event.error !== "no-speech" &&
          event.error !== "aborted"
        ) {
          showToast(`Voice error: ${event.error}`);
        }
      }),
    ];
    return () => subs.forEach((s) => s?.remove?.());
  }, []);

  const handleVoicePress = async () => {
    if (!ExpoSpeechRecognitionModule) {
      Alert.alert(
        "Voice Input Unavailable",
        "Voice-to-text works inside your installed APK (not Expo Go).",
      );
      return;
    }
    try {
      if (isListening) {
        ExpoSpeechRecognitionModule.stop();
        setIsListening(false);
        return;
      }
      const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!perm?.granted) {
        Alert.alert(
          "Microphone Permission",
          "Please allow microphone access to use voice-to-text.",
        );
        return;
      }
      ExpoSpeechRecognitionModule.start({
        lang: "en-US",
        interimResults: true,
        continuous: false,
      });
    } catch (err) {
      setIsListening(false);
      Alert.alert(
        "Voice Input Unavailable",
        "Could not start speech recognition on this device.",
      );
    }
  };

  useEffect(() => {
    const initialize = async () => {
      await initSessions();
      loadModel();
      setIsInitialized(true);
    };
    initialize();
  }, []);

  // ── Persistence ──────────────────────────────────────────────────────────────
  const initSessions = async () => {
    try {
      const raw = await AsyncStorage.getItem("aria_sessions_v2");
      console.log(
        "📂 Loading sessions from storage...",
        raw ? "Found" : "Not found",
      );
      if (raw) {
        const parsed = JSON.parse(raw);
        console.log("✅ Loaded", parsed.length, "session(s)");
        if (parsed.length > 0) {
          // Create a new blank session for current chat
          const newSessionId = Date.now().toString();
          const newSession = { id: newSessionId, messages: [] };
          
          // Add new session to saved sessions (at the end)
          const updated = [...parsed, newSession];
          
          setSessions(updated);
          setCurrentSessionId(newSessionId);
          
          // Save updated list with new session
          await AsyncStorage.setItem("aria_sessions_v2", JSON.stringify(updated));
          console.log("✨ Created new session:", newSessionId);
          console.log("💾 Previous sessions preserved:", parsed.length);
          return;
        }
      }
    } catch (err) {
      console.log("❌ Session load error:", err);
    }
    // First launch — create blank session
    console.log("➕ Creating new session (first launch)");
    const id = Date.now().toString();
    const initial = [{ id, messages: [] }];
    setSessions(initial);
    setCurrentSessionId(id);
    await AsyncStorage.setItem("aria_sessions_v2", JSON.stringify(initial));
  };

  const persist = (updated) => {
    AsyncStorage.setItem("aria_sessions_v2", JSON.stringify(updated)).catch(
      () => {},
    );
  };

  // ── Session Helpers ───────────────────────────────────────────────────────────
  const createNewSession = () => {
    const id = Date.now().toString();
    Animated.sequence([
      Animated.timing(chatFadeAnim, {
        toValue: 0.3,
        duration: 120,
        useNativeDriver: true,
      }),
      Animated.timing(chatFadeAnim, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }),
    ]).start();
    setSessions((prev) => {
      const updated = [...prev, { id, messages: [] }];
      persist(updated);
      return updated;
    });
    setCurrentSessionId(id);
    setMessage("");
    setPanelOpen(false); // Auto-close panel on new chat
    showToast("New chat started");
  };

  const selectSession = (id) => setCurrentSessionId(id);

  const deleteSession = (id) => {
    setSessions((prev) => {
      const updated = prev.filter((s) => s.id !== id);
      // Always keep at least one session
      if (updated.length === 0) {
        const newId = Date.now().toString();
        const fresh = [{ id: newId, messages: [] }];
        persist(fresh);
        setCurrentSessionId(newId);
        return fresh;
      }
      persist(updated);
      if (id === currentSessionId) {
        setCurrentSessionId(updated[updated.length - 1].id);
      }
      return updated;
    });
    setPanelOpen(false); // Auto-close panel on delete
  };

  const updateCurrentMessages = (updater, shouldPersist = true) => {
    setSessions((prev) => {
      const updated = prev.map((s) =>
        s.id === currentSessionId ? { ...s, messages: updater(s.messages) } : s,
      );
      if (shouldPersist) {
        persist(updated);
      }
      return updated;
    });
  };

  // ── Send ─────────────────────────────────────────────────────────────────────
  const pressSend = () => {
    Animated.sequence([
      Animated.timing(sendScale, {
        toValue: 0.85,
        duration: 80,
        useNativeDriver: true,
      }),
      Animated.timing(sendScale, {
        toValue: 1,
        duration: 130,
        useNativeDriver: true,
      }),
    ]).start();
    sendMessage();
  };

  const stopMessage = async () => {
    shouldContinueStreaming.current = false;
    await stopGeneration();
    // Update the message to show stopped indicator
    if (currentBotMsgId.current) {
      updateCurrentMessages((prev) =>
        prev.map((msg) =>
          msg.id === currentBotMsgId.current
            ? {
                ...msg,
                text:
                  msg.text === "..."
                    ? "⛔ Generation stopped"
                    : msg.text + " [stopped]",
              }
            : msg,
        ),
      );
    }
    setLoading(false);
  };

  const sendMessage = async () => {
    if (!isInitialized || !currentSessionId || (!message.trim() && !attachedDoc)) return;
    shouldContinueStreaming.current = true; // Reset flag
    const docSnapshot = attachedDoc;
    const rawUserText = message.trim() || `Summarize ${docSnapshot.name}`;
    const displayText = docSnapshot
      ? `📎 ${docSnapshot.name}\n${rawUserText}`
      : rawUserText;
    const promptText = docSnapshot
      ? `Document (${docSnapshot.name}):\n"""\n${docSnapshot.content}\n"""\n\nUser request: ${rawUserText}`
      : rawUserText;

    const userMsg = {
      id: Date.now().toString(),
      text: displayText,
      sender: "user",
    };
    updateCurrentMessages((prev) => [...prev, userMsg]);
    setMessage("");
    setAttachedDoc(null);

    // Add bot message immediately with loading indicator
    const botMsgId = Date.now().toString() + "b";
    currentBotMsgId.current = botMsgId; // Store for stop button
    const placeholderMsg = {
      id: botMsgId,
      text: "...",
      sender: "bot",
    };
    updateCurrentMessages((prev) => [...prev, placeholderMsg], false);
    setLoading(true);

    try {
      const aiReply = await generateResponse(promptText, personality, (partial) => {
        if (!shouldContinueStreaming.current) return;
        updateCurrentMessages(
          (prev) =>
            prev.map((msg) =>
              msg.id === botMsgId ? { ...msg, text: partial } : msg,
            ),
          false,
        );
      });

      if (!shouldContinueStreaming.current) {
        updateCurrentMessages(
          (prev) =>
            prev.map((msg) =>
              msg.id === botMsgId
                ? {
                    ...msg,
                    text:
                      msg.text === "..."
                        ? "⛔ Generation stopped"
                        : msg.text,
                  }
                : msg,
            ),
          true,
        );
      } else {
        updateCurrentMessages(
          (prev) =>
            prev.map((msg) =>
              msg.id === botMsgId ? { ...msg, text: aiReply } : msg,
            ),
          true,
        );
      }
    } catch (err) {
      // Update placeholder with error message
      updateCurrentMessages((prev) =>
        prev.map((msg) =>
          msg.id === botMsgId
            ? {
                ...msg,
                text: "❌ Unable to process your request at this time.",
              }
            : msg,
        ),
      );
    } finally {
      setLoading(false);
      shouldContinueStreaming.current = false;
      currentBotMsgId.current = null;
    }
  };

  const isEmpty = currentChat.length === 0 && !loading;
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    const showSub = Keyboard.addListener("keyboardDidShow", (e) => {
      setKeyboardHeight(e.endCoordinates.height);
    });

    const hideSub = Keyboard.addListener("keyboardDidHide", () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={["top"]}>
      <StatusBar style={isDark ? "light" : "dark"} />
      {/* Side Panel */}
      <SidePanel
        visible={panelOpen}
        onClose={() => setPanelOpen(false)}
        sessions={sessions}
        currentId={currentSessionId}
        onSelectSession={selectSession}
        onDeleteSession={deleteSession}
        onNewChat={createNewSession}
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
        C={C}
      />

      {/* ── Header ───────────────────────────────────────────────────────────── */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 14,
          paddingVertical: 10,
          backgroundColor: C.bg,
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: C.border,
        }}
      >
        {/* Rounded Menu Button */}
        <TouchableOpacity
          onPress={() => setPanelOpen(true)}
          accessibilityLabel="Open chat history"
          activeOpacity={0.75}
          style={{
            width: 40,
            height: 40,
            borderRadius: 12,
            backgroundColor: C.card,
            borderWidth: 1,
            borderColor: C.border,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons name="menu" size={21} color={C.gold} />
        </TouchableOpacity>

        {/* Clean Centered Title */}
        <View style={{ alignItems: "center" }}>
          <Text
            style={{
              fontSize: 18,
              letterSpacing: 1.2,
              color: C.text,
              fontWeight: "700",
            }}
          >
            Kintlo AI
          </Text>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 5,
              marginTop: 2,
            }}
          >
            <View
              style={{
                width: 6,
                height: 6,
                borderRadius: 3,
                backgroundColor: "#22C55E",
              }}
            />
            <Text
              style={{
                fontSize: 10,
                letterSpacing: 0.9,
                color: C.muted,
                textTransform: "uppercase",
                fontWeight: "600",
              }}
            >
              Offline · {personality}
            </Text>
          </View>
        </View>

        {/* Right: New Chat Button */}
        <TouchableOpacity
          onPress={createNewSession}
          accessibilityLabel="New chat"
          activeOpacity={0.75}
          style={{
            width: 40,
            height: 40,
            borderRadius: 12,
            backgroundColor: C.card,
            borderWidth: 1,
            borderColor: C.border,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons name="create-outline" size={19} color={C.gold} />
        </TouchableOpacity>
      </View>

      {/* Actions & AI Mode Sheet */}
      <Modal
        transparent
        visible={actionsOpen}
        animationType="fade"
        onRequestClose={() => setActionsOpen(false)}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setActionsOpen(false)}
          style={{
            flex: 1,
            backgroundColor: C.overlay,
            justifyContent: "flex-end",
          }}
        >
          <TouchableOpacity
            activeOpacity={1}
            style={{
              backgroundColor: C.panel,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              borderTopWidth: 1,
              borderColor: C.border,
              paddingHorizontal: 18,
              paddingTop: 14,
              paddingBottom: 28,
            }}
          >
            <View
              style={{
                width: 36,
                height: 4,
                borderRadius: 2,
                backgroundColor: C.border,
                alignSelf: "center",
                marginBottom: 16,
              }}
            />

            {/* Sheet Header */}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 16,
              }}
            >
              <Text
                style={{
                  fontSize: 16,
                  fontWeight: "700",
                  color: C.text,
                  letterSpacing: 0.3,
                }}
              >
                Actions
              </Text>
              <TouchableOpacity
                onPress={() => setActionsOpen(false)}
                accessibilityLabel="Close actions menu"
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 15,
                  backgroundColor: C.card,
                  borderWidth: 1,
                  borderColor: C.border,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ionicons name="close" size={16} color={C.muted} />
              </TouchableOpacity>
            </View>

            {/* Primary Attachment Tile */}
            <TouchableOpacity
              onPress={handleAttachDocument}
              activeOpacity={0.75}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                paddingHorizontal: 14,
                paddingVertical: 13,
                borderRadius: 16,
                backgroundColor: C.card,
                borderWidth: 1,
                borderColor: C.border,
                marginBottom: 18,
              }}
            >
              <View
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 12,
                  backgroundColor: C.goldSoft,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ionicons name="document-attach-outline" size={20} color={C.gold} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: "600", color: C.text }}>
                  Attach Document
                </Text>
                <Text style={{ fontSize: 11, color: C.muted, marginTop: 1 }}>
                  .txt · .md · .csv · .json (offline)
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={C.muted} />
            </TouchableOpacity>

            {/* AI Mode — Compact 3-Column Segmented Picker */}
            <Text
              style={{
                fontSize: 10,
                fontWeight: "700",
                letterSpacing: 1.4,
                color: C.muted,
                textTransform: "uppercase",
                marginBottom: 8,
              }}
            >
              AI Mode
            </Text>
            <View
              style={{
                flexDirection: "row",
                gap: 8,
                marginBottom: 18,
              }}
            >
              {AI_MODES.map((mode) => {
                const active = personality === mode.id;
                return (
                  <TouchableOpacity
                    key={mode.id}
                    onPress={() => {
                      setPersonality(mode.id);
                      setActionsOpen(false);
                      showToast(`Mode: ${mode.label}`);
                    }}
                    activeOpacity={0.75}
                    style={{
                      flex: 1,
                      alignItems: "center",
                      justifyContent: "center",
                      paddingVertical: 12,
                      paddingHorizontal: 6,
                      borderRadius: 14,
                      backgroundColor: active ? C.goldSoft : C.card,
                      borderWidth: 1,
                      borderColor: active ? C.gold : C.border,
                      gap: 5,
                    }}
                  >
                    <Ionicons
                      name={mode.icon}
                      size={18}
                      color={active ? C.gold : C.muted}
                    />
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: active ? "700" : "500",
                        color: active ? C.gold : C.text,
                      }}
                    >
                      {mode.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Quick Actions — 2x2 Grid */}
            <Text
              style={{
                fontSize: 10,
                fontWeight: "700",
                letterSpacing: 1.4,
                color: C.muted,
                textTransform: "uppercase",
                marginBottom: 8,
              }}
            >
              Quick Actions
            </Text>
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                justifyContent: "space-between",
                rowGap: 8,
              }}
            >
              {ACTION_TEMPLATES.map((tpl) => (
                <TouchableOpacity
                  key={tpl.label}
                  onPress={() => {
                    setMessage(tpl.prefix);
                    setActionsOpen(false);
                  }}
                  activeOpacity={0.75}
                  style={{
                    width: "48.5%",
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 8,
                    paddingHorizontal: 12,
                    paddingVertical: 12,
                    borderRadius: 14,
                    backgroundColor: C.card,
                    borderWidth: 1,
                    borderColor: C.border,
                  }}
                >
                  <Ionicons name={tpl.icon} size={16} color={C.gold} />
                  <Text
                    style={{
                      fontSize: 13,
                      color: C.text,
                      fontWeight: "500",
                    }}
                  >
                    {tpl.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Subtle Toast Banner */}
      {toastMsg && (
        <Animated.View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 68,
            alignSelf: "center",
            zIndex: 20,
            paddingHorizontal: 14,
            paddingVertical: 7,
            borderRadius: 16,
            backgroundColor: C.card,
            borderWidth: 1,
            borderColor: C.goldDim,
            opacity: toastAnim,
            transform: [
              {
                translateY: toastAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-8, 0],
                }),
              },
            ],
          }}
        >
          <Text style={{ color: C.gold, fontSize: 12, fontWeight: "600" }}>
            {toastMsg}
          </Text>
        </Animated.View>
      )}

      {/* ── Chat List ─────────────────────────────────────────────────────────── */}
      <Animated.View style={{ flex: 1, opacity: chatFadeAnim }}>
      <FlatList
        ref={flatListRef}
        data={currentChat}
        renderItem={({ item }) => <MessageBubble item={item} C={C} />}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 },
          isEmpty && { flex: 1, justifyContent: "center" },
        ]}
        onContentSizeChange={() =>
          flatListRef.current?.scrollToEnd({ animated: true })
        }
        ListEmptyComponent={
          <View
            style={{
              alignItems: "center",
              paddingVertical: 40,
              paddingHorizontal: 22,
            }}
          >
            <View style={{ marginBottom: 18 }}>
              <InteractiveLogo
                size={76}
                state={isListening ? "listening" : loading ? "thinking" : "idle"}
                accent={C.gold}
                bg={C.card}
              />
            </View>
            <Text
              style={{
                fontSize: 22,
                fontWeight: "700",
                color: C.text,
                marginBottom: 8,
                letterSpacing: 0.2,
              }}
            >
              How can I assist you?
            </Text>
            <Text
              style={{
                fontSize: 13,
                color: C.muted,
                textAlign: "center",
                lineHeight: 20,
                marginBottom: 26,
                paddingHorizontal: 12,
              }}
            >
              Your private AI runs entirely on-device.{"\n"}No data ever leaves
              your phone.
            </Text>

            {/* Quick-start suggestion chips */}
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                justifyContent: "center",
                gap: 8,
                maxWidth: 340,
              }}
            >
              {QUICK_PROMPTS.map((item) => (
                <TouchableOpacity
                  key={item.label}
                  onPress={() => setMessage(item.label)}
                  activeOpacity={0.75}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    paddingHorizontal: 12,
                    paddingVertical: 9,
                    borderRadius: 14,
                    backgroundColor: C.card,
                    borderWidth: 1,
                    borderColor: C.border,
                    shadowColor: "#000",
                    shadowOffset: { width: 0, height: 1 },
                    shadowOpacity: C.bubbleShadow,
                    shadowRadius: 4,
                    elevation: 1,
                  }}
                >
                  <Ionicons name={item.icon} size={14} color={C.gold} />
                  <Text
                    style={{
                      fontSize: 12,
                      color: C.text,
                      fontWeight: "500",
                    }}
                  >
                    {item.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        }
        ListFooterComponent={null}
      />
      </Animated.View>

      {/* ── Input Composer ────────────────────────────────────────────────────── */}
      <View
        style={{
          paddingHorizontal: 14,
          paddingTop: 8,
          paddingBottom: 4,
          backgroundColor: C.bg,
        }}
      >
        {attachedDoc && (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              alignSelf: "flex-start",
              gap: 6,
              marginBottom: 8,
              paddingHorizontal: 10,
              paddingVertical: 6,
              borderRadius: 12,
              backgroundColor: C.goldSoft,
              borderWidth: 1,
              borderColor: C.goldDim,
              maxWidth: "90%",
            }}
          >
            <Ionicons name="document-text-outline" size={14} color={C.gold} />
            <Text
              numberOfLines={1}
              style={{ color: C.text, fontSize: 12, fontWeight: "500", flexShrink: 1 }}
            >
              {attachedDoc.name}
            </Text>
            <TouchableOpacity
              onPress={() => setAttachedDoc(null)}
              accessibilityLabel="Remove attached document"
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            >
              <Ionicons name="close-circle" size={16} color={C.muted} />
            </TouchableOpacity>
          </View>
        )}
        <View
          style={{
            flexDirection: "row",
            alignItems: "flex-end",
            backgroundColor: C.card,
            borderRadius: 28,
            borderWidth: 1,
            borderColor: inputFocused ? C.goldDim : C.border,
            paddingLeft: 6,
            paddingRight: 6,
            paddingVertical: 6,
            gap: 6,
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: C.composerShadow,
            shadowRadius: 12,
            elevation: 4,
          }}
        >
          {/* + Actions menu button inside composer */}
          <TouchableOpacity
            onPress={() => setActionsOpen(true)}
            accessibilityLabel="Open actions menu"
            activeOpacity={0.75}
            style={{
              width: 38,
              height: 38,
              borderRadius: 19,
              backgroundColor: C.inputBg,
              borderWidth: 1,
              borderColor: C.border,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons name="add" size={22} color={C.gold} />
          </TouchableOpacity>

          {/* Text input */}
          <TextInput
            style={{
              flex: 1,
              color: C.text,
              fontSize: 15,
              lineHeight: 21,
              minHeight: 38,
              maxHeight: 120,
              paddingHorizontal: 6,
              paddingVertical: 8,
              letterSpacing: 0.1,
            }}
            placeholder={isListening ? "Listening…" : "Message Kintlo AI…"}
            placeholderTextColor={isListening ? C.gold : C.muted}
            value={message}
            onChangeText={setMessage}
            editable={isInitialized}
            multiline
            onFocus={() => setInputFocused(true)}
            onBlur={() => setInputFocused(false)}
            maxLength={2000}
            returnKeyType="send"
            onSubmitEditing={pressSend}
          />

          {/* Voice-to-text button */}
          <TouchableOpacity
            onPress={handleVoicePress}
            accessibilityLabel={
              isListening ? "Stop voice input" : "Voice to text"
            }
            activeOpacity={0.75}
            style={{
              width: 36,
              height: 36,
              borderRadius: 18,
              backgroundColor: isListening ? C.danger : "transparent",
              borderWidth: isListening ? 1 : 0,
              borderColor: isListening ? C.dangerText : "transparent",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons
              name={isListening ? "mic" : "mic-outline"}
              size={20}
              color={isListening ? C.dangerText : C.muted}
            />
          </TouchableOpacity>

          {/* Send / Stop button */}
          <Animated.View style={{ transform: [{ scale: sendScale }] }}>
            <TouchableOpacity
              onPress={loading ? stopMessage : pressSend}
              disabled={!isInitialized || (!message.trim() && !attachedDoc && !loading)}
              accessibilityLabel={loading ? "Stop generation" : "Send message"}
              activeOpacity={0.85}
              style={{
                width: 38,
                height: 38,
                borderRadius: loading ? 12 : 19,
                backgroundColor: loading
                  ? C.danger
                  : !message.trim() && !attachedDoc
                    ? C.inputBg
                    : C.gold,
                alignItems: "center",
                justifyContent: "center",
                borderWidth: loading ? 1 : 0,
                borderColor: loading ? C.dangerText : "transparent",
              }}
            >
              {loading ? (
                <MaterialCommunityIcons
                  name="stop-circle"
                  size={20}
                  color={C.dangerText}
                />
              ) : (
                <Ionicons
                  name="arrow-up"
                  size={19}
                  color={!message.trim() ? C.muted : C.sendIcon}
                />
              )}
            </TouchableOpacity>
          </Animated.View>
        </View>
      </View>

      <Text
        style={{
          textAlign: "center",
          fontSize: 10,
          letterSpacing: 0.5,
          color: C.muted,
          paddingBottom: 8,
          paddingTop: 4,
          opacity: 0.6,
        }}
      >
        Kintlo AI runs locally · Nothing leaves your device
      </Text>
    </SafeAreaView>
  );
}
