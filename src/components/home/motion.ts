import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing } from 'react-native';

/** Shared motion helpers for the home screen and wheel. */

/** True when the user has asked the OS for less motion. Loops and extras switch off. */
export function useReduceMotion() {
    const [reduce, setReduce] = useState(false);
    useEffect(() => {
        let alive = true;
        AccessibilityInfo.isReduceMotionEnabled().then((value) => alive && setReduce(value));
        const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
        return () => {
            alive = false;
            sub.remove();
        };
    }, []);
    return reduce;
}

/** A 0→1 value that loops forever (or back and forth with `bounce`) while `run` is true. */
export function useLoop(duration: number, { run = true, bounce = false, delay = 0, pause = 0 } = {}) {
    const value = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        if (!run) {
            value.setValue(0);
            return;
        }
        const easing = bounce ? Easing.inOut(Easing.sin) : Easing.linear;
        const forward = Animated.timing(value, { toValue: 1, duration, easing, useNativeDriver: true });
        const loop = Animated.loop(
            bounce
                ? Animated.sequence([forward, Animated.timing(value, { toValue: 0, duration, easing, useNativeDriver: true })])
                : Animated.sequence([
                    Animated.delay(delay),
                    forward,
                    Animated.timing(value, { toValue: 0, duration: 0, useNativeDriver: true }),
                    Animated.delay(pause),
                ]),
        );
        loop.start();
        return () => loop.stop();
    }, [value, duration, run, bounce, delay, pause]);
    return value;
}

/**
 * `count` values that spring from 0 to 1 one after another when the screen mounts: drive each
 * block's opacity and offset from its own value for a staggered entrance.
 */
export function useEntrance(count: number, { reduce = false, stagger = 110, delay = 80 } = {}) {
    const values = useRef(Array.from({ length: count }, () => new Animated.Value(0))).current;
    useEffect(() => {
        if (reduce) {
            values.forEach((value) => value.setValue(1));
            return;
        }
        const run = Animated.sequence([
            Animated.delay(delay),
            Animated.stagger(
                stagger,
                values.map((value) => Animated.spring(value, { toValue: 1, useNativeDriver: true, stiffness: 140, damping: 16, mass: 0.9 })),
            ),
        ]);
        run.start();
        return () => run.stop();
    }, [values, reduce, stagger, delay]);
    return values;
}

/** Spring-to-scale helpers for press feedback. */
export function usePressScale(down = 0.96) {
    const scale = useRef(new Animated.Value(1)).current;
    const to = (value: number, stiffness: number, damping: number) =>
        Animated.spring(scale, { toValue: value, useNativeDriver: true, stiffness, damping }).start();
    return {
        scale,
        onPressIn: () => to(down, 400, 18),
        onPressOut: () => to(1, 300, 10),
    };
}