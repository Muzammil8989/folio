import { useThemeColors } from '@/hooks/use-theme-colors';
import React from 'react';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { ThemedText } from './themed-text';

/**
 * A validation message under a field: expense colour, announced by screen
 * readers, fades in. Renders nothing while there is no message. TextField
 * shows its own; use this under amounts, chips and picker buttons.
 */
export function FieldError({ message, className = 'mt-1.5' }: { message?: string | null; className?: string }) {
    const colors = useThemeColors();
    if (!message) return null;
    return (
        <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(120)}>
            <ThemedText type="caption" className={className} style={{ color: colors.expense }} accessibilityLiveRegion="polite">
                {message}
            </ThemedText>
        </Animated.View>
    );
}
