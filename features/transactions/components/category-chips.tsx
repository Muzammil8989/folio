import { ThemedText } from '@/components/common';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { IoniconsName } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { View } from 'react-native';
import Animated, {
    FadeInDown,
    FadeOut,
    useAnimatedStyle,
    useSharedValue,
    withSpring,
    ZoomIn,
} from 'react-native-reanimated';
import { Pressable } from '@/components/common/pressable';

interface Category {
    id: number;
    name: string;
    type: string;
    icon?: string | null;
    color?: string | null;
}

interface CategoryChipsProps {
    categories: Category[];
    selectedCategoryId: number | null;
    onSelect: (id: number) => void;
}

const COLUMNS = 3;
/** Only the first chips stagger in, so a long list doesn't take a second to appear. */
const ANIMATED_CHIPS = 12;
const STAGGER_MS = 35;
const PRESSED_SCALE = 0.95;

interface CategoryChipProps {
    category: Category;
    index: number;
    isSelected: boolean;
    onSelect: (id: number) => void;
}

function CategoryChip({ category, index, isSelected, onSelect }: CategoryChipProps) {
    const colors = useThemeColors();
    const scale = useSharedValue(1);
    // Entering and the press scale sit on separate views: an entering animation
    // owns the transform of the view it is on.
    const pressStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

    const categoryIcon = (category.icon || (category.type === 'income' ? 'wallet' : 'fast-food')) as IoniconsName;
    const categoryColor = category.color || colors.primary;

    return (
        <Animated.View
            style={{ flex: 1 }}
            entering={index < ANIMATED_CHIPS ? FadeInDown.delay(index * STAGGER_MS).duration(260) : undefined}
        >
            <Animated.View style={[{ flex: 1 }, pressStyle]}>
                <Pressable
                    onPress={() => onSelect(category.id)}
                    onPressIn={() => { scale.value = withSpring(PRESSED_SCALE, { damping: 15, stiffness: 300 }); }}
                    onPressOut={() => { scale.value = withSpring(1, { damping: 12, stiffness: 260 }); }}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isSelected }}
                    accessibilityLabel={category.name}
                    className="flex-1 rounded-xl items-center justify-center py-3 px-2 min-h-[72px]"
                    style={({ pressed }) => ({
                        backgroundColor: isSelected ? colors.surface : pressed ? colors.backgroundAlt : 'transparent',
                        borderWidth: isSelected ? 1.5 : 1,
                        borderColor: isSelected ? colors.textPrimary : colors.divider,
                    })}
                >
                    {isSelected && (
                        <Animated.View
                            entering={ZoomIn.springify().damping(12)}
                            exiting={FadeOut.duration(100)}
                            style={{ position: 'absolute', top: 6, right: 6 }}
                        >
                            <Ionicons name="checkmark-circle" size={14} color={colors.textPrimary} />
                        </Animated.View>
                    )}
                    <Ionicons name={categoryIcon} size={20} color={categoryColor} style={{ marginBottom: 6 }} />
                    <ThemedText
                        numberOfLines={1}
                        type="label"
                        className="text-[12px] text-center"
                        style={{ color: isSelected ? colors.textPrimary : colors.textSecondary }}
                    >
                        {category.name}
                    </ThemedText>
                </Pressable>
            </Animated.View>
        </Animated.View>
    );
}

export function CategoryChips({ categories, selectedCategoryId, onSelect }: CategoryChipsProps) {
    const colors = useThemeColors();

    if (categories.length === 0) {
        return (
            <View className="w-full py-8 items-center">
                <ThemedText className="text-sm text-center" style={{ color: colors.textMuted }}>
                    No categories available.{'\n'}Add them in Settings → Categories.
                </ThemedText>
            </View>
        );
    }

    const rows: Category[][] = [];
    for (let i = 0; i < categories.length; i += COLUMNS) {
        rows.push(categories.slice(i, i + COLUMNS));
    }

    return (
        <View className="w-full gap-2">
            {rows.map((row, rowIndex) => (
                <View key={rowIndex} className="flex-row gap-2">
                    {row.map((category, colIndex) => (
                        <CategoryChip
                            key={category.id}
                            category={category}
                            index={rowIndex * COLUMNS + colIndex}
                            isSelected={selectedCategoryId === category.id}
                            onSelect={onSelect}
                        />
                    ))}
                    {row.length < COLUMNS &&
                        Array.from({ length: COLUMNS - row.length }).map((_, i) => (
                            <View key={`empty-${i}`} className="flex-1" />
                        ))
                    }
                </View>
            ))}
        </View>
    );
}
