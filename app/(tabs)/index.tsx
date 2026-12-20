import { useRouter } from "@/hooks/useRouter";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";

import {
  FEATURE_COUNT,
  HomeWheel,
  type FeatureKey,
} from "@/components/home/HomeWheel";
import {
  useEntrance,
  useLoop,
  usePressScale,
  useReduceMotion,
} from "@/components/home/motion";
import { BookOpen } from "lucide-react-native";

import { Avatar, BoldText, Glass, MediumText, RegularText, Screen } from "@/components/ui";
import { useGuideSeen } from "@/hooks/useGuideSeen";
import { BackgroundTasks } from "@/components/home/BackgroundTasks";
import { useAppSelector } from "@/store/hooks";
import { useHomeCounts } from "@/hooks/useHomeCounts";
import { colors, radius } from "@/theme";

/** Accent for the ring, glows, comets, sparks and highlights. Was green; change here to retint. */
const ACCENT = colors.gray;

const background = require("../../assets/images/welcome.png");
const gamepad = require("../../assets/images/home/gamepad.png");

const ROUTES = {
  chat: "/chats",
  calls: "/calls",
  studio: "/studio",
  games: "/games",
} as const;

/* -------------------------------------------------------------------------- */
/* Pieces                                                                     */
/* -------------------------------------------------------------------------- */

/** Avatar with a soft green ring that pulses outward, like a "you're here" beacon. */
function PulsingAvatar({
  uri,
  name,
  run,
}: {
  uri?: string | null;
  name: string;
  run: boolean;
}) {
  const pulse = useLoop(2200, { run, pause: 600 });
  return (
    <View style={styles.avatarWrap}>
      {run && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.avatarRing,
            {
              opacity: pulse.interpolate({
                inputRange: [0, 0.2, 1],
                outputRange: [0, 0.7, 0],
              }),
              transform: [
                {
                  scale: pulse.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, 1.8],
                  }),
                },
              ],
            },
          ]}
        />
      )}
      <Avatar uri={uri ?? undefined} name={name} size={26} />
    </View>
  );
}

/** Soft green glow, drawn in SVG so it has no hard edge. */
function Bloom({ size, id }: { size: number; id: string }) {
  return (
    <Svg width={size} height={size}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={ACCENT} stopOpacity={0.55} />
          <Stop offset="0.6" stopColor={ACCENT} stopOpacity={0.15} />
          <Stop offset="1" stopColor={ACCENT} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect x={0} y={0} width={size} height={size} fill={`url(#${id})`} />
    </Svg>
  );
}

/** Page dot that stretches into a pill when active (JS-driven: width and colour can't run natively). */
function Dot({ active, reduce }: { active: boolean; reduce: boolean }) {
  const on = useRef(new Animated.Value(active ? 1 : 0)).current;
  useEffect(() => {
    if (reduce) {
      on.setValue(active ? 1 : 0);
      return;
    }
    Animated.spring(on, {
      toValue: active ? 1 : 0,
      useNativeDriver: false,
      stiffness: 260,
      damping: 18,
    }).start();
  }, [active, on, reduce]);
  return (
    <Animated.View
      style={[
        styles.dot,
        {
          width: on.interpolate({ inputRange: [0, 1], outputRange: [5, 16] }),
          backgroundColor: on.interpolate({
            inputRange: [0, 1],
            outputRange: [colors.gray65, colors.white],
          }),
        },
      ]}
    />
  );
}

