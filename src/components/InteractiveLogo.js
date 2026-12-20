import React, { useEffect, useRef } from "react";
import { Animated, TouchableOpacity, View, Text, StyleSheet } from "react-native";

/**
 * InteractiveLogo — Animated, tap-reactive Kintlo AI emblem.
 * Supports states: "idle" | "downloading" | "thinking" | "listening"
 */
export default function InteractiveLogo({
  size = 64,
  state = "idle",
  accent = "#D4AF5A",
  bg = "#141821",
  onPress,
}) {
  const spin = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(1)).current;
  const tapScale = useRef(new Animated.Value(1)).current;

  const isActive = state !== "idle";
  const ringColor =
    state === "listening"
      ? "#F87171"
      : state === "thinking"
        ? "#60A5FA"
        : accent;

  useEffect(() => {
    const spinDuration =
      state === "thinking" || state === "downloading"
        ? 2200
        : state === "listening"
          ? 1600
          : 7000;

    const pulseDuration = isActive ? 750 : 1900;

    const spinLoop = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: spinDuration,
        useNativeDriver: true,
      }),
    );

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: isActive ? 1.12 : 1.05,
          duration: pulseDuration,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 1,
          duration: pulseDuration,
          useNativeDriver: true,
        }),
      ]),
    );

    spin.setValue(0);
    spinLoop.start();
    pulseLoop.start();

    return () => {
      spinLoop.stop();
      pulseLoop.stop();
    };
  }, [isActive, pulse, spin, state]);

  const handlePress = () => {
    Animated.sequence([
      Animated.spring(tapScale, {
        toValue: 0.86,
        useNativeDriver: true,
        speed: 40,
      }),
      Animated.spring(tapScale, {
        toValue: 1.08,
        useNativeDriver: true,
        speed: 25,
        bounciness: 14,
      }),
      Animated.spring(tapScale, {
        toValue: 1,
        useNativeDriver: true,
        speed: 25,
      }),
    ]).start();
    onPress?.();
  };

  const rotate = spin.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  const outerSize = size;
  const coreSize = Math.round(size * 0.72);
  const sparkSize = Math.round(size * 0.34);

  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={handlePress}
      accessibilityLabel="Kintlo AI interactive logo"
      style={{ width: outerSize, height: outerSize, alignItems: "center", justifyContent: "center" }}
    >
      <Animated.View
        style={{
          width: outerSize,
          height: outerSize,
          alignItems: "center",
          justifyContent: "center",
          transform: [{ scale: tapScale }],
        }}
      >
        {/* Breathing aura glow */}
        <Animated.View
          style={{
            position: "absolute",
            width: outerSize,
            height: outerSize,
            borderRadius: outerSize / 2,
            backgroundColor: ringColor,
            opacity: isActive ? 0.18 : 0.1,
            transform: [{ scale: pulse }],
          }}
        />

        {/* Orbiting arc ring */}
        <Animated.View
          style={[
            styles.orbit,
            {
              width: outerSize,
              height: outerSize,
              borderRadius: outerSize / 2,
              borderTopColor: ringColor,
              borderRightColor: `${ringColor}55`,
              borderBottomColor: "transparent",
              borderLeftColor: `${ringColor}22`,
              transform: [{ rotate }],
            },
          ]}
        />

        {/* Core emblem */}
        <View
          style={{
            width: coreSize,
            height: coreSize,
            borderRadius: coreSize / 2,
            backgroundColor: bg,
            borderWidth: 1,
            borderColor: `${ringColor}66`,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={{ fontSize: sparkSize, color: ringColor }}>✦</Text>
        </View>
      </Animated.View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  orbit: {
    position: "absolute",
    borderWidth: 2,
  },
});

