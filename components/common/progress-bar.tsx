import { useThemeColors } from '@/hooks/use-theme-colors';
import React, { useEffect, useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

interface ProgressBarProps {
    /** 0–100; clamped. */
    percent: number;
    color?: string;
    /** Track thickness in px (default 6). */
    height?: number;
    /** Tick drawn at this percentage, e.g. a budget's alert threshold. */
    marker?: number;
    accessibilityLabel?: string;
}

/**
 * Thin progress track. The fill eases to its value on mount and whenever the
 * value changes (300ms), so a refresh reads as movement rather than a jump.
 * Width is animated in pixels so the rounded end never stretches.
 * Reanimated skips the animation when the system's Reduce Motion is on.
 */
export function ProgressBar({ percent, color, height = 6, marker, accessibilityLabel }: ProgressBarProps) {
    const colors = useThemeColors();
    const [trackWidth, setTrackWidth] = useState(0);
    const p = Number.isFinite(percent) ? Math.max(0, Math.min(percent, 100)) : 0;
    const fill = useSharedValue(0);

    useEffect(() => {
        fill.value = withTiming((p / 100) * trackWidth, { duration: 300, easing: Easing.out(Easing.cubic) });
    }, [p, trackWidth, fill]);

    const fillStyle = useAnimatedStyle(() => ({ width: fill.value }));

    return (
        <View
            onLayout={(e: LayoutChangeEvent) => setTrackWidth(e.nativeEvent.layout.width)}
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={accessibilityLabel}
            accessibilityValue={{ min: 0, max: 100, now: Math.round(p) }}
            style={{ height, borderRadius: height / 2, backgroundColor: colors.backgroundAlt }}
        >
            <Animated.View
                style={[{ height: '100%', borderRadius: height / 2, backgroundColor: color ?? colors.primary }, fillStyle]}
            />
            {marker != null && marker > 0 && marker < 100 && (
                <View
                    pointerEvents="none"
                    style={{
                        position: 'absolute', left: `${marker}%`, top: -3, bottom: -3, width: 1.5,
                        backgroundColor: colors.textMuted,
                    }}
                />
            )}
        </View>
    );
}
