import { ProgressBar, ThemedText } from '@/components/common';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { HouseholdSummary } from '@/features/household/hooks/use-household';
import { UserService } from '@/features/user/services/user-service';
import React from 'react';
import { View } from 'react-native';

/** Matches the household budget alert levels (80% / 100% of income). */
const NEAR_LIMIT_PERCENT = 80;

interface SummaryBarProps {
    summary: HouseholdSummary;
    currencyCode: string;
}

/**
 * Income / spent / left for one household period, then a thin bar of how much
 * of the income is used. Figures are ink; only an over-budget period is drawn
 * in the expense colour.
 */
export function SummaryBar({ summary, currencyCode }: SummaryBarProps) {
    const colors = useThemeColors();
    const isOver = summary.remaining < 0;
    const pctUsed = summary.income > 0 ? Math.min((summary.spent / summary.income) * 100, 100) : 0;
    const barColor = isOver ? colors.expense : pctUsed >= NEAR_LIMIT_PERCENT ? colors.warning : colors.primary;
    const overColor = isOver ? { color: colors.expense } : undefined;

    return (
        <View className="mb-5">
            <View className="flex-row">
                {/* Income */}
                <View className="flex-1">
                    <ThemedText type="kicker" className="mb-1" numberOfLines={1}>
                        Income
                    </ThemedText>
                    <ThemedText type="figure" className="text-[22px] leading-7" numberOfLines={1} adjustsFontSizeToFit>
                        {UserService.formatCurrency(summary.income, currencyCode)}
                    </ThemedText>
                </View>

                <View className="w-px bg-divider dark:bg-dark-divider mx-3" />

                {/* Spent */}
                <View className="flex-1 items-center">
                    <ThemedText type="kicker" className="mb-1" numberOfLines={1}>
                        Spent
                    </ThemedText>
                    <ThemedText
                        type="figure"
                        className="text-[22px] leading-7"
                        style={overColor}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                    >
                        {UserService.formatCurrency(summary.spent, currencyCode)}
                    </ThemedText>
                </View>

                <View className="w-px bg-divider dark:bg-dark-divider mx-3" />

                {/* Remaining */}
                <View className="flex-1 items-end">
                    <ThemedText type="kicker" className="mb-1" numberOfLines={1}>
                        {isOver ? 'Over' : 'Left'}
                    </ThemedText>
                    <ThemedText
                        type="figure"
                        className="text-[22px] leading-7"
                        style={overColor}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                    >
                        {UserService.formatCurrency(Math.abs(summary.remaining), currencyCode)}
                    </ThemedText>
                </View>
            </View>

            {summary.income > 0 && (
                <View className="mt-4">
                    <ProgressBar
                        percent={pctUsed}
                        color={barColor}
                        accessibilityLabel="Household income used"
                    />
                    <ThemedText type="caption" className="mt-2 text-right" style={{ fontVariant: ['tabular-nums'] }}>
                        {Math.round(pctUsed)}% used
                    </ThemedText>
                </View>
            )}
        </View>
    );
}
