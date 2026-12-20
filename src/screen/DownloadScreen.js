import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Dimensions,
  Alert,
  Image,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import InteractiveLogo from "../components/InteractiveLogo";
import { downloadModel } from "../utils/modelManager";
import { MODEL_NAME, MODEL_META } from "../utils/modelConfig";
import { Ionicons } from "@expo/vector-icons";

const { width } = Dimensions.get("window");
const RING_SIZE = 180;
const STROKE = 8;

function Particle({ delay }) {
  const y = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const x = useRef(Math.random() * width).current;
  const size = useRef(2 + Math.random() * 3).current;

  useEffect(() => {
    let cancelled = false;
    let currentAnim = null;

    const animate = () => {
      if (cancelled) return;
      y.setValue(0);
      opacity.setValue(0);
      currentAnim = Animated.sequence([
        Animated.delay(delay),
        Animated.parallel([
          Animated.timing(y, {
            toValue: -(120 + Math.random() * 80),
            duration: 3000 + Math.random() * 2000,
            useNativeDriver: true,
          }),
          Animated.sequence([
            Animated.timing(opacity, {
              toValue: 0.6,
              duration: 600,
              useNativeDriver: true,
            }),
            Animated.timing(opacity, {
              toValue: 0,
              duration: 2000,
              useNativeDriver: true,
            }),
          ]),
        ]),
      ]);
      currentAnim.start(({ finished }) => {
        if (finished && !cancelled) {
          animate();
        }
      });
    };
    animate();

    return () => {
      cancelled = true;
      currentAnim?.stop();
    };
  }, [delay, opacity, y]);

  return (
    <Animated.View
      style={{
        position: "absolute",
        bottom: 80,
        left: x,
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: "#c9a84c",
        opacity,
        transform: [{ translateY: y }],
      }}
    />
  );
}

function ProgressRing({ progress, downloading }) {
  const rotation = useRef(new Animated.Value(0)).current;
  const glowPulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    let rotateLoop = null;
    let pulseLoop = null;

    if (downloading) {
      rotateLoop = Animated.loop(
        Animated.timing(rotation, {
          toValue: 1,
          duration: 3000,
          useNativeDriver: true,
        }),
      );
      rotateLoop.start();

      pulseLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(glowPulse, {
            toValue: 1.15,
            duration: 1200,
            useNativeDriver: true,
          }),
          Animated.timing(glowPulse, {
            toValue: 1,
            duration: 1200,
            useNativeDriver: true,
          }),
        ]),
      );
      pulseLoop.start();
    } else {
      rotation.stopAnimation();
      glowPulse.stopAnimation();
    }

    return () => {
      rotateLoop?.stop();
      pulseLoop?.stop();
    };
  }, [downloading, glowPulse, rotation]);

  const spin = rotation.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  const pct = Math.round(progress * 100);
  const segments = 36;

  return (
    <Animated.View
      style={[styles.ringWrapper, { transform: [{ scale: glowPulse }] }]}
    >
      {/* Outer glow */}
      <View style={styles.ringGlow} />

      {/* Track ring */}
      <View style={styles.ringTrack} />

      {/* Spinning arc */}
      <Animated.View
        style={[styles.ringArc, { transform: [{ rotate: spin }] }]}
      />

      {/* Center content */}
      <View style={styles.ringCenter}>
        {downloading ? (
          <View style={{ alignItems: "center" }}>
            <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
              <Text style={styles.pctText}>{pct}</Text>
              <Text style={styles.pctSymbol}>%</Text>
            </View>
            <Text style={styles.ringStatus}>INSTALLING</Text>
          </View>
        ) : progress >= 1 ? (
          <View style={{ alignItems: "center", gap: 4 }}>
            <Ionicons name="checkmark-circle" size={44} color="#4ADE80" />
            <Text style={[styles.ringStatus, { color: "#4ADE80" }]}>READY</Text>
          </View>
        ) : (
          <View style={{ alignItems: "center", gap: 6 }}>
            <Ionicons name="download-outline" size={34} color="#D4AF5A" />
            <Text style={styles.ringStatus}>OFFLINE MODEL</Text>
          </View>
        )}
      </View>
    </Animated.View>
  );
}