/** "Coming soon" games banner: shimmer sweep, breathing green edge, floating gamepad. */
function GamesBanner({
  title,
  subtitle,
  onPress,
  reduce,
}: {
  title: string;
  subtitle: string;
  onPress: () => void;
  reduce: boolean;
}) {
  const [bannerWidth, setBannerWidth] = useState(0);
  const press = usePressScale(0.97);
  const sheen = useLoop(1100, { run: !reduce, pause: 2600, delay: 900 });
  const float = useLoop(2400, { run: !reduce, bounce: true });
  const glow = useLoop(3000, { run: !reduce, bounce: true });
  const kick = useRef(new Animated.Value(0)).current;

  const handlePress = () => {
    if (!reduce) {
      kick.setValue(0);
      Animated.timing(kick, {
        toValue: 1,
        duration: 420,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }).start();
    }
    onPress();
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={handlePress}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      style={styles.bannerHit}
    >
      <Animated.View
        style={[styles.banner, { transform: [{ scale: press.scale }] }]}
        onLayout={(event) => setBannerWidth(event.nativeEvent.layout.width)}
      >
        {/* Green bloom behind the gamepad. */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.bannerBloom,
            {
              opacity: glow.interpolate({
                inputRange: [0, 1],
                outputRange: [0.45, 0.95],
              }),
            },
          ]}
        >
          <Bloom size={170} id="bannerBloom" />
        </Animated.View>

        {/* Light sweeping across the card every few seconds. */}
        {!reduce && bannerWidth > 0 && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.sheen,
              {
                transform: [
                  {
                    translateX: sheen.interpolate({
                      inputRange: [0, 1],
                      outputRange: [-80, bannerWidth + 80],
                    }),
                  },
                  { rotate: "18deg" },
                ],
              },
            ]}
          />
        )}

        <View style={styles.bannerText}>
          <BoldText fontSize={19} color={colors.white}>
            {title}
          </BoldText>
          <RegularText fontSize={11} color={colors.gray}>
            {subtitle}
          </RegularText>
        </View>

        <Animated.Image
          source={gamepad}
          resizeMode="contain"
          style={[
            styles.gamepad,
            {
              transform: [
                {
                  translateY: float.interpolate({
                    inputRange: [0, 1],
                    outputRange: [3, -5],
                  }),
                },
                {
                  rotate: float.interpolate({
                    inputRange: [0, 1],
                    outputRange: ["-5deg", "5deg"],
                  }),
                },
                {
                  scale: kick.interpolate({
                    inputRange: [0, 0.4, 1],
                    outputRange: [1, 1.18, 1],
                  }),
                },
              ],
            },
          ]}
        />

        {/* Breathing green edge. */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.bannerEdge,
            {
              opacity: glow.interpolate({
                inputRange: [0, 1],
                outputRange: [0.15, 0.55],
              }),
            },
          ]}
        />
      </Animated.View>
    </Pressable>
  );
}

/* -------------------------------------------------------------------------- */
/* Screen                                                                     */
/* -------------------------------------------------------------------------- */

