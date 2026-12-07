import { useThemeColors } from '@/hooks/use-theme-colors';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable } from './pressable';
import { ThemedText } from './themed-text';

type IoniconsName = React.ComponentProps<typeof Ionicons>['name'];

interface FieldButtonProps {
    onPress: () => void;
    accessibilityLabel: string;
    icon: IoniconsName;
    iconColor?: string;
    /** The current value, e.g. the chosen account or date. */
    label: string;
    trailing?: IoniconsName;
    /** Outlines the button in the expense colour; render the message with FieldError. */
    error?: string | boolean | null;
}

/** Outlined picker button (account, date…) in TextField's box style. */
export function FieldButton({ onPress, accessibilityLabel, icon, iconColor, label, trailing, error }: FieldButtonProps) {
    const colors = useThemeColors();
    return (
        <Pressable
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel}
            accessibilityHint={typeof error === 'string' ? error : undefined}
            className="h-12 rounded-xl px-3.5 flex-row items-center"
            style={({ pressed }) => ({
                backgroundColor: pressed ? colors.backgroundAlt : colors.inputBg,
                borderColor: error ? colors.expense : colors.inputBorder,
                borderWidth: error ? 1.5 : 1,
            })}
        >
            <Ionicons name={icon} size={16} color={iconColor ?? colors.textSecondary} style={{ marginRight: 8 }} />
            <ThemedText type="label" className="flex-1 text-[14px]" numberOfLines={1}>{label}</ThemedText>
            {!!trailing && <Ionicons name={trailing} size={16} color={colors.textMuted} />}
        </Pressable>
    );
}
