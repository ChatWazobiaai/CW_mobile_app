import {
  CircleArrowLeft,
  CircleArrowRight,
  Languages,
  MessageSquareText,
  Phone,
  Shirt,
  Smartphone,
} from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  PanResponder,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import Svg, {
  Circle,
  Defs,
  Ellipse,
  LinearGradient,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";

import { MediumText } from "@/components/ui";
import { colors } from "@/theme";

export type FeatureKey = "chat" | "calls" | "studio" | "games";

/** Clockwise from the top, as in the design: Chat, Calls (right), Studio (bottom), Games (left). */
const FEATURES: FeatureKey[] = ["chat", "calls", "studio", "games"];
export const FEATURE_COUNT = FEATURES.length;
const STEP = 360 / FEATURES.length;

/** How far the wheel turns per pixel of finger movement while dragging. */
const DRAG_DEG_PER_PX = 0.42;
const SPRING = { stiffness: 120, damping: 14, mass: 1 } as const;
const PARTICLES = 10;

/* -------------------------------------------------------------------------- */
/* Small helpers                                                              */
/* -------------------------------------------------------------------------- */

/** True when the user has asked the OS for less motion. Loops and extras switch off. */
function useReduceMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then(
      (value) => alive && setReduce(value),
    );
    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduce,
    );
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return reduce;
}

/** A 0→1 value that loops forever (or back and forth) while `run` is true. */
function useLoop(
  duration: number,
  { run = true, bounce = false, delay = 0 } = {},
) {
  const value = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!run) {
      value.setValue(0);
      return;
    }
    const easing = bounce ? Easing.inOut(Easing.sin) : Easing.linear;
    const forward = Animated.timing(value, {
      toValue: 1,
      duration,
      easing,
      useNativeDriver: true,
    });
    const loop = Animated.loop(
      bounce
        ? Animated.sequence([
            forward,
            Animated.timing(value, {
              toValue: 0,
              duration,
              easing,
              useNativeDriver: true,
            }),
          ])
        : Animated.sequence([
            Animated.delay(delay),
            forward,
            Animated.timing(value, {
              toValue: 0,
              duration: 0,
              useNativeDriver: true,
            }),
          ]),
    );
    loop.start();
    return () => loop.stop();
  }, [value, duration, run, bounce, delay]);
  return value;
}

/* -------------------------------------------------------------------------- */
/* Art                                                                        */
/* -------------------------------------------------------------------------- */

/** The selected feature's icon: cream glyphs, as drawn in the mockup. */
function FeatureIcon({ feature, size }: { feature: FeatureKey; size: number }) {
  const ink = colors.homeTile;
  switch (feature) {
    case "chat":
      return (
        <MessageSquareText
          size={size}
          color={ink}
          fill={colors.homeIcon}
          strokeWidth={1.6}
        />
      );
    case "calls":
      return (
        <View style={styles.stack}>
          <Smartphone
            size={size}
            color={ink}
            fill={colors.homeIcon}
            strokeWidth={1.4}
          />
          <View style={StyleSheet.absoluteFill}>
            <View style={styles.centered}>
              <Phone
                size={size * 0.34}
                color={ink}
                fill={ink}
                strokeWidth={1.6}
              />
            </View>
          </View>
        </View>
      );
    case "studio":
      return (
        <Shirt
          size={size}
          color={ink}
          fill={colors.homeIcon}
          strokeWidth={1.4}
        />
      );
    case "games":
      return (
        <Languages
          size={size * 0.9}
          color={colors.homeIcon}
          strokeWidth={2.2}
        />
      );
  }
}

/** A soft green bloom standing in for an out-of-focus feature, like the blurred tiles in the design. */
function Glow({ size, id = "bloom" }: { size: number; id?: string }) {
  return (
    <Svg width={size} height={size}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={colors.homeGreen} stopOpacity={1} />
          <Stop offset="0.45" stopColor={colors.homeGreen} stopOpacity={0.85} />
          <Stop offset="0.75" stopColor={colors.homeGreen} stopOpacity={0.25} />
          <Stop offset="1" stopColor={colors.homeGreen} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect
        x={0}
        y={0}
        width={size}
        height={size}
        rx={size * 0.3}
        fill={`url(#${id})`}
      />
    </Svg>
  );
}

