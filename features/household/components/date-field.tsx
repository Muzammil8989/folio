import { FieldError, ThemedText } from '@/components/common';
import { Pressable } from '@/components/common/pressable';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { View } from 'react-native';

interface DateFieldProps {
    label: string;
    /** The formatted date shown in the field. */
    value: string;
    onPress: () => void;
    error?: string | null;
    hint?: string;
    containerClassName?: string;
}

/**
 * A date that opens the calendar on tap. Same shape as TextField (kicker
 * label, outlined 52px box, inline error) so household forms read as one.
 */
export function DateField({ label, value, onPress, error, hint, containerClassName = 'mb-5' }: DateFieldProps) {
    const colors = useThemeColors();
    return (
        <View className={containerClassName}>
            <ThemedText type="kicker" className="mb-2">{label}</ThemedText>
            <Pressable
                onPress={onPress}
                accessibilityRole="button"
                accessibilityLabel={`${label}: ${value}`}
                accessibilityHint={error ?? 'Opens the calendar'}
                className="flex-row items-center rounded-xl px-4"
                style={({ pressed }) => ({
                    minHeight: 52,
                    borderWidth: error ? 1.5 : 1,
                    borderColor: error ? colors.expense : colors.inputBorder,
                    backgroundColor: pressed ? colors.backgroundAlt : colors.inputBg,
                })}
            >
                <Ionicons name="calendar-outline" size={18} color={colors.textSecondary} />
                <ThemedText type="label" className="flex-1 ml-3 text-[15px]" numberOfLines={1}>
                    {value}
                </ThemedText>
                <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
            </Pressable>
            {error ? (
                <FieldError message={error} />
            ) : hint ? (
                <ThemedText type="caption" className="mt-1.5">{hint}</ThemedText>
            ) : null}
        </View>
    );
}
