import { AppButton, BottomSheet, type BottomSheetRef, FieldError, FormScrollView, SegmentedControl, type SegmentOption, SheetHeader, TextField, ThemedText } from '@/components/common';
import { Pressable } from '@/components/common/pressable';
import type { Category } from '@/features/categories/hooks/use-categories';
import { processRecurringTransactions } from '@/features/recurring/services/recurring-processor';
import { CategoryChips } from '@/features/transactions/components/category-chips';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { Account, createRecurringExpense, updateRecurringExpense } from '@/lib/db/queries';
import { logger } from '@/lib/logger';
import { toast } from '@/lib/toast';
import { numberToWords, parseAmount } from '@/lib/utils/currency';
import { todayString } from '@/lib/utils/date';
import { IoniconsName } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useRef, useState } from 'react';
import { Keyboard, View } from 'react-native';
import { FREQUENCY_LABELS, RecurringFrequency, RecurringItem } from './recurring-row';

const FREQUENCY_SEGMENTS: readonly SegmentOption<RecurringFrequency>[] = (['daily', 'weekly', 'monthly', 'yearly'] as const)
    .map(f => ({ key: f, label: FREQUENCY_LABELS[f] }));

type Errors = Partial<Record<'amount' | 'category' | 'account', string>>;

interface RecurringFormModalProps {
    visible: boolean;
    /** Item being edited, or null when adding a new one. */
    editItem: RecurringItem | null;
    /** Type a new item is added as (ignored when editing). */
    type: 'expense' | 'income';
    categories: Category[];
    accounts: Account[];
    currencySymbol: string;
    onClose: () => void;
    onSaved: () => void;
}

/**
 * Add / edit sheet for a recurring income or expense. Owns its form state so
 * typing only re-renders the sheet, not the list behind it. The parent
 * remounts it (via `key`) each time it opens, so the initial state below is
 * the reset.
 */
