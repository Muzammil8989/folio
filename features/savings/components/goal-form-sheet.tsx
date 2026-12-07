import { AppButton, BottomSheet, BottomSheetRef, CalendarPicker, FieldError, FormScrollView, SheetHeader, TextField, ThemedText, toLocalDateStr } from '@/components/common';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { createSavingsGoal, updateSavingsGoal } from '@/lib/db/queries';
import type { SavingsGoal } from '@/lib/db/schema';
import { formatWithCommas, numberToWords, parseAmount } from '@/lib/utils/currency';
import { logger } from '@/lib/logger';
import { toast } from '@/lib/toast';
import { IoniconsName } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import React, { useRef, useState } from 'react';
import { Keyboard, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GOAL_COLORS, GOAL_ICONS, defaultDeadline, formatDeadlineDisplay } from '../utils';

interface GoalFormSheetProps {
    goal: SavingsGoal | null;
    onClose: () => void;
    onSuccess: () => void;
    /** Edit mode only: shows a Delete link that hands off to the caller's confirm sheet. */
    onDelete?: () => void;
}

type GoalErrors = { name?: string; target?: string; alreadySaved?: string; deadline?: string };

/** "1,500 · one thousand five hundred" under an amount field, so a big number is easy to check. */
function amountHint(value: string): string | undefined {
    const n = parseAmount(value);
    if (!value || isNaN(n) || n <= 0) return undefined;
    return `${formatWithCommas(value)} · ${numberToWords(n)}`;
}