/** A bright arc ("comet") that races round the ring. Turned by its parent view. */
function CometArc({
  ring,
  length,
  width,
  opacity,
  id,
}: {
  ring: number;
  length: number;
  width: number;
  opacity: number;
  id: string;
}) {
  const r = ring / 2 - 1;
  const circumference = 2 * Math.PI * r;
  return (
    <Svg width={ring} height={ring}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={colors.homeGreen} stopOpacity={0} />
          <Stop offset="1" stopColor={colors.homeGreen} stopOpacity={opacity} />
        </LinearGradient>
      </Defs>
      <Circle
        cx={ring / 2}
        cy={ring / 2}
        r={r}
        stroke={`url(#${id})`}
        strokeWidth={width}
        strokeLinecap="round"
        fill="none"
        strokeDasharray={`${circumference * length} ${circumference}`}
      />
      {/* the comet's head */}
      <Circle
        cx={ring / 2 + r}
        cy={ring / 2}
        r={width * 1.3}
        fill={colors.homeGreen}
        opacity={opacity}
      />
    </Svg>
  );
}

/** Tiny green sparks drifting up out of the haze. */
function Particles({
  width,
  height,
  run,
}: {
  width: number;
  height: number;
  run: boolean;
}) {
  const seeds = useMemo(
    () =>
      Array.from({ length: PARTICLES }, (_, i) => ({
        x: width * (0.18 + ((i * 37) % 64) / 100),
        size: 2 + (i % 3),
        rise: height * (0.35 + ((i * 13) % 30) / 100),
        duration: 3200 + ((i * 577) % 2600),
        delay: (i * 430) % 3000,
      })),
    [width, height],
  );
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {seeds.map((seed, i) => (
        <Particle key={i} {...seed} bottom={height * 0.12} run={run} />
      ))}
    </View>
  );
}

function Particle({
  x,
  size,
  rise,
  duration,
  delay,
  bottom,
  run,
}: {
  x: number;
  size: number;
  rise: number;
  duration: number;
  delay: number;
  bottom: number;
  run: boolean;
}) {
  const t = useLoop(duration, { run, delay });
  return (
    <Animated.View
      style={{
        position: "absolute",
        left: x,
        bottom,
        width: size,
        height: size,
        borderRadius: size,
        backgroundColor: colors.homeGreen,
        opacity: t.interpolate({
          inputRange: [0, 0.15, 0.7, 1],
          outputRange: [0, 0.9, 0.5, 0],
        }),
        transform: [
          {
            translateY: t.interpolate({
              inputRange: [0, 1],
              outputRange: [0, -rise],
            }),
          },
          {
            translateX: t.interpolate({
              inputRange: [0, 0.5, 1],
              outputRange: [0, size * 3, -size * 2],
            }),
          },
          {
            scale: t.interpolate({
              inputRange: [0, 0.5, 1],
              outputRange: [0.6, 1.2, 0.4],
            }),
          },
        ],
      }}
    />
  );
}

/** Round arrow button that squishes when pressed and nudges now and then to invite a tap. */
function ArrowButton({
  side,
  top,
  label,
  onPress,
  nudge,
}: {
  side: "left" | "right";
  top: number;
  label: string;
  onPress: () => void;
  nudge: Animated.Value;
}) {
  const press = useRef(new Animated.Value(1)).current;
  const dir = side === "left" ? -1 : 1;
  const Icon = side === "left" ? CircleArrowLeft : CircleArrowRight;
  const to = (value: number) =>
    Animated.spring(press, {
      toValue: value,
      useNativeDriver: true,
      stiffness: 400,
      damping: 15,
    }).start();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      onPressIn={() => to(0.78)}
      onPressOut={() => to(1)}
      hitSlop={14}
      style={[
        styles.arrow,
        side === "left" ? { left: 8 } : { right: 8 },
        { top },
      ]}
    >
      <Animated.View
        style={{
          transform: [
            { scale: press },
            {
              translateX: nudge.interpolate({
                inputRange: [0, 0.85, 0.92, 1],
                outputRange: [0, 0, 4 * dir, 0],
              }),
            },
          ],
        }}
      >
        <Icon size={28} color={colors.gray} strokeWidth={1.4} />
      </Animated.View>
    </Pressable>
  );
}

/* -------------------------------------------------------------------------- */
/* The wheel                                                                  */
/* -------------------------------------------------------------------------- */

interface HomeWheelProps {
  width: number;
  onOpen: (feature: FeatureKey) => void;
  onChange?: (index: number) => void;
  /** Counts shown on a feature's icon, such as unread messages; zero shows nothing. */
  badges?: Partial<Record<FeatureKey, number>>;
}