export default function HomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const guideSeen = useGuideSeen();
  const { width } = useWindowDimensions();
  const user = useAppSelector((state) => state.user.user);
  // Badges on the wheel: unread messages, missed calls not yet seen, finished creations.
  const badges = useHomeCounts();
  const [page, setPage] = useState(0);
  const reduce = useReduceMotion();
  const welcomePress = usePressScale(0.95);

  // Welcome chip, wheel, banner and dots arrive one after another.
  const [welcomeIn, wheelIn, bannerIn, dotsIn] = useEntrance(4, { reduce });

  const open = useCallback(
    (feature: FeatureKey) => router.push(ROUTES[feature]),
    [router],
  );

  const rise = (value: Animated.Value, from: number) => ({
    opacity: value,
    transform: [
      {
        translateY: value.interpolate({
          inputRange: [0, 1],
          outputRange: [from, 0],
        }),
      },
    ],
  });

  return (
    <Screen background={background} edges={["top"]}>
      <View style={styles.content}>
        <Animated.View style={[styles.welcomeRow, rise(welcomeIn!, -18)]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("settings.profile")}
            onPress={() => router.push("/settings/profile")}
            onPressIn={welcomePress.onPressIn}
            onPressOut={welcomePress.onPressOut}
            style={styles.welcomeHit}
          >
            <Animated.View
              style={{ transform: [{ scale: welcomePress.scale }] }}
            >
              <Glass tone="dark" style={styles.welcome}>
                <PulsingAvatar
                  uri={user?.profilePictureUrl}
                  name={user?.username ?? ""}
                  run={!reduce}
                />
                <RegularText
                  fontSize={13}
                  color={colors.gray}
                  numberOfLines={1}
                  style={styles.welcomeText}
                >
                  {t("home.welcomeGreeting")}{" "}
                  <BoldText fontSize={13} color={colors.white}>
                    {user?.username ?? ""}
                  </BoldText>
                </RegularText>
              </Glass>
            </Animated.View>
          </Pressable>
          {/* Pinned guide: a status ring that stays bright until the tour has been watched. */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("help.guide")}
            accessibilityHint={t("help.guideHint")}
            onPress={() => router.push("/guide")}
            style={({ pressed }) => [styles.welcomeHit, { opacity: pressed ? 0.7 : 1 }]}
          >
            <Glass tone="dark" style={styles.guide}>
              <View style={[styles.guideRing, { borderColor: guideSeen === false ? colors.pureWhite : "#FFFFFF4D" }]}>
                <BookOpen size={15} color={colors.white} />
              </View>
              <MediumText fontSize={13} color={colors.white}>
                {t("help.guide")}
              </MediumText>
            </Glass>
          </Pressable>
        </Animated.View>
        <BackgroundTasks />

        <Animated.View
          style={[
            styles.wheel,
            {
              opacity: wheelIn,
              transform: [
                {
                  scale: wheelIn!.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.86, 1],
                  }),
                },
              ],
            },
          ]}
        >
          <HomeWheel width={width - 32} onOpen={open} onChange={setPage} badges={badges} />
        </Animated.View>

        <Animated.View style={[styles.bannerSlot, rise(bannerIn!, 40)]}>
          <GamesBanner
            title={t("home.comingTitle")}
            subtitle={t("home.comingSubtitle")}
            onPress={() => router.push("/games")}
            reduce={reduce}
          />
        </Animated.View>

        <Animated.View style={[styles.dots, rise(dotsIn!, 10)]}>
          {Array.from({ length: FEATURE_COUNT }, (_, index) => (
            <Dot key={index} active={index === page} reduce={reduce} />
          ))}
        </Animated.View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, alignItems: "center", paddingBottom: 96 },
  welcomeHit: { marginTop: 10 },
  welcomeRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  guide: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: radius.md, paddingVertical: 6, paddingLeft: 6, paddingRight: 12 },
  guideRing: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  welcome: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: radius.md,
    paddingVertical: 6,
    paddingLeft: 6,
    paddingRight: 14,
    maxWidth: 260,
  },
  welcomeText: { flexShrink: 1 },
  avatarWrap: { alignItems: "center", justifyContent: "center" },
  avatarRing: {
    position: "absolute",
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    borderColor: ACCENT,
  },
  wheel: { flex: 1, justifyContent: "center" },
  bannerSlot: { alignSelf: "stretch" },
  bannerHit: { alignSelf: "stretch" },
  banner: {
    alignSelf: "stretch",
    height: 96,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radius.lg,
    backgroundColor: colors.cardStrong,
    overflow: "hidden",
    paddingLeft: 20,
  },
  bannerBloom: { position: "absolute", right: -50, top: -40 },
  bannerEdge: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: ACCENT,
  },
  sheen: {
    position: "absolute",
    top: -40,
    left: 0,
    width: 46,
    height: 180,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  // Narrow enough that the title breaks after "Features", as in the design.
  bannerText: { width: "62%", gap: 6 },
  gamepad: { position: "absolute", right: -4, top: -8, height: 112, width: 80 },
  dots: { flexDirection: "row", gap: 5, marginTop: 14 },
  dot: { height: 5, borderRadius: 3 },
});
