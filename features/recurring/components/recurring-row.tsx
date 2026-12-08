import { StatusBadge, StyledAnimatedView, ThemedText } from '@/components/common';
import { Pressable } from '@/components/common/pressable';
import { UserService } from '@/features/user/services/user-service';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { IoniconsName } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { View } from 'react-native';
import { FadeInDown } from 'react-native-reanimated';

export type RecurringFrequency = 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface RecurringItem {
    id: number;
    amount: number;
    frequency: RecurringFrequency;
    start_date: string;
    end_date: string | null;
    notes: string | null;
    is_active: number | null;
    category_id: number;
    account_id: number;
    categoryName: string | null;
    categoryIcon: string | null;
    categoryColor: string | null;
    categoryType: string | null;
    accountName: string | null;
}

export const FREQUENCY_LABELS: Record<string, string> = {
    daily: 'Daily',
    weekly: 'Weekly',
    monthly: 'Monthly',
    yearly: 'Yearly',
};

/** Only the first few rows stagger in; the rest appear without animating. */
const ANIMATED_ROWS = 6;

interface RecurringRowProps {
    item: RecurringItem;
    index: number;
    currency: string;
    onEdit: (item: RecurringItem) => void;
    onToggleActive: (item: RecurringItem) => void;
    onDelete: (item: RecurringItem) => void;
}

/**
 * One recurring income / expense as a ruled row:
 *
 *   (icon)  Rent                          −$1,200.00
 *           Monthly · Bank · note             Paused
 *           [Edit] [Pause] [Delete]
 *
 * Memoized; callbacks receive the item so the screen can pass stable handlers.
 */
export const RecurringRow = React.memo(function RecurringRow({
    item,
    index,
    currency,
    onEdit,
    onToggleActive,
    onDelete,
}: RecurringRowProps) {
    const colors = useThemeColors();
    const isIncome = item.categoryType === 'income';
    const isPaused = item.is_active !== 1;
    const icon = item.categoryIcon || (isIncome ? 'wallet' : 'fast-food');
    const color = item.categoryColor || colors.primary;
    const name = item.categoryName || 'Unknown';
    const detail = [FREQUENCY_LABELS[item.frequency] || item.frequency, item.accountName, item.notes]
        .filter(Boolean)
        .join(' · ');

    return (
        <StyledAnimatedView
            entering={index < ANIMATED_ROWS ? FadeInDown.delay(index * 50).duration(300) : undefined}
            className="py-4 border-b border-divider dark:border-dark-divider"
        >
            <View className="flex-row items-center">
                <View
                    className="w-9 h-9 rounded-full items-center justify-center mr-3 border border-divider dark:border-dark-divider"
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                >
                    <Ionicons name={icon as IoniconsName} size={17} color={isPaused ? colors.textMuted : color} />
                </View>
                <View className="flex-1 min-w-0 mr-3">
                    <ThemedText type="defaultSemiBold" className="text-[15px] leading-5" numberOfLines={1}>
                        {name}
                    </ThemedText>
                    <ThemedText type="caption" className="mt-0.5" numberOfLines={1}>
                        {detail}
                    </ThemedText>
                </View>
                <View className="items-end">
                    <ThemedText
                        type="figure"
                        className="text-[15px]"
                        style={{ color: isPaused ? colors.textMuted : isIncome ? colors.income : colors.textPrimary }}
                        numberOfLines={1}
                    >
                        {isIncome ? '+' : '−'}{UserService.formatCurrency(item.amount, currency)}
                    </ThemedText>
                    {isPaused && (
                        <View className="mt-1">
                            <StatusBadge label="Paused" tone="warning" icon="pause" />
                        </View>
                    )}
                </View>
            </View>

            {/* Actions */}
            <View className="flex-row mt-3 pl-12" style={{ gap: 8 }}>
                <RowAction
                    icon="create-outline"
                    label="Edit"
                    accessibilityLabel={`Edit ${name}`}
                    color={colors.textPrimary}
                    onPress={() => onEdit(item)}
                />
                <RowAction
                    icon={isPaused ? 'play' : 'pause'}
                    label={isPaused ? 'Resume' : 'Pause'}
                    accessibilityLabel={`${isPaused ? 'Resume' : 'Pause'} ${name}`}
                    color={colors.textPrimary}
                    onPress={() => onToggleActive(item)}
                />
                <RowAction
                    icon="trash-outline"
                    label="Delete"
                    accessibilityLabel={`Delete ${name}`}
                    color={colors.error}
                    onPress={() => onDelete(item)}
                />
            </View>
        </StyledAnimatedView>
    );
});

/** Small outlined pill; the 8px hit slop takes the 36px pill to a 44px+ target. */
function RowAction({
    icon,
    label,
    accessibilityLabel,
    color,
    onPress,
}: {
    icon: IoniconsName;
    label: string;
    accessibilityLabel: string;
    color: string;
    onPress: () => void;
}) {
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
            <Ionicons name={icon} size={14} color={color} />
            <ThemedText type="label" className="ml-1" style={{ color }}>{label}</ThemedText>
        </Pressable>
    );
}
