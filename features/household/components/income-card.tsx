import { ThemedText } from '@/components/common';
import { Pressable } from '@/components/common/pressable';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { HouseholdConfig } from '@/lib/db/queries';
import { HouseholdPeriodRange } from '@/features/household/hooks/use-household';
import { UserService } from '@/features/user/services/user-service';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { View } from 'react-native';

/** Each period has its own income: past ones keep theirs in history. */
const PERIOD_LABELS: Record<string, string> = {
    monthly: "This month's",
    weekly: "This week's",
    yearly: "This year's",
};

interface IncomeCardProps {
    config: HouseholdConfig;
    periodRange: HouseholdPeriodRange;
    currencyCode: string;
    onEdit: () => void;
}

/** The running period's income: kicker, hero figure, date range and an Edit pill. */
export function IncomeCard({ config, periodRange, currencyCode, onEdit }: IncomeCardProps) {
    const colors = useThemeColors();
    const whose = PERIOD_LABELS[config.period] ?? "This period's";
    const label = `${whose} household income`;

    return (
        <View className="mb-6">
            <View className="flex-row items-center justify-between">
                <ThemedText type="kicker" className="flex-1 mr-3" numberOfLines={1}>
                    {label}
                </ThemedText>
                <EditPill onPress={onEdit} accessibilityLabel={`Edit ${whose.toLowerCase()} income`} />
            </View>

            <ThemedText type="figureLg" className="mt-1" numberOfLines={1} adjustsFontSizeToFit>
                {UserService.formatCurrency(config.income_amount, currencyCode)}
            </ThemedText>

            <View className="flex-row items-center mt-1">
                <Ionicons name="calendar-outline" size={12} color={colors.textMuted} style={{ marginRight: 6 }} />
                <ThemedText type="caption">{periodRange.label}</ThemedText>
            </View>
        </View>
    );
}

/** Small outlined "Edit" pill; hitSlop brings the touch target past 44px. */
export function EditPill({ onPress, accessibilityLabel }: { onPress: () => void; accessibilityLabel: string }) {
    const colors = useThemeColors();
    return (
        <Pressable
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel}
            hitSlop={8}
            className="flex-row items-center min-h-[36px] px-3 rounded-full border border-borderStrong dark:border-dark-borderStrong"
            style={({ pressed }) => pressed && { backgroundColor: colors.backgroundAlt }}
        >
            <Ionicons name="pencil-outline" size={13} color={colors.primary} />
            <ThemedText type="label" className="ml-1.5" style={{ color: colors.primary }}>
                Edit
            </ThemedText>
        </Pressable>
    );
}
