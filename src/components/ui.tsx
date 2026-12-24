import { createContext, useContext, useEffect, type ReactNode } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type ViewProps,
  type ViewStyle,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";

import {
  Fonts,
  LINE,
  Radius,
  Space,
  type Palette,
  type Tone,
} from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

/** The design's "chunk": a hard ink shadow straight below. */
const chunk = (C: Palette, y = 4): ViewStyle => ({
  boxShadow: `0 ${y}px 0 ${C.shadow}`,
});
const outline = (C: Palette): ViewStyle => ({
  borderWidth: LINE,
  borderColor: C.edge,
});

/** Text color inside a colored card (gold, brand), so text stays readable in both themes. */
const Ink = createContext<Tone | null>(null);

const variants = StyleSheet.create({
  big: { fontFamily: Fonts.display, fontSize: 64, lineHeight: 64 },
  stat: { fontFamily: Fonts.display, fontSize: 44, lineHeight: 46 },
  screen: { fontFamily: Fonts.display, fontSize: 34, lineHeight: 36 },
  h: { fontFamily: Fonts.display, fontSize: 28, lineHeight: 30 },
  item: { fontFamily: Fonts.displaySemi, fontSize: 16, lineHeight: 20 },
  body: { fontFamily: Fonts.sans, fontSize: 15, lineHeight: 21 },
  strong: { fontFamily: Fonts.sansBold, fontSize: 15, lineHeight: 21 },
  muted: { fontFamily: Fonts.sans, fontSize: 13, lineHeight: 18 },
  cap: { fontFamily: Fonts.sansBold, fontSize: 12, lineHeight: 16 },
});

type Variant = keyof typeof variants;
const mutedByDefault: Variant[] = ["muted", "cap"];

export function T({
  v = "body",
  color,
  style,
  ...rest
}: TextProps & { v?: Variant; color?: Tone }) {
  const C = useTheme();
  const ink = useContext(Ink);
  const tone = color ?? ink ?? (mutedByDefault.includes(v) ? "navy2" : "navy");
  return <Text style={[variants[v], { color: C[tone] }, style]} {...rest} />;
}

/** Scrolling page with the safe-area top inset and the 18 px side margin. */
export function Screen({
  children,
  style,
}: {
  children: ReactNode;
  style?: ViewStyle;
}) {
  const insets = useSafeAreaInsets();
  const C = useTheme();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.sky }}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      contentContainerStyle={[
        {
          paddingTop: insets.top + Space[4],
          paddingBottom: insets.bottom + Space[8],
          paddingHorizontal: 18,
          gap: 14,
          flexGrow: 1,
        },
        style,
      ]}
    >
      {children}
    </ScrollView>
  );
}

type PressProps = Omit<PressableProps, "style"> & {
  style?: StyleProp<ViewStyle>;
  face?: StyleProp<ViewStyle>;
  depth?: number;
};

/**
 * Pressable with motion. With `depth`, it is a raised button: the face sits on a navy base and sinks
 * onto it while held. Without, it dips slightly. Instant when reduce motion is on.
 */
export function Press({
  style,
  face,
  depth = 0,
  children,
  onPressIn,
  onPressOut,
  ...rest
}: PressProps) {
  const C = useTheme();
  const reduce = useReducedMotion();
  const p = useSharedValue(0);
  const anim = useAnimatedStyle(() =>
    depth
      ? { transform: [{ translateY: p.value * (depth - 1) }] }
      : { transform: [{ scale: 1 - 0.04 * p.value }] },
  );
  const to = (v: number) => p.set(reduce ? v : withTiming(v, { duration: 80 }));
  const radius = StyleSheet.flatten(face)?.borderRadius;
  return (
    <Pressable
      {...rest}
      onPressIn={(e) => (to(1), onPressIn?.(e))}
      onPressOut={(e) => (to(0), onPressOut?.(e))}
      style={[depth ? { paddingBottom: depth } : null, style]}
    >
      {(state) => (
        <>
          {depth > 0 && (
            <View
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                top: depth,
                bottom: 0,
                borderRadius: radius,
                backgroundColor: C.shadow,
              }}
            />
          )}
          <Animated.View style={[{ flexGrow: 1 }, face, anim]}>
            {typeof children === "function" ? children(state) : children}
          </Animated.View>
        </>
      )}
    </Pressable>
  );
}

type ButtonProps = {
  title: string;
  onPress: () => void;
  kind?: "primary" | "alt" | "danger" | "text";
  size?: "md" | "sm";
  disabled?: boolean;
  style?: ViewStyle;
};