/**
 * The home wheel. The selected feature sits in a tile at the top of a green ring and the others
 * glow around it. The arrows, a swipe or a tap on a glow turn the whole wheel, so each feature
 * travels along the ring to the top while the icons stay upright.
 *
 * Motion: the wheel follows your finger while dragging and flings on release; comets race round
 * the ring; the selected tile breathes, pops in with a spinning icon and sends out a ripple on every
 * change; glows bob; sparks rise from the haze; arrows nudge. All extras stop with Reduce Motion.
 */
export function HomeWheel({ width, onOpen, onChange, badges }: HomeWheelProps) {
  const { t } = useTranslation();
  const reduce = useReduceMotion();
  const ring = Math.min(width * 0.72, 290);
  const radius = ring / 2;
  const tile = Math.round(ring * 0.33);
  const glow = Math.round(ring * 0.2);
  const labelSpace = 34;
  const height = ring + tile / 2 + labelSpace;
  const centerY = tile / 2 + radius;

  // Turns are counted, not wrapped, so the wheel always spins the short way and never snaps back.
  const [turns, setTurns] = useState(0);
  const turnsRef = useRef(0);
  turnsRef.current = turns;
  const rotation = useRef(new Animated.Value(0)).current;
  const selected = ((-turns % FEATURE_COUNT) + FEATURE_COUNT) % FEATURE_COUNT;
  const current = FEATURES[selected]!;

  // One-shot animations replayed on every change.
  const titleIn = useRef(new Animated.Value(1)).current;
  const pop = useRef(new Animated.Value(1)).current;
  const ripple = useRef(new Animated.Value(1)).current;
  const pressScale = useRef(new Animated.Value(1)).current;
  const firstRun = useRef(true);

  // Endless ambient loops.
  const orbit = useLoop(9000, { run: !reduce });
  const orbitSlow = useLoop(16000, { run: !reduce });
  const breathe = useLoop(1800, { run: !reduce, bounce: true });
  const bob = useLoop(2600, { run: !reduce, bounce: true });
  const haze = useLoop(3400, { run: !reduce, bounce: true });
  const nudge = useLoop(5200, { run: !reduce });

  const springTo = (value: number, velocity = 0) =>
    Animated.spring(rotation, {
      toValue: value,
      velocity,
      useNativeDriver: true,
      ...SPRING,
    }).start();

  useEffect(() => {
    springTo(turns * STEP);
    onChange?.(selected);
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    if (reduce) return;
    titleIn.setValue(0);
    pop.setValue(0);
    ripple.setValue(0);
    Animated.parallel([
      Animated.timing(titleIn, {
        toValue: 1,
        duration: 420,
        easing: Easing.out(Easing.back(1.6)),
        useNativeDriver: true,
      }),
      Animated.spring(pop, {
        toValue: 1,
        useNativeDriver: true,
        stiffness: 220,
        damping: 11,
        mass: 0.9,
      }),
      Animated.timing(ripple, {
        toValue: 1,
        duration: 900,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
    // springTo is stable enough for this purpose; re-running only on turns/selection change is intended.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turns, selected, reduce]);

  const turn = (delta: number) => setTurns((value) => value + delta);
  /** Brings a feature to the top by the shortest way round. */
  const bringToTop = (index: number) => {
    const offset =
      (((index - selected) % FEATURE_COUNT) + FEATURE_COUNT) % FEATURE_COUNT;
    turn(offset === 3 ? 1 : -offset);
  };

  // The wheel follows the finger, then settles on the nearest feature; a fast flick carries further.
  const swipe = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_event, gesture) =>
          Math.abs(gesture.dx) > 10 &&
          Math.abs(gesture.dx) > Math.abs(gesture.dy),
        onPanResponderGrant: () => rotation.stopAnimation(),
        onPanResponderMove: (_event, gesture) => {
          rotation.setValue(
            turnsRef.current * STEP + gesture.dx * DRAG_DEG_PER_PX,
          );
        },
        onPanResponderRelease: (_event, gesture) => {
          const dragged = (gesture.dx * DRAG_DEG_PER_PX) / STEP;
          let delta = Math.round(dragged);
          if (delta === 0 && Math.abs(gesture.dx) > 40)
            delta = Math.sign(gesture.dx);
          if (Math.abs(gesture.vx) > 0.9) delta += Math.sign(gesture.vx);
          delta = Math.max(-2, Math.min(2, delta));
          if (delta === 0) springTo(turnsRef.current * STEP, gesture.vx);
          else setTurns((value) => value + delta);
        },
        onPanResponderTerminate: () => springTo(turnsRef.current * STEP),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rotation],
  );

  const spin = rotation.interpolate({
    inputRange: [-360, 360],
    outputRange: ["-360deg", "360deg"],
  });
  const unspin = rotation.interpolate({
    inputRange: [-360, 360],
    outputRange: ["360deg", "-360deg"],
  });
  const orbitSpin = orbit.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });
  const orbitBack = orbitSlow.interpolate({
    inputRange: [0, 1],
    outputRange: ["360deg", "0deg"],
  });

  const box = tile + 40;
  const ringFrame = {
    position: "absolute" as const,
    left: width / 2 - radius,
    top: centerY - radius,
    width: ring,
    height: ring,
  };

  return (
    <View
      style={[styles.root, { width, height: height + 40 }]}
      {...swipe.panHandlers}
    >
      <Animated.View
        style={[
          styles.title,
          {
            opacity: titleIn,
            transform: [
              {
                translateY: titleIn.interpolate({
                  inputRange: [0, 1],
                  outputRange: [10, 0],
                }),
              },
              {
                scale: titleIn.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.85, 1],
                }),
              },
            ],
          },
        ]}
      >
        <MediumText fontSize={15} color={colors.white} center>
          {t(`home.${current}`)}
        </MediumText>
      </Animated.View>

      <View style={{ width, height, marginTop: 10 }}>
        {/* Breathing haze under the ring. */}
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: haze.interpolate({
                inputRange: [0, 1],
                outputRange: [0.65, 1],
              }),
            },
          ]}
        >
          <Svg width={width} height={height}>
            <Defs>
              <RadialGradient id="haze" cx="50%" cy="50%" r="50%">
                <Stop
                  offset="0"
                  stopColor={colors.homeGreen}
                  stopOpacity={0.24}
                />
                <Stop
                  offset="0.6"
                  stopColor={colors.homeGreen}
                  stopOpacity={0.08}
                />
                <Stop offset="1" stopColor={colors.homeGreen} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            {/* An ellipse whose gradient reaches zero at its own edge, so the haze has no visible border. */}
            <Ellipse
              cx={width / 2}
              cy={centerY + radius * 0.55}
              rx={radius * 1.05}
              ry={radius * 0.7}
              fill="url(#haze)"
            />
          </Svg>
        </Animated.View>

        {!reduce && <Particles width={width} height={height} run={!reduce} />}

        {/* The green ring. */}
        <Svg
          width={width}
          height={height}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        >
          <Defs>
            <LinearGradient id="ringStroke" x1="0" y1="0" x2="0" y2="1">
              <Stop
                offset="0"
                stopColor={colors.homeGreen}
                stopOpacity={0.95}
              />
              <Stop
                offset="0.55"
                stopColor={colors.homeGreen}
                stopOpacity={0.45}
              />
              <Stop
                offset="1"
                stopColor={colors.homeGreen}
                stopOpacity={0.12}
              />
            </LinearGradient>
          </Defs>
          <Circle
            cx={width / 2}
            cy={centerY}
            r={radius}
            stroke="url(#ringStroke)"
            strokeWidth={1.6}
            fill="none"
          />
          <Circle
            cx={width / 2}
            cy={centerY}
            r={radius - 10}
            stroke={colors.homeGreen}
            strokeOpacity={0.12}
            strokeWidth={1}
            strokeDasharray="2 7"
            fill="none"
          />
        </Svg>

        {/* Comets racing round the ring, one each way. */}
        {!reduce && (
          <>
            <Animated.View
              pointerEvents="none"
              style={[ringFrame, { transform: [{ rotate: orbitSpin }] }]}
            >
              <CometArc
                ring={ring}
                length={0.22}
                width={2.4}
                opacity={0.95}
                id="cometA"
              />
            </Animated.View>
            <Animated.View
              pointerEvents="none"
              style={[ringFrame, { transform: [{ rotate: orbitBack }] }]}
            >
              <CometArc
                ring={ring}
                length={0.12}
                width={1.6}
                opacity={0.55}
                id="cometB"
              />
            </Animated.View>
          </>
        )}

        {/* Ripple sent out from the top slot whenever a new feature arrives. */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.ripple,
            {
              left: width / 2 - tile / 2,
              top: centerY - radius - tile / 2,
              width: tile,
              height: tile,
              borderRadius: tile * 0.3,
              opacity: ripple.interpolate({
                inputRange: [0, 0.1, 1],
                outputRange: [0, 0.8, 0],
              }),
              transform: [
                {
                  scale: ripple.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.9, 1.9],
                  }),
                },
              ],
            },
          ]}
        />

        {/* The turning part: every feature rides on the ring; each counter-turns to stay upright. */}
        <Animated.View
          pointerEvents="box-none"
          style={[ringFrame, { transform: [{ rotate: spin }] }]}
        >
          {FEATURES.map((feature, index) => {
            const angle = (index * STEP * Math.PI) / 180;
            const x = radius + radius * Math.sin(angle);
            const y = radius - radius * Math.cos(angle);
            const isSelected = index === selected;
            // Where this feature is on the dial right now: 0 is the top, 90 the right, and so on.
            const position = Animated.modulo(
              Animated.add(rotation, index * STEP + 3600),
              360,
            );
            const focus = position.interpolate({
              inputRange: [0, 40, 320, 360],
              outputRange: [1, 0, 0, 1],
            });
            const bloom = position.interpolate({
              inputRange: [0, 45, 90, 180, 270, 315, 360],
              outputRange: [0, 1, 1, 0.4, 1, 1, 0],
            });
            const label = position.interpolate({
              inputRange: [0, 55, 90, 125, 235, 270, 305, 360],
              outputRange: [0, 0, 1, 0, 0, 1, 0, 0],
            });
            const bobY = bob.interpolate({
              inputRange: [0, 1],
              outputRange: index % 2 ? [-4, 4] : [4, -4],
            });

            // Selected tile: springs in, breathes and squishes under the finger.
            const tileScale = Animated.multiply(
              focus.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }),
              isSelected
                ? Animated.multiply(
                    Animated.multiply(
                      pop.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.7, 1],
                      }),
                      pressScale,
                    ),
                    breathe.interpolate({
                      inputRange: [0, 1],
                      outputRange: [1, 1.04],
                    }),
                  )
                : 1,
            );
            const iconTurn = isSelected
              ? pop.interpolate({
                  inputRange: [0, 1],
                  outputRange: ["-120deg", "0deg"],
                })
              : "0deg";
            const iconScale = isSelected
              ? pop.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] })
              : 1;
            const halo = isSelected
              ? breathe.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.35, 0.8],
                })
              : focus.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, 0.35],
                });

            return (
              <Animated.View
                key={feature}
                pointerEvents="box-none"
                style={[
                  styles.slot,
                  {
                    left: x - box / 2,
                    top: y - box / 2,
                    width: box,
                    height: box,
                    transform: [{ rotate: unspin }],
                  },
                ]}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={(() => {
                    const name = isSelected
                      ? t("home.open", { name: t(`home.${feature}`) })
                      : t(`home.${feature}`);
                    const count = badges?.[feature] ?? 0;
                    return count > 0 ? t("home.newCount", { name, count }) : name;
                  })()}
                  onPressIn={() =>
                    isSelected &&
                    Animated.spring(pressScale, {
                      toValue: 0.9,
                      useNativeDriver: true,
                      stiffness: 400,
                      damping: 18,
                    }).start()
                  }
                  onPressOut={() =>
                    Animated.spring(pressScale, {
                      toValue: 1,
                      useNativeDriver: true,
                      stiffness: 300,
                      damping: 10,
                    }).start()
                  }
                  onPress={() =>
                    isSelected ? onOpen(feature) : bringToTop(index)
                  }
                  style={styles.slotHit}
                >
                  {/* Out-of-focus bloom, bobbing gently. */}
                  <Animated.View
                    style={[
                      styles.layer,
                      { opacity: bloom, transform: [{ translateY: bobY }] },
                    ]}
                  >
                    <View
                      style={[
                        styles.glowTile,
                        {
                          width: glow * 1.25,
                          height: glow * 1.25,
                          borderRadius: glow * 0.36,
                        },
                      ]}
                    >
                      <Glow size={glow * 1.25} id={`bloom-${feature}`} />
                    </View>
                  </Animated.View>

                  {/* Halo behind the focused tile. */}
                  <Animated.View
                    style={[
                      styles.layer,
                      { opacity: halo, transform: [{ scale: tileScale }] },
                    ]}
                  >
                    <Glow size={tile * 1.55} id={`halo-${feature}`} />
                  </Animated.View>

                  {/* The tile. */}
                  <Animated.View
                    style={[
                      styles.layer,
                      { opacity: focus, transform: [{ scale: tileScale }] },
                    ]}
                  >
                    <View
                      style={[
                        styles.tile,
                        {
                          width: tile,
                          height: tile,
                          borderRadius: tile * 0.26,
                        },
                      ]}
                    >
                      <Svg
                        width={tile}
                        height={tile}
                        style={StyleSheet.absoluteFill}
                      >
                        <Defs>
                          <LinearGradient
                            id={`tileGlow-${feature}`}
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <Stop
                              offset="0.45"
                              stopColor={colors.homeGreen}
                              stopOpacity={0}
                            />
                            <Stop
                              offset="1"
                              stopColor={colors.homeGreen}
                              stopOpacity={0.28}
                            />
                          </LinearGradient>
                        </Defs>
                        <Rect
                          x={0}
                          y={0}
                          width={tile}
                          height={tile}
                          rx={tile * 0.26}
                          fill={`url(#tileGlow-${feature})`}
                        />
                      </Svg>
                      {/* Light sweeping across the selected tile as it breathes. */}
                      {isSelected && !reduce && (
                        <Animated.View
                          pointerEvents="none"
                          style={[
                            styles.sheen,
                            {
                              width: tile * 0.35,
                              height: tile * 1.6,
                              transform: [
                                {
                                  translateX: breathe.interpolate({
                                    inputRange: [0, 1],
                                    outputRange: [-tile, tile],
                                  }),
                                },
                                { rotate: "20deg" },
                              ],
                            },
                          ]}
                        />
                      )}
                      <Animated.View
                        style={{
                          transform: [
                            { rotate: iconTurn },
                            { scale: iconScale },
                          ],
                        }}
                      >
                        <FeatureIcon feature={feature} size={tile * 0.46} />
                      </Animated.View>
                    </View>
                  </Animated.View>

                  <Animated.View
                    style={[
                      styles.label,
                      {
                        top: box / 2 + glow * 0.75,
                        opacity: label,
                        transform: [
                          {
                            translateY: label.interpolate({
                              inputRange: [0, 1],
                              outputRange: [6, 0],
                            }),
                          },
                        ],
                      },
                    ]}
                  >
                    <MediumText
                      fontSize={12}
                      color={colors.gray}
                      center
                      numberOfLines={1}
                    >
                      {t(`home.${feature}`)}
                    </MediumText>
                  </Animated.View>
                  {badges?.[feature] ? (
                    <View
                      pointerEvents="none"
                      style={[
                        styles.badge,
                        {
                          // Hugs the icon's top-right corner, whether it is the big tile or a glow.
                          left: box / 2 + (isSelected ? tile * 0.32 : glow * 0.38),
                          top: box / 2 - (isSelected ? tile * 0.5 : glow * 0.62) - 6,
                        },
                      ]}
                    >
                      <MediumText fontSize={12} color={colors.pureWhite} center>
                        {badges[feature]! > 99 ? "99+" : String(badges[feature])}
                      </MediumText>
                    </View>
                  ) : null}
                </Pressable>
              </Animated.View>
            );
          })}
        </Animated.View>

        {/* Arrows level with the selected tile, as in the design. */}
        <ArrowButton
          side="left"
          top={tile / 2 - 14}
          label={t("home.previous")}
          onPress={() => turn(1)}
          nudge={nudge}
        />
        <ArrowButton
          side="right"
          top={tile / 2 - 14}
          label={t("home.next")}
          onPress={() => turn(-1)}
          nudge={nudge}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: "center" },
  title: { height: 20, justifyContent: "center" },
  slot: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    position: "absolute",
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    // Counts stand out in red, like other alerts in the app.
    backgroundColor: "#E5383B",
    borderWidth: 2,
    borderColor: colors.black,
  },
  slotHit: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  layer: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  glowTile: {
    backgroundColor: colors.homeGlowTile,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  tile: {
    backgroundColor: colors.homeTile,
    borderWidth: 1,
    borderColor: colors.homeTileEdge,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  sheen: { position: "absolute", backgroundColor: "rgba(255,255,255,0.10)" },
  ripple: {
    position: "absolute",
    borderWidth: 1.5,
    borderColor: colors.homeGreen,
  },
  label: { position: "absolute", left: -20, right: -20 },
  arrow: { position: "absolute", width: 28, height: 28 },
  stack: { alignItems: "center", justifyContent: "center" },
  centered: { flex: 1, alignItems: "center", justifyContent: "center" },
});
