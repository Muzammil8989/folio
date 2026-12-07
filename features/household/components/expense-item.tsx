import { ThemedText } from '@/components/common';
import { Pressable } from '@/components/common/pressable';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { HouseholdExpenseWithCategory } from '@/lib/db/queries';
import { UserService } from '@/features/user/services/user-service';
import { IoniconsName } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import React, { memo } from 'react';
import { View } from 'react-native';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatDate(isoDate: string): string {
    const [y, m, d] = isoDate.split('-').map(Number);
    return `${MONTH_NAMES[m - 1]} ${d}, ${y}`;
}

interface ExpenseItemProps {
    item: HouseholdExpenseWithCategory;
    currencyCode: string;
    /** Omit both to show the entry read-only (e.g. a past month in history). */
    onEdit?: (item: HouseholdExpenseWithCategory) => void;
    onDelete?: (item: HouseholdExpenseWithCategory) => void;
}

/**
 * One household expense as a ruled row:
 *
 *   (icon)  Groceries                 -$84.10
 *           Weekly shop               Jun 5, 2026
 *
 * Tap edits, long-press deletes; screen readers get both as actions.
 * Transfers out can only be deleted (editing one would desync the account).
 */
export const ExpenseItem = memo(function ExpenseItem({ item, currencyCode, onEdit, onDelete }: ExpenseItemProps) {
    const colors = useThemeColors();

    const isTransfer = !!item.notes?.startsWith('transfer-out:');
    const transferAccountName = isTransfer ? item.notes!.replace('transfer-out:', '') : null;

    const iconColor = isTransfer ? colors.textSecondary : (item.categoryColor || colors.textSecondary);
    const categoryIcon = (isTransfer ? 'swap-horizontal-outline' : (item.categoryIcon || 'fast-food')) as IoniconsName;
    const displayName = isTransfer ? 'Transfer out' : (item.categoryName ?? 'Uncategorised');
    const detail = isTransfer ? `To: ${transferAccountName}` : (item.notes || formatDate(item.date));
    const amount = UserService.formatCurrency(item.amount, currencyCode);
    const date = formatDate(item.date);

    const canEdit = !!onEdit && !isTransfer;
    const interactive = canEdit || !!onDelete;
    const actions = [
        ...(canEdit ? [{ name: 'activate', label: 'Edit' }] : []),
        ...(onDelete ? [{ name: 'delete', label: 'Delete' }] : []),
    ];

    return (
        <Pressable
            onPress={canEdit ? () => onEdit!(item) : undefined}
            onLongPress={onDelete ? () => onDelete(item) : undefined}
            disabled={!interactive}
            accessibilityRole={interactive ? 'button' : undefined}
            accessibilityLabel={`${displayName}, minus ${amount}, ${detail === date ? date : `${detail}, ${date}`}`}
            accessibilityHint={canEdit ? 'Opens the expense to edit' : undefined}
            accessibilityActions={actions.length ? actions : undefined}
            onAccessibilityAction={e => {
                if (e.nativeEvent.actionName === 'delete') onDelete?.(item);
                else if (canEdit) onEdit!(item);
            }}
            className="flex-row items-center py-4 border-b border-divider dark:border-dark-divider"
            style={({ pressed }) => pressed && { backgroundColor: colors.backgroundAlt }}
        >
            <View
                className="w-9 h-9 rounded-full items-center justify-center mr-3 border border-divider dark:border-dark-divider"
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
            >
                <Ionicons name={categoryIcon} size={17} color={iconColor} />
            </View>

            <View className="flex-1 min-w-0 mr-3">
                <ThemedText type="defaultSemiBold" className="text-[15px] leading-5" numberOfLines={1}>
                    {displayName}
                </ThemedText>
                <ThemedText type="caption" className="mt-0.5" numberOfLines={1}>
                    {detail}
                </ThemedText>
            </View>

            <View className="items-end">
                <ThemedText type="figure" className="text-[15px]" numberOfLines={1}>
                    -{amount}
                </ThemedText>
                <ThemedText type="caption" className="mt-0.5" numberOfLines={1}>
                    {date}
                </ThemedText>
            </View>
        </Pressable>
    );
});
