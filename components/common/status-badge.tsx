import { useThemeColors } from '@/hooks/use-theme-colors';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { View } from 'react-native';
import { ThemedText } from './themed-text';

export type BadgeTone = 'neutral' | 'positive' | 'negative' | 'warning' | 'info';

interface StatusBadgeProps {
    label: string;
    tone?: BadgeTone;
    icon?: React.ComponentProps<typeof Ionicons>['name'];
}

/**
 * Small status pill (Settled, Overdue, Over budget…). Tone comes from the
 * semantic tokens so every pair keeps its contrast; the words carry the
 * meaning, colour only reinforces it.
 */
export function StatusBadge({ label, tone = 'neutral', icon }: StatusBadgeProps) {
    const c = useThemeColors();
    const palette = {
        neutral: { bg: c.tagDefaultBg, fg: c.tagDefaultText },
        positive: { bg: c.successBg, fg: c.successText },
        negative: { bg: c.errorBg, fg: c.errorText },
        warning: { bg: c.warningBg, fg: c.warningText },
        info: { bg: c.infoBg, fg: c.infoText },
    }[tone];

    return (
        <View
            className="flex-row items-center self-start rounded-full px-2.5"
            style={{ backgroundColor: palette.bg, minHeight: 22 }}
        >
            {!!icon && <Ionicons name={icon} size={12} color={palette.fg} style={{ marginRight: 4 }} />}
            <ThemedText type="label" className="text-xs" style={{ color: palette.fg }} numberOfLines={1}>
                {label}
            </ThemedText>
        </View>
    );
}