export function Button({
  title,
  onPress,
  kind = "primary",
  size = "md",
  disabled,
  style,
}: ButtonProps) {
  const C = useTheme();
  const text = kind === "text";
  const bg =
    kind === "primary" ? C.brand : kind === "danger" ? C.danger : C.paper;
  return (
    <Press
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      depth={text ? 0 : size === "sm" ? 4 : 5}
      style={[disabled && { opacity: 0.45 }, style]}
      face={
        text
          ? { minHeight: 44, justifyContent: "center" }
          : [
              styles.button,
              outline(C),
              { backgroundColor: bg },
              size === "sm" && {
                minHeight: 44,
                borderRadius: 16,
                paddingHorizontal: 16,
              },
            ]
      }
    >
      <Text
        style={{
          fontFamily: text ? Fonts.sansBold : Fonts.display,
          fontSize: text ? 14 : size === "sm" ? 16 : 19,
          lineHeight: 22,
          color:
            kind === "danger"
              ? "#FFFFFF"
              : kind === "primary"
                ? C.onBrand
                : text
                  ? C.dangerInk
                  : C.navy,
        }}
      >
        {title}
      </Text>
    </Press>
  );
}

type ChipProps = {
  style?: StyleProp<ViewStyle>;
  label: string;
  selected: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
  role?: "tab" | "button";
};

/** Pill choice. Tabs turn ink-filled when selected; option chips turn brand. */
export function Chip({
  label,
  selected,
  onPress,
  accessibilityLabel,
  role = "button",
  style,
}: ChipProps) {
  const C = useTheme();
  const on =
    role === "tab"
      ? { bg: C.navy, fg: C.paper }
      : { bg: C.brand, fg: C.onBrand };
  return (
    <Press
      accessibilityRole={role}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={role === "tab" ? { selected } : { checked: selected }}
      onPress={onPress}
      face={[
        styles.chip,
        outline(C),
        { backgroundColor: selected ? on.bg : C.paper },
      ]}
      style={[style]}
    >
      <Text
        style={{
          fontFamily: Fonts.displaySemi,
          fontSize: 15,
          color: selected ? on.fg : C.navy,
        }}
      >
        {label}
      </Text>
    </Press>
  );
}

export type DotState = "done" | "on" | "rest" | "off";

/** A day of the week: brand when done, soft when planned, dashed with Brasa asleep on a rest day. */
export function DayDot({
  letter,
  state,
  onPress,
  label,
}: {
  letter: string;
  state: DotState;
  onPress?: () => void;
  label?: string;
}) {
  const C = useTheme();
  const face: ViewStyle = {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    ...outline(C),
    borderStyle: state === "rest" ? "dashed" : "solid",
    backgroundColor:
      state === "done"
        ? C.brand
        : state === "on"
          ? C.brandSoft
          : state === "rest"
            ? C.sky
            : C.paper,
  };
  const text =
    state === "rest" ? (
      <Brasa size={26} rest decorative />
    ) : (
      <Text
        style={{
          fontFamily: Fonts.display,
          fontSize: 15,
          color: state === "done" ? C.onBrand : C.navy,
        }}
      >
        {letter}
      </Text>
    );
  if (!onPress)
    return (
      <View style={face} accessible={!!label} accessibilityLabel={label}>
        {text}
      </View>
    );
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: state === "on" }}
      onPress={onPress}
      face={face}
      hitSlop={4}
    >
      {text}
    </Press>
  );
}

/** Paper card with the ink outline and chunk shadow. Gold and brand cards switch their text to the matching ink. */
export function Card({
  children,
  style,
  tone = "paper",
  ...rest
}: ViewProps & {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  tone?: Tone;
}) {
  const C = useTheme();
  const ink: Tone | null =
    (
      {
        gold: "onGold",
        brand: "onBrand",
        hero: "onHero",
        navy: "paper",
      } as Partial<Record<Tone, Tone>>
    )[tone] ?? null;
  return (
    <View
      style={[
        { backgroundColor: C[tone], borderRadius: Radius.card, padding: 14 },
        outline(C),
        chunk(C, 4),
        style,
      ]}
      {...rest}
    >
      {ink ? <Ink.Provider value={ink}>{children}</Ink.Provider> : children}
    </View>
  );
}

export function Row({ style, ...rest }: ViewProps) {
  return <View style={[styles.row, style]} {...rest} />;
}

/** Dashed separator. RN can't dash one side of a border on Android, so this clips a dashed box to its top edge. */
function Dashes() {
  const C = useTheme();
  return (
    <View style={{ height: LINE, overflow: "hidden" }}>
      <View
        style={{
          height: LINE * 3,
          borderWidth: LINE,
          borderColor: C.navy2,
          borderStyle: "dashed",
        }}
      />
    </View>
  );
}

