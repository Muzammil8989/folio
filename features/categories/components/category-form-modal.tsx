import {
    AppButton,
    BottomSheet,
    FormScrollView,
    SegmentedControl,
    SheetHeader,
    TextField,
    ThemedText,
    type BottomSheetRef,
    type SegmentOption,
} from '@/components/common';
import { Pressable } from '@/components/common/pressable';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { Category, createCategory, updateCategory } from '@/lib/db/queries';
import { logger } from '@/lib/logger';
import { toast } from '@/lib/toast';
import tokens from '@/theme/tokens';
import { Ionicons } from '@expo/vector-icons';
import React, { useRef, useState } from 'react';
import { Keyboard, View } from 'react-native';

const CATEGORY_COLORS: string[] = tokens.swatches;

const EXPENSE_ICONS = [
    'fast-food', 'cart', 'car', 'home', 'medical',
    'fitness', 'shirt', 'cafe', 'game-controller', 'airplane',
    'book', 'school', 'gift', 'paw', 'phone-portrait',
    'bus', 'train', 'bicycle', 'restaurant', 'pizza',
    'beer', 'film', 'musical-notes', 'barbell', 'footsteps'
] as const;

const INCOME_ICONS = [
    'cash', 'wallet', 'trending-up', 'briefcase', 'card',
    'gift', 'rocket', 'trophy', 'star', 'diamond-outline',
    'business', 'medal-outline', 'ribbon-outline', 'flash', 'bulb-outline'
] as const;

type CategoryType = 'income' | 'expense';

const TYPE_SEGMENTS: readonly SegmentOption<CategoryType>[] = [
    { key: 'expense', label: 'Expense' },
    { key: 'income', label: 'Income' },
];

interface CategoryFormModalProps {
    visible: boolean;
    /** Category being edited, or null when adding a new one. */
    editingCategory: Category | null;
    /** Type a new category starts as (ignored when editing). */
    defaultType: CategoryType;
    onClose: () => void;
    onSaved: () => void;
}

/**
 * Add / edit sheet for a category. Owns its form state so typing only
 * re-renders the sheet, not the category list behind it. The parent remounts
 * it (via `key`) each time it opens, so the initial state below is the reset.
 */
export function CategoryFormModal({ visible, editingCategory, defaultType, onClose, onSaved }: CategoryFormModalProps) {
    const colors = useThemeColors();
    const sheetRef = useRef<BottomSheetRef>(null);

    const [name, setName] = useState(editingCategory?.name ?? '');
    const [type, setType] = useState<CategoryType>(editingCategory?.type ?? defaultType);
    const [selectedColor, setSelectedColor] = useState(editingCategory?.color || CATEGORY_COLORS[0]);
    const [selectedIcon, setSelectedIcon] = useState<string>(() => {
        const t = editingCategory?.type ?? defaultType;
        return editingCategory?.icon || (t === 'income' ? 'wallet' : 'fast-food');
    });
    const [nameError, setNameError] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const close = () => {
        Keyboard.dismiss();
        sheetRef.current?.dismiss(onClose);
    };

    const changeType = (t: CategoryType) => {
        setType(t);
        setSelectedIcon(t === 'income' ? 'wallet' : 'fast-food');
    };

    const handleSave = async () => {
        if (!name.trim()) {
            setNameError('Enter a category name');
            return;
        }

        setIsSubmitting(true);
        try {
            if (editingCategory) {
                await updateCategory(editingCategory.id, {
                    name: name.trim(),
                    type,
                    color: selectedColor,
                    icon: selectedIcon,
                });
                toast.success('Category updated');
            } else {
                await createCategory({
                    name: name.trim(),
                    type,
                    color: selectedColor,
                    icon: selectedIcon,
                });
                toast.success('Category added');
            }
            Keyboard.dismiss();
            sheetRef.current?.dismiss(onSaved);
        } catch (error: any) {
            logger.error('Error saving category:', error);
            if (error.message?.includes('UNIQUE constraint failed')) {
                // A duplicate name is the user's to fix, so say it on the field.
                setNameError('A category with this name already exists');
            } else {
                toast.error(error.message || 'Failed to save category');
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    const iconList = type === 'income' ? INCOME_ICONS : EXPENSE_ICONS;

    return (
        <BottomSheet ref={sheetRef} visible={visible} onClose={onClose}>
            <SheetHeader title={editingCategory ? 'Edit category' : 'Add category'} onClose={close} />

            <FormScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ paddingBottom: 24 }}
            >
                {/* Type (only when adding new) */}
                {!editingCategory && (
                    <SegmentedControl options={TYPE_SEGMENTS} value={type} onChange={changeType} className="mb-6" />
                )}

                <TextField
                    label="Category name"
                    value={name}
                    onChange={v => { setName(v); if (nameError) setNameError(null); }}
                    placeholder={type === 'income' ? 'e.g. Salary, Freelance' : 'e.g. Food, Transport'}
                    error={nameError}
                    autoCapitalize="words"
                />

                {/* Icon */}
                <View className="mb-6">
                    <ThemedText type="kicker" className="mb-3">Icon</ThemedText>
                    <View className="flex-row flex-wrap" style={{ gap: 8 }} accessibilityRole="radiogroup">
                        {iconList.map(icon => {
                            const on = selectedIcon === icon;
                            return (
                                <Pressable
                                    key={icon}
                                    onPress={() => setSelectedIcon(icon)}
                                    accessibilityRole="radio"
                                    accessibilityState={{ selected: on }}
                                    accessibilityLabel={icon.replace(/-/g, ' ')}
                                    className="w-12 h-12 rounded-xl items-center justify-center"
                                    style={({ pressed }) => ({
                                        borderWidth: on ? 1.5 : 1,
                                        borderColor: on ? colors.textPrimary : colors.divider,
                                        backgroundColor: on ? colors.surface : pressed ? colors.backgroundAlt : 'transparent',
                                    })}
                                >
                                    <Ionicons name={icon} size={22} color={on ? selectedColor : colors.textMuted} />
                                </Pressable>
                            );
                        })}
                    </View>
                </View>

                {/* Colour */}
                <View className="mb-8">
                    <ThemedText type="kicker" className="mb-3">Color</ThemedText>
                    <View className="flex-row flex-wrap" style={{ gap: 8 }} accessibilityRole="radiogroup">
                        {CATEGORY_COLORS.map((color, i) => {
                            const on = selectedColor === color;
                            return (
                                <Pressable
                                    key={color}
                                    onPress={() => setSelectedColor(color)}
                                    accessibilityRole="radio"
                                    accessibilityState={{ selected: on }}
                                    accessibilityLabel={`Colour ${i + 1}`}
                                    style={{
                                        width: 44, height: 44, borderRadius: 22,
                                        alignItems: 'center', justifyContent: 'center',
                                        borderWidth: 2,
                                        borderColor: on ? colors.textPrimary : 'transparent',
                                    }}
                                >
                                    <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: color }} />
                                </Pressable>
                            );
                        })}
                    </View>
                </View>

                <AppButton
                    label={`${editingCategory ? 'Update' : 'Add'} category`}
                    onPress={handleSave}
                    loading={isSubmitting}
                    disabled={isSubmitting}
                />
            </FormScrollView>
        </BottomSheet>
    );
}
