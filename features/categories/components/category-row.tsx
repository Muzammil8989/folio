import { StyledAnimatedView, ThemedText } from '@/components/common';
import { Pressable } from '@/components/common/pressable';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { Category } from '@/lib/db/queries';
import { IoniconsName } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { View } from 'react-native';
import { FadeInDown } from 'react-native-reanimated';

/** Only the first few rows stagger in; the rest appear without animating. */
const ANIMATED_ROWS = 6;

interface CategoryRowProps {
    category: Category;
    index: number;
    onEdit: (category: Category) => void;
    onDelete: (category: Category) => void;
}

/**
 * One category as a ruled row with edit and delete buttons. Memoized;
 * callbacks receive the category so the screen can pass stable handlers.
 */
export const CategoryRow = React.memo(function CategoryRow({ category, index, onEdit, onDelete }: CategoryRowProps) {
    const colors = useThemeColors();
    const isIncome = category.type === 'income';
    const categoryIcon = category.icon || (isIncome ? 'wallet' : 'fast-food');

    return (
        <StyledAnimatedView
            entering={index < ANIMATED_ROWS ? FadeInDown.delay(index * 50).duration(300) : undefined}
            className="flex-row items-center py-3 border-b border-divider dark:border-dark-divider"
        >
            <View
                className="w-9 h-9 rounded-full items-center justify-center mr-3 border border-divider dark:border-dark-divider"
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
            >
                <Ionicons
                    name={categoryIcon as IoniconsName}
                    size={17}
                    color={category.color || colors.primary}
                />
            </View>
            <View className="flex-1 min-w-0 mr-3">
                <ThemedText type="defaultSemiBold" className="text-[15px] leading-5" numberOfLines={1}>
                    {category.name}
                </ThemedText>
                <ThemedText type="caption" className="mt-0.5">
                    {isIncome ? 'Income' : 'Expense'}
                </ThemedText>
            </View>
            <View className="flex-row -mr-2">
                <Pressable
                    onPress={() => onEdit(category)}
                    accessibilityRole="button"
                    accessibilityLabel={`Edit ${category.name}`}
                    className="w-11 h-11 rounded-full items-center justify-center"
                    style={({ pressed }) => pressed && { backgroundColor: colors.backgroundAlt }}
                >
                    <Ionicons name="create-outline" size={19} color={colors.textSecondary} />
                </Pressable>
                <Pressable
                    onPress={() => onDelete(category)}
                    accessibilityRole="button"
                    accessibilityLabel={`Delete ${category.name}`}
                    className="w-11 h-11 rounded-full items-center justify-center"
                    style={({ pressed }) => pressed && { backgroundColor: colors.backgroundAlt }}
                >
                    <Ionicons name="trash-outline" size={19} color={colors.error} />
                </Pressable>
            </View>
        </StyledAnimatedView>
    );
});