/** A list row with the dashed divider used across the screens. Put rows inside a Card with small vertical padding. */
export function ListRow({
  children,
  last,
  onPress,
  label,
}: {
  children: ReactNode;
  last?: boolean;
  onPress?: () => void;
  label?: string;
}) {
  const body = onPress ? (
    <Press
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      face={[styles.row, styles.listRow]}
    >
      {children}
    </Press>
  ) : (
    <View style={[styles.row, styles.listRow]}>{children}</View>
  );
  return (
    <>
      {body}
      {!last && <Dashes />}
    </>
  );
}

/** Number box with − / + steppers on the sides; the value stays typeable. */
export function Field({
  label,
  onStep,
  style,
  ...input
}: TextInputProps & { label: string; onStep?: (dir: 1 | -1) => void }) {
  const C = useTheme();
  return (
    <View style={{ flex: 1, gap: 6 }}>
      <T v="cap">{label}</T>
      <View
        style={[
          styles.row,
          outline(C),
          chunk(C, 3),
          {
            gap: 0,
            height: 56,
            borderRadius: Radius.input,
            backgroundColor: C.paper,
            paddingHorizontal: 4,
          },
        ]}
      >
        {onStep && (
          <Step
            glyph="−"
            label={`Diminuir ${label.toLowerCase()}`}
            onPress={() => onStep(-1)}
          />
        )}
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={C.navy2}
          selectionColor={C.navy}
          style={[
            {
              flex: 1,
              minWidth: 0,
              height: "100%",
              color: C.navy,
              fontFamily: Fonts.display,
              fontSize: 28,
              textAlign: "center",
              padding: 0,
            },
            style,
          ]}
          {...input}
        />
        {onStep && (
          <Step
            glyph="+"
            label={`Aumentar ${label.toLowerCase()}`}
            onPress={() => onStep(1)}
          />
        )}
      </View>
    </View>
  );
}

export function Step({
  glyph,
  label,
  onPress,
}: {
  glyph: string;
  label: string;
  onPress: () => void;
}) {
  const C = useTheme();
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      face={[
        outline(C),
        {
          width: 40,
          height: 40,
          borderRadius: 12,
          backgroundColor: C.brandSoft,
          alignItems: "center",
          justifyContent: "center",
        },
      ]}
    >
      <Text
        style={{
          fontFamily: Fonts.display,
          fontSize: 20,
          lineHeight: 22,
          color: C.navy,
        }}
      >
        {glyph}
      </Text>
    </Press>
  );
}

/** Text input in a card box, for names. */
export function TextField({
  label,
  ...input
}: TextInputProps & { label: string }) {
  const C = useTheme();
  return (
    <View
      style={[
        outline(C),
        chunk(C, 3),
        {
          borderRadius: Radius.input,
          backgroundColor: C.paper,
          paddingHorizontal: 14,
          paddingVertical: 8,
        },
      ]}
    >
      <T v="cap">{label}</T>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={C.navy2}
        selectionColor={C.navy}
        style={{
          color: C.navy,
          fontFamily: input.value ? Fonts.displaySemi : Fonts.sans,
          fontSize: 18,
          paddingVertical: 4,
          minHeight: 32,
        }}
        {...input}
      />
    </View>
  );
}

/** On/off switch drawn like the design: outlined track, ink knob, brand when on. */
export function Toggle({
  value,
  onChange,
  label,
}: {
  value: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  const C = useTheme();
  const reduce = useReducedMotion();
  const x = useSharedValue(value ? 24 : 0);
  useEffect(() => {
    x.set(
      reduce ? (value ? 24 : 0) : withTiming(value ? 24 : 0, { duration: 200 }),
    );
  }, [value, reduce, x]);
  const knob = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }],
  }));
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      hitSlop={6}
      style={[
        outline(C),
        {
          width: 58,
          height: 34,
          borderRadius: 17,
          backgroundColor: value ? C.brand : C.paper,
          padding: 3,
        },
      ]}
    >
      <Animated.View
        style={[
          {
            width: 24,
            height: 24,
            borderRadius: 12,
            backgroundColor: value ? C.onBrand : C.navy,
          },
          knob,
        ]}
      />
    </Pressable>
  );
}

/** Purple pill, for records. */
export function Badge({
  children,
  small,
}: {
  children: ReactNode;
  small?: boolean;
}) {
  const C = useTheme();
  return (
    <View
      style={[
        outline(C),
        {
          flexDirection: "row",
          alignItems: "center",
          backgroundColor: C.record,
          borderRadius: 999,
          paddingHorizontal: small ? 8 : 12,
          paddingVertical: small ? 1 : 4,
        },
      ]}
    >
      <Text
        style={{
          fontFamily: Fonts.display,
          fontSize: small ? 12 : 14,
          color: C.onRecord,
        }}
      >
        {children}
      </Text>
    </View>
  );
}