export function RecurringFormModal({
    visible,
    editItem,
    type,
    categories,
    accounts,
    currencySymbol,
    onClose,
    onSaved,
}: RecurringFormModalProps) {
    const colors = useThemeColors();
    const sheetRef = useRef<BottomSheetRef>(null);

    const [amount, setAmount] = useState(editItem ? editItem.amount.toString() : '');
    const [frequency, setFrequency] = useState<RecurringFrequency>(editItem?.frequency ?? 'monthly');
    const [categoryId, setCategoryId] = useState<number | null>(editItem?.category_id ?? null);
    const [accountId, setAccountId] = useState<number | null>(editItem ? editItem.account_id : (accounts?.[0]?.id ?? null));
    const [notes, setNotes] = useState(editItem?.notes || '');
    const [errors, setErrors] = useState<Errors>({});
    const [isSubmitting, setIsSubmitting] = useState(false);

    const itemType = editItem ? editItem.categoryType : type;
    const isIncome = itemType === 'income';
    const typeWord = isIncome ? 'income' : 'expense';
    const filteredCategories = useMemo(
        () => (categories || []).filter(c => c?.type === itemType),
        [categories, itemType],
    );

    const parsedAmount = parseAmount(amount);
    const amountInWords = !!amount && !isNaN(parsedAmount) && parsedAmount > 0 ? numberToWords(parsedAmount) : undefined;

    const clearError = (key: keyof Errors) => {
        if (errors[key]) setErrors(e => ({ ...e, [key]: undefined }));
    };

    const close = () => {
        Keyboard.dismiss();
        sheetRef.current?.dismiss(onClose);
    };

    const handleSubmit = async () => {
        const next: Errors = {};
        if (!amount || isNaN(parsedAmount) || parsedAmount <= 0) next.amount = 'Enter an amount above zero';
        if (!categoryId) next.category = 'Choose a category';
        if (!accountId) next.account = 'Choose a payment method';
        setErrors(next);
        if (Object.keys(next).length) return;

        setIsSubmitting(true);
        try {
            if (editItem) {
                await updateRecurringExpense(editItem.id, {
                    amount: parsedAmount,
                    frequency,
                    category_id: categoryId!,
                    account_id: accountId!,
                    notes: notes.trim() || null,
                });
                toast.success('Recurring item updated');
            } else {
                await createRecurringExpense({
                    amount: parsedAmount,
                    frequency,
                    category_id: categoryId!,
                    account_id: accountId!,
                    start_date: todayString(),
                    notes: notes.trim() || null,
                    is_active: 1,
                });
                // Book today's occurrence now rather than on next app launch.
                await processRecurringTransactions();
                toast.success('Recurring item added');
            }
            Keyboard.dismiss();
            sheetRef.current?.dismiss(onSaved);
        } catch (error) {
            if (editItem) {
                logger.error('Error updating recurring item:', error);
                toast.error('Failed to update');
            } else {
                logger.error('Error creating recurring item:', error);
                toast.error('Failed to add');
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <BottomSheet ref={sheetRef} visible={visible} onClose={onClose}>
            <SheetHeader
                title={editItem ? `Edit recurring ${typeWord}` : `New recurring ${typeWord}`}
                onClose={close}
            />

            <FormScrollView
                errorCount={Object.values(errors).filter(Boolean).length}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ paddingBottom: 24 }}
            >
                <TextField
                    label="Amount"
                    value={amount}
                    onChange={v => { setAmount(v); clearError('amount'); }}
                    placeholder="0.00"
                    prefix={currencySymbol}
                    numeric
                    error={errors.amount}
                    hint={amountInWords}
                />

                {/* Frequency */}
                <View className="mb-6">
                    <ThemedText type="kicker" className="mb-1">Frequency</ThemedText>
                    <SegmentedControl options={FREQUENCY_SEGMENTS} value={frequency} onChange={setFrequency} />
                </View>

                {/* Category */}
                <View className="mb-6">
                    <ThemedText type="kicker" className="mb-3">Category</ThemedText>
                    <CategoryChips
                        categories={filteredCategories}
                        selectedCategoryId={categoryId}
                        onSelect={id => { setCategoryId(id); clearError('category'); }}
                    />
                    {!!errors.category && <FieldError message={errors.category} />}
                </View>

                {/* Account */}
                <View className="mb-6">
                    <ThemedText type="kicker" className="mb-3">Payment method</ThemedText>
                    <View className="flex-row flex-wrap" style={{ gap: 8 }} accessibilityRole="radiogroup">
                        {(accounts || []).map(acc => {
                            if (!acc?.id) return null;
                            const on = accountId === acc.id;
                            return (
                                <Pressable
                                    key={acc.id}
                                    onPress={() => { setAccountId(acc.id); clearError('account'); }}
                                    accessibilityRole="radio"
                                    accessibilityState={{ selected: on }}
                                    accessibilityLabel={acc.name}
                                    className="flex-row items-center rounded-full px-3.5"
                                    style={({ pressed }) => ({
                                        minHeight: 44,
                                        borderWidth: on ? 1.5 : 1,
                                        borderColor: on ? colors.textPrimary : colors.divider,
                                        backgroundColor: on ? colors.surface : pressed ? colors.backgroundAlt : 'transparent',
                                    })}
                                >
                                    <Ionicons name={(acc.icon || 'wallet') as IoniconsName} size={15} color={acc.color || colors.textMuted} />
                                    <ThemedText type="label" className="ml-1.5" style={{ color: on ? colors.textPrimary : colors.textSecondary }}>
                                        {acc.name}
                                    </ThemedText>
                                </Pressable>
                            );
                        })}
                    </View>
                    {!!errors.account && <FieldError message={errors.account} />}
                </View>

                <TextField
                    label="Note"
                    value={notes}
                    onChange={setNotes}
                    placeholder="Description"
                    multiline
                    numberOfLines={2}
                    containerClassName="mb-8"
                />

                <AppButton
                    label={editItem ? `Update recurring ${typeWord}` : `Add recurring ${typeWord}`}
                    onPress={handleSubmit}
                    loading={isSubmitting}
                    disabled={isSubmitting}
                />
            </FormScrollView>
        </BottomSheet>
    );
}
