import { StyledAnimatedView, ThemedText } from '@/components/common';
import { Pressable } from '@/components/common/pressable';
import { UserService } from '@/features/user/services/user-service';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { AccountWithBalance } from '@/lib/db/queries';
import { IoniconsName } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { View } from 'react-native';
import { FadeInDown } from 'react-native-reanimated';

/** Only the first few rows stagger in; the rest appear without animating. */
const ANIMATED_ROWS = 6;

interface AccountRowProps {
    account: AccountWithBalance;
    index: number;
    currency: string;
    onEdit: (account: AccountWithBalance) => void;
    onDelete: (account: AccountWithBalance) => void;
}

/**
 * One payment method as a ruled row:
 *
 *   (icon)  Cash                $150.00   ✎  🗑
 *           Checking
 *
 * Memoized; callbacks receive the account so the screen can pass stable handlers.
 */
export const AccountRow = React.memo(function AccountRow({ account, index, currency, onEdit, onDelete }: AccountRowProps) {
    const colors = useThemeColors();

    return (
        <StyledAnimatedView
            entering={index < ANIMATED_ROWS ? FadeInDown.delay(index * 50).duration(300) : undefined}
            className="flex-row items-center py-3.5 border-b border-divider dark:border-dark-divider"
        >
            <View
                className="w-9 h-9 rounded-full items-center justify-center mr-3 border border-divider dark:border-dark-divider"
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
            >
                <Ionicons
                    name={(account.icon as IoniconsName) || 'wallet'}
                    size={17}
                    color={account.color || colors.primary}
                />
            </View>
            <View className="flex-1 min-w-0 mr-3">
                <ThemedText type="defaultSemiBold" className="text-[15px] leading-5" numberOfLines={1}>
                    {account.name}
                </ThemedText>
                <ThemedText type="caption" className="capitalize mt-0.5" numberOfLines={1}>
                    {account.type}
                </ThemedText>
            </View>
            <ThemedText
                type="figure"
                className="text-[15px]"
                style={{ color: account.balance < 0 ? colors.expense : colors.textPrimary }}
                numberOfLines={1}
            >
                {UserService.formatCurrency(account.balance, currency)}
            </ThemedText>
            <View className="flex-row ml-1 -mr-2">
                <Pressable
                    onPress={() => onEdit(account)}
                    accessibilityRole="button"
                    accessibilityLabel={`Edit ${account.name}`}
                    className="w-11 h-11 rounded-full items-center justify-center"
                    style={({ pressed }) => pressed && { backgroundColor: colors.backgroundAlt }}
                >
                    <Ionicons name="create-outline" size={19} color={colors.textSecondary} />
                </Pressable>
                <Pressable
                    onPress={() => onDelete(account)}
                    accessibilityRole="button"
                    accessibilityLabel={`Delete ${account.name}`}
                    className="w-11 h-11 rounded-full items-center justify-center"
                    style={({ pressed }) => pressed && { backgroundColor: colors.backgroundAlt }}
                >
                    <Ionicons name="trash-outline" size={19} color={colors.error} />
                </Pressable>
            </View>
        </StyledAnimatedView>
    );
});