export function GoalFormSheet({ goal, onClose, onSuccess, onDelete }: GoalFormSheetProps) {
    const colors = useThemeColors();
    const insets = useSafeAreaInsets();
    const sheetRef = useRef<BottomSheetRef>(null);

    const [name, setName] = useState(goal?.name ?? '');
    const [target, setTarget] = useState(goal ? String(goal.target_amount) : '');
    const [alreadySaved, setAlreadySaved] = useState('');
    const [selectedColor, setSelectedColor] = useState(goal?.color ?? GOAL_COLORS[0]);
    const [selectedIcon, setSelectedIcon] = useState(goal?.icon ?? GOAL_ICONS[0]);
    const [deadline, setDeadline] = useState<string>(goal?.deadline ?? defaultDeadline());
    const [showCalendar, setShowCalendar] = useState(false);
    const [saving, setSaving] = useState(false);
    // The sheet is mounted per open, so errors start empty every time.
    const [errors, setErrors] = useState<GoalErrors>({});

    const clearError = (key: keyof GoalErrors) => {
        if (errors[key]) setErrors(e => ({ ...e, [key]: undefined }));
    };

    const handleClose = () => {
        Keyboard.dismiss();
        sheetRef.current?.dismiss(onClose);
    };

    const todayStr = toLocalDateStr(new Date());

    const handleSave = async () => {
        const next: GoalErrors = {};
        if (!name.trim()) next.name = 'Enter a goal name';
        const amount = parseAmount(target);
        if (isNaN(amount) || amount <= 0) next.target = 'Enter a valid target amount';
        // An overdue goal can still be edited without moving its deadline.
        const deadlineChanged = !goal || deadline !== goal.deadline;
        if (deadlineChanged && deadline <= todayStr) next.deadline = 'Deadline must be in the future';
        const savedSoFar = parseAmount(alreadySaved) || 0;
        if (savedSoFar < 0) next.alreadySaved = 'Already saved amount cannot be negative';
        else if (!goal && !next.target && savedSoFar > amount) next.alreadySaved = 'Already saved cannot exceed the target';
        setErrors(next);
        if (Object.keys(next).length > 0) return;

        setSaving(true);
        try {
            const payload = { name: name.trim(), target_amount: amount, color: selectedColor, icon: selectedIcon, deadline };
            if (goal) {
                // Keep the flag in sync both ways: lowering the target to (or below)
                // the saved amount completes the goal; raising it reopens it.
                await updateSavingsGoal(goal.id, {
                    ...payload,
                    is_completed: Math.round(goal.saved_amount * 100) >= Math.round(amount * 100) ? 1 : 0,
                });
                toast.success('Goal updated!');
            } else {
                const created = await createSavingsGoal({ ...payload, saved_amount: savedSoFar });
                if (savedSoFar >= amount && created?.id) {
                    await updateSavingsGoal(created.id, { is_completed: 1 });
                }
                toast.success('Goal created!');
            }
            onSuccess();
        } catch (e) {
            logger.error('Failed to save goal', e);
            toast.error('Failed to save goal');
        } finally {
            setSaving(false);
        }
    };

    return (
        <>
            <BottomSheet
                ref={sheetRef}
                visible
                onClose={onClose}
                maxHeight="95%"
                paddingBottom={insets.bottom + 40}
                keyboardAvoiding
            >
                <SheetHeader kicker={goal ? 'Savings goal' : 'New goal'} title={goal ? goal.name : 'What are you saving for?'} onClose={handleClose} />

                <FormScrollView errorCount={Object.values(errors).filter(Boolean).length} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 24 }}>
                    <TextField
                        label="Goal name"
                        value={name}
                        onChange={v => { setName(v); clearError('name'); }}
                        placeholder="e.g. New car, holiday"
                        error={errors.name}
                        containerClassName="mb-6"
                    />

                    <TextField
                        label="Target amount"
                        value={target}
                        onChange={v => { setTarget(v); clearError('target'); clearError('alreadySaved'); }}
                        placeholder="0"
                        numeric
                        hint={amountHint(target)}
                        error={errors.target}
                        containerClassName="mb-6"
                    />

                    {/* Already saved — only on create */}
                    {!goal && (
                        <TextField
                            label="Already saved (optional)"
                            value={alreadySaved}
                            onChange={v => { setAlreadySaved(v); clearError('alreadySaved'); }}
                            placeholder="0"
                            numeric
                            hint={amountHint(alreadySaved)}
                            error={errors.alreadySaved}
                            containerClassName="mb-6"
                        />
                    )}

                    {/* Deadline */}
                    <ThemedText type="kicker" className="mb-2">
                        Deadline
                    </ThemedText>
                    <View className="mb-8">
                        <Pressable
                            onPress={() => setShowCalendar(v => !v)}
                            accessibilityRole="button"
                            accessibilityLabel={`Deadline: ${formatDeadlineDisplay(deadline)}`}
                            accessibilityHint={errors.deadline}
                            className="h-12 rounded-xl px-4 flex-row items-center justify-between"
                            style={{
                                backgroundColor: colors.inputBg,
                                borderColor: errors.deadline ? colors.expense : colors.inputBorder,
                                borderWidth: errors.deadline ? 1.5 : 1,
                            }}
                        >
                            <View className="flex-row items-center gap-2">
                                <Ionicons name="calendar-outline" size={16} color={colors.primary} />
                                <ThemedText type="label" style={{ color: colors.primary }}>
                                    {formatDeadlineDisplay(deadline)}
                                </ThemedText>
                            </View>
                            <Ionicons name={showCalendar ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
                        </Pressable>
                        <FieldError message={errors.deadline} className="mt-1.5" />
                    </View>

                    {/* Color */}
                    <ThemedText type="kicker" className="mb-3">
                        Color
                    </ThemedText>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-6">
                        <View className="flex-row gap-2 pb-1">
                            {GOAL_COLORS.map(c => (
                                <Pressable
                                    key={c}
                                    onPress={() => setSelectedColor(c)}
                                    accessibilityRole="radio"
                                    accessibilityState={{ selected: selectedColor === c }}
                                    accessibilityLabel={`Colour ${GOAL_COLORS.indexOf(c) + 1}`}
                                    style={{
                                        width: 44, height: 44, borderRadius: 22,
                                        alignItems: 'center', justifyContent: 'center',
                                        borderWidth: 2,
                                        borderColor: selectedColor === c ? colors.textPrimary : 'transparent',
                                    }}
                                >
                                    <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: c }} />
                                </Pressable>
                            ))}
                        </View>
                    </ScrollView>

                    {/* Icon */}
                    <ThemedText type="kicker" className="mb-3">
                        Icon
                    </ThemedText>
                    <View className="flex-row flex-wrap gap-2 mb-8">
                        {GOAL_ICONS.map(ic => (
                            <Pressable
                                key={ic}
                                onPress={() => setSelectedIcon(ic)}
                                accessibilityRole="radio"
                                accessibilityState={{ selected: selectedIcon === ic }}
                                accessibilityLabel={ic.replace(/-/g, ' ')}
                                style={{
                                    width: 44, height: 44, borderRadius: 12,
                                    alignItems: 'center', justifyContent: 'center',
                                    backgroundColor: selectedIcon === ic ? `${selectedColor}25` : `${selectedColor}10`,
                                    borderWidth: selectedIcon === ic ? 2 : 1,
                                    borderColor: selectedIcon === ic ? selectedColor : `${selectedColor}30`,
                                }}
                            >
                                <Ionicons
                                    name={ic as IoniconsName}
                                    size={20}
                                    color={selectedIcon === ic ? selectedColor : `${selectedColor}80`}
                                />
                            </Pressable>
                        ))}
                    </View>

                    <AppButton
                        label={goal ? 'Save changes' : 'Create goal'}
                        onPress={handleSave}
                        loading={saving}
                        disabled={saving}
                    />

                    {!!goal && !!onDelete && (
                        <Pressable
                            onPress={() => sheetRef.current?.dismiss(onDelete)}
                            accessibilityRole="button"
                            className="mt-4 min-h-[44px] items-center justify-center"
                        >
                            <ThemedText type="label" style={{ color: colors.expense }}>Delete goal</ThemedText>
                        </Pressable>
                    )}
                </FormScrollView>
            </BottomSheet>

            {showCalendar && (
                <CalendarPicker
                    selectedDate={deadline}
                    onSelectDate={d => { setDeadline(d); clearError('deadline'); setShowCalendar(false); }}
                    onClose={() => setShowCalendar(false)}
                    minimumDate={defaultDeadline()}
                    quickActions={[]}
                />
            )}
        </>
    );
}