const BODY =
  "M50 6c6 22 30 30 30 58a30 30 0 0 1-60 0c0-12 6-20 12-26 1 10 5 16 11 18C42 36 44 22 50 6z";

/** Brasa, the mascot: a happy flame while the streak lives, a sleepy gold one otherwise. */
export function Brasa({
  size = 96,
  rest,
  bob,
  decorative,
}: {
  size?: number;
  rest?: boolean;
  bob?: boolean;
  decorative?: boolean;
}) {
  const C = useTheme();
  const reduce = useReducedMotion();
  const y = useSharedValue(0);
  useEffect(() => {
    if (bob && !reduce)
      y.set(
        withRepeat(
          withSequence(
            withTiming(-4, { duration: 1100 }),
            withTiming(0, { duration: 1100 }),
          ),
          -1,
        ),
      );
  }, [bob, reduce, y]);
  const anim = useAnimatedStyle(() => ({
    transform: [{ translateY: y.value }],
  }));
  return (
    <Animated.View
      style={anim}
      accessible={!decorative}
      accessibilityRole="image"
      accessibilityLabel={rest ? "Brasa descansando" : "Brasa feliz"}
    >
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Path
          d={BODY}
          fill={rest ? C.rest : C.flame}
          stroke={C.edge}
          strokeWidth={4}
          strokeLinejoin="round"
        />
        {rest ? (
          <Path
            d="M36 64q4 4 8 0M56 64q4 4 8 0M42 78h16"
            fill="none"
            stroke={C.navy}
            strokeWidth={4}
            strokeLinecap="round"
          />
        ) : (
          <>
            <Circle cx={40} cy={62} r={4.5} fill={C.navy} />
            <Circle cx={60} cy={62} r={4.5} fill={C.navy} />
            <Path
              d="M41 74q9 8 18 0"
              fill="none"
              stroke={C.navy}
              strokeWidth={4}
              strokeLinecap="round"
            />
          </>
        )}
      </Svg>
    </Animated.View>
  );
}

export function ErrorBox({ title, body }: { title: string; body: string }) {
  const C = useTheme();
  return (
    <View
      accessibilityRole="alert"
      style={[
        outline(C),
        {
          backgroundColor: C.dangerSoft,
          borderRadius: Radius.card,
          padding: 14,
          gap: 4,
        },
      ]}
    >
      <T v="strong">{title}</T>
      <T v="muted" color="navy">
        {body}
      </T>
    </View>
  );
}

type ConfirmProps = {
  visible: boolean;
  title: string;
  body: string;
  confirm: string;
  cancel: string;
  onConfirm: () => void;
  onCancel: () => void;
  kind?: "danger" | "primary";
};

/** Confirmation as a card over a dimmed screen (destructive by default). Back button and backdrop cancel. */
export function Confirm({
  visible,
  title,
  body,
  confirm,
  cancel,
  onConfirm,
  onCancel,
  kind = "danger",
}: ConfirmProps) {
  const insets = useSafeAreaInsets();
  const C = useTheme();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onCancel}
    >
      <Pressable
        accessible={false}
        onPress={onCancel}
        style={{
          flex: 1,
          justifyContent: "flex-end",
          backgroundColor: C.scrim,
          padding: 18,
          paddingBottom: insets.bottom + 18,
        }}
      >
        {/* Swallows taps so only the backdrop closes the dialog. */}
        <Pressable accessible={false} accessibilityViewIsModal>
          <Card style={{ gap: 6, padding: 18 }}>
            <T v="h" accessibilityRole="header">
              {title}
            </T>
            <T v="body" color="navy2">
              {body}
            </T>
            <Row style={{ marginTop: 10 }}>
              <Button
                kind="alt"
                size="sm"
                title={cancel}
                onPress={onCancel}
                style={{ flex: 1 }}
              />
              <Button
                kind={kind}
                size="sm"
                title={confirm}
                onPress={onConfirm}
                style={{ flex: 1 }}
              />
            </Row>
          </Card>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 56,
    borderRadius: Radius.input,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: Space[4],
  },
  chip: {
    flexGrow: 0, // Press's face grows; in a wrapping row on Android that stretched the chip to the row's full height
    minHeight: 40,
    minWidth: 40,
    paddingHorizontal: 14,
    borderRadius: Radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  listRow: { paddingVertical: 12, minHeight: 48 },
});