export default function DownloadScreen({ onComplete }) {
  const [progress, setProgress] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const [done, setDone] = useState(false);

  const titleOpacity = useRef(new Animated.Value(0)).current;
  const titleY = useRef(new Animated.Value(24)).current;
  const cardOpacity = useRef(new Animated.Value(0)).current;
  const cardY = useRef(new Animated.Value(40)).current;
  const btnScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.stagger(160, [
      Animated.parallel([
        Animated.timing(titleOpacity, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(titleY, {
          toValue: 0,
          duration: 700,
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(cardOpacity, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(cardY, {
          toValue: 0,
          duration: 700,
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, []);

  const startDownload = async () => {
    Animated.sequence([
      Animated.timing(btnScale, {
        toValue: 0.94,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(btnScale, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start();

    setDownloading(true);
    const fileUri = await downloadModel(setProgress);
    setDownloading(false);

    if (fileUri) {
      setDone(true);
      // User taps Next to navigate — no auto redirect
    } else {
      Alert.alert(
        "Download Failed",
        "Please check your internet connection and try again.",
      );
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      <View style={styles.gridOverlay} />
      <View style={[styles.blob, styles.blobTop]} />
      <View style={[styles.blob, styles.blobBottom]} />

      {downloading &&
        [0, 400, 800, 1200, 1600, 2000].map((d, i) => (
          <Particle key={i} delay={d} />
        ))}

      <Animated.View
        style={[
          styles.header,
          { opacity: titleOpacity, transform: [{ translateY: titleY }] },
        ]}
      >
        <View style={styles.logoBadge}>
          <Image
            source={require("../../assets/kin-ai-icon.png")}
            style={styles.logoImg}
            resizeMode="cover"
          />
        </View>
        <Text style={styles.eyebrow}>KINTLO AI · OFFLINE AI</Text>
        <Text style={styles.title}>Kintlo AI</Text>
        <Text style={styles.subtitle}>
          Private AI that works offline
        </Text>
      </Animated.View>

      <Animated.View
        style={[
          styles.card,
          { opacity: cardOpacity, transform: [{ translateY: cardY }] },
        ]}
      >
        <View style={styles.cardShine} />

        <ProgressRing progress={progress} downloading={downloading} />

        <View style={styles.cardBody}>
          <View style={styles.modelRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.modelName}>{MODEL_NAME}</Text>
              <Text style={styles.modelMeta}>{MODEL_META}</Text>
            </View>
            {(downloading || done) && (
              <Text style={styles.pctBadge}>
                {Math.round(progress * 100)}%
              </Text>
            )}
          </View>

          {(downloading || done) && (
            <View style={styles.barTrack}>
              <View
                style={[
                  styles.barFill,
                  { width: `${Math.round(progress * 100)}%` },
                ]}
              />
            </View>
          )}

          <View style={styles.divider} />

          <View style={styles.tags}>
            {[
              { icon: "shield-checkmark-outline", label: "Private" },
              { icon: "cloud-offline-outline", label: "No Cloud" },
              { icon: "flash-outline", label: "Fast" },
            ].map((t) => (
              <View key={t.label} style={styles.tag}>
                <Ionicons name={t.icon} size={12} color="#D4AF5A" />
                <Text style={styles.tagText}>{t.label}</Text>
              </View>
            ))}
          </View>
        </View>

        <Animated.View
          style={{ transform: [{ scale: btnScale }], width: "100%" }}
        >
          <TouchableOpacity
            style={[
              styles.button,
              downloading && styles.buttonLoading,
              done && styles.buttonDone,
            ]}
            onPress={done ? onComplete : startDownload}
            disabled={downloading}
            activeOpacity={0.85}
          >
            <View style={styles.btnInner}>
              {!downloading && !done && (
                <Ionicons name="download-outline" size={18} color="#0B0D12" />
              )}
              <Text
                style={[
                  styles.btnText,
                  downloading && styles.btnTextLoading,
                  done && styles.btnTextDone,
                ]}
              >
                {done
                  ? "Next"
                  : downloading
                    ? "Downloading…"
                    : "Download"}
              </Text>
              {done && (
                <Ionicons name="arrow-forward" size={18} color="#fff" />
              )}
            </View>
          </TouchableOpacity>
        </Animated.View>

        <Text style={styles.footNote}>One-time setup · Works offline</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0B0D12",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  logoBadge: {
    width: 88,
    height: 88,
    borderRadius: 24,
    overflow: "hidden",
    backgroundColor: "#FFFFFF",
    borderWidth: 2,
    borderColor: "#E0F2FE",
    marginBottom: 16,
    shadowColor: "#0EA5E9",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 10,
  },
  logoImg: {
    width: "100%",
    height: "100%",
  },
  gridOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0.03,
    backgroundColor: "#fff",
  },
  blob: {
    position: "absolute",
    borderRadius: 999,
    opacity: 0.18,
  },
  blobTop: {
    width: 340,
    height: 340,
    backgroundColor: "#c9a84c",
    top: -100,
    right: -80,
    transform: [{ scaleX: 1.4 }],
  },
  blobBottom: {
    width: 280,
    height: 280,
    backgroundColor: "#3b5bdb",
    bottom: -60,
    left: -60,
  },
  header: {
    alignItems: "center",
    marginBottom: 26,
    paddingHorizontal: 24,
  },
  eyebrow: {
    color: "#D4AF5A",
    fontSize: 10,
    letterSpacing: 3.5,
    fontWeight: "700",
    marginBottom: 8,
  },
  title: {
    color: "#F3F4F6",
    fontSize: 30,
    fontWeight: "700",
    letterSpacing: -0.3,
    marginBottom: 8,
  },
  subtitle: {
    color: "#8B95A7",
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
  },
  card: {
    width: width - 36,
    backgroundColor: "#141821",
    borderRadius: 28,
    borderWidth: 1,
    borderColor: "#222938",
    padding: 26,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 24 },
    shadowOpacity: 0.55,
    shadowRadius: 36,
    elevation: 20,
    overflow: "hidden",
  },
  cardShine: {
    position: "absolute",
    top: 0,
    left: "15%",
    right: "15%",
    height: 1,
    backgroundColor: "#c9a84c",
    opacity: 0.5,
  },
  ringWrapper: {
    width: RING_SIZE,
    height: RING_SIZE,
    marginBottom: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  ringGlow: {
    position: "absolute",
    width: RING_SIZE + 30,
    height: RING_SIZE + 30,
    borderRadius: (RING_SIZE + 30) / 2,
    backgroundColor: "#c9a84c",
    opacity: 0.07,
  },
  ringTrack: {
    position: "absolute",
    width: RING_SIZE,
    height: RING_SIZE,
    borderRadius: RING_SIZE / 2,
    borderWidth: STROKE,
    borderColor: "#1a2540",
  },
  ringArc: {
    position: "absolute",
    width: RING_SIZE,
    height: RING_SIZE,
    borderRadius: RING_SIZE / 2,
    borderWidth: STROKE,
    borderColor: "transparent",
    borderTopColor: "#c9a84c",
    borderRightColor: "#c9a84c44",
  },
  ringCenter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  ringStatus: {
    color: "#8B95A7",
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.8,
    marginTop: 2,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: "#222938",
    marginBottom: 14,
  },
  pctText: {
    color: "#f0ece0",
    fontSize: 42,
    fontWeight: "200",
    letterSpacing: -2,
  },
  pctSymbol: {
    color: "#c9a84c",
    fontSize: 16,
    marginTop: 10,
    fontWeight: "600",
  },
  doneIcon: {
    color: "#c9a84c",
    fontSize: 40,
  },
  idleIcon: {
    color: "#2a3a55",
    fontSize: 40,
  },
  cardBody: {
    width: "100%",
    marginBottom: 24,
  },
  modelRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
  },
  pctBadge: {
    color: "#D4AF5A",
    fontSize: 13,
    fontWeight: "700",
    backgroundColor: "rgba(212,175,90,0.14)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  modelName: {
    color: "#F3F4F6",
    fontSize: 17,
    fontWeight: "700",
    letterSpacing: 0.2,
    marginBottom: 3,
  },
  modelMeta: {
    color: "#8B95A7",
    fontSize: 12,
    letterSpacing: 0.3,
  },
  barTrack: {
    height: 6,
    backgroundColor: "#222938",
    borderRadius: 3,
    overflow: "hidden",
    marginBottom: 16,
  },
  barFill: {
    height: "100%",
    backgroundColor: "#D4AF5A",
    borderRadius: 3,
  },
  tags: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
  },
  tag: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    borderWidth: 1,
    borderColor: "#222938",
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 7,
    backgroundColor: "#0E1118",
  },
  tagText: {
    color: "#C7CDD9",
    fontSize: 11,
    letterSpacing: 0.3,
    fontWeight: "600",
  },
  button: {
    width: "100%",
    backgroundColor: "#D4AF5A",
    borderRadius: 16,
    paddingVertical: 15,
    marginBottom: 12,
    shadowColor: "#D4AF5A",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 12,
    elevation: 6,
  },
  buttonLoading: {
    backgroundColor: "#222938",
    shadowOpacity: 0,
    elevation: 0,
  },
  buttonDone: {
    backgroundColor: "#166534",
    shadowColor: "#22C55E",
    borderWidth: 1,
    borderColor: "#22C55E",
  },
  btnInner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  btnText: {
    color: "#0B0D12",
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  btnTextLoading: {
    color: "#C7CDD9",
  },
  btnTextDone: {
    color: "#fff",
  },
  footNote: {
    color: "#6E7789",
    fontSize: 11,
    letterSpacing: 0.2,
    textAlign: "center",
  },
});
