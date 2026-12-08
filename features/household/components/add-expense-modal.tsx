import { parseAmount } from '@/lib/utils/currency';
import { AmountInput, AppButton, BottomSheet, BottomSheetRef, FieldError, FormScrollView, SheetHeader, TextField, ThemedText } from '@/components/common';
import { CalendarPicker, toLocalDateStr } from '@/components/common/calendar-picker';
import { CategoryChips } from '@/features/transactions/components/category-chips';
import { useCategories } from '@/features/categories/hooks/use-categories';
import { createHouseholdExpense, updateHouseholdExpense, type HouseholdExpenseWithCategory } from '@/lib/db/queries';
import { NotificationService, type BudgetAlertEntry } from '@/features/notifications/services/notification-service';
import { BudgetSettings } from '@/features/budgets/services/budget-settings';
import { logger } from '@/lib/logger';
import { toast } from '@/lib/toast';
import { POPULAR_CURRENCIES } from '@/features/user/services/user-service';
import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DateField } from './date-field';

interface AddExpenseModalProps {
    visible: boolean;
    onClose: () => void;
    onSuccess: () => void;
    editingExpense: HouseholdExpenseWithCategory | null;
    currencyCode: string;
    /**
     * Start of the current household period. Earlier dates are disabled: an
     * expense before the period start would never be shown, archived or cleared.
     */
    periodStart?: string;
}

type Errors = { amount?: string; category?: string };

export function AddExpenseModal({ visible, onClose, onSuccess, editingExpense, currencyCode, periodStart }: AddExpenseModalProps) {
    const insets = useSafeAreaInsets();
    const { categories, refresh: refreshCategories } = useCategories('expense');
    const currencySymbol = POPULAR_CURRENCIES.find(c => c.code === currencyCode)?.symbol ?? '$';

    const [amount, setAmount] = useState('');
    const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
    const [date, setDate] = useState(toLocalDateStr(new Date()));
    const [notes, setNotes] = useState('');
    const [showCalendar, setShowCalendar] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errors, setErrors] = useState<Errors>({});
    const amountInputRef = useRef<TextInput>(null);
    const sheetRef = useRef<BottomSheetRef>(null);

    const isEditing = !!editingExpense;

    useEffect(() => {
        if (!visible || isEditing) return;
        const t = setTimeout(() => amountInputRef.current?.focus(), 400);
        return () => clearTimeout(t);
    }, [visible, isEditing]);

    useEffect(() => {
        if (visible) {
            refreshCategories();
            setErrors({});
            if (editingExpense) {
                setAmount(String(editingExpense.amount));
                setSelectedCategoryId(editingExpense.category_id);
                setDate(editingExpense.date);
                setNotes(editingExpense.notes ?? '');
            } else {
                setAmount('');
                setSelectedCategoryId(null);
                setDate(toLocalDateStr(new Date()));
                setNotes('');
            }
        }
    }, [visible, editingExpense, refreshCategories]);

    const handleClose = () => {
        amountInputRef.current?.blur();
        Keyboard.dismiss();
        setShowCalendar(false);
        sheetRef.current?.dismiss(onClose);
    };

    const handleAmountChange = (v: string) => {
        setAmount(v);
        if (errors.amount) setErrors(e => ({ ...e, amount: undefined }));
    };

    const handleCategorySelect = (id: number) => {
        setSelectedCategoryId(id);
        if (errors.category) setErrors(e => ({ ...e, category: undefined }));
    };

    const handleSubmit = async () => {
        const parsed = parseAmount(amount);
        const next: Errors = {};
        if (!amount || isNaN(parsed) || parsed <= 0) next.amount = 'Enter an amount above zero';
        if (!selectedCategoryId) next.category = 'Choose a category';
        if (next.amount || next.category) {
            setErrors(next);
            return;
        }
        setIsSubmitting(true);
        try {
            if (isEditing && editingExpense) {
                await updateHouseholdExpense(editingExpense.id, {
                    amount: parsed,
                    category_id: selectedCategoryId,
                    date,
                    notes: notes.trim() || null,
                });
                toast.success('Expense updated');
            } else {
                await createHouseholdExpense({
                    amount: parsed,
                    category_id: selectedCategoryId,
                    date,
                    notes: notes.trim() || null,
                });
                toast.success('Expense added');
            }
            // Fire-and-forget: alert when this pushes the period past 80% / 100% of its income.
            const added = isEditing && editingExpense ? parsed - editingExpense.amount : parsed;
            NotificationService.checkHouseholdBudgetAlert(added, date).catch(() => {});
            // Budgets too, when household expenses count against them.
            BudgetSettings.getIncludeHousehold().then(include => {
                if (!include) return;
                const entries: BudgetAlertEntry[] = [{ categoryId: selectedCategoryId!, amount: parsed, date }];
                if (isEditing && editingExpense?.category_id != null) {
                    entries.push({ categoryId: editingExpense.category_id, amount: -editingExpense.amount, date: editingExpense.date });
                }
                return NotificationService.checkBudgetAlerts(entries);
            }).catch(() => {});
            handleClose();
            onSuccess();
        } catch (e) {
            logger.error('AddExpenseModal: failed to save', e);
            toast.error('Failed to save expense');
        } finally {
            setIsSubmitting(false);
        }
    };

    const formattedDate = (() => {
        const [y, m, d] = date.split('-').map(Number);
        return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    })();

    if (showCalendar) {
        return (
            <CalendarPicker
                selectedDate={date}
                onSelectDate={(d) => { setDate(d); setShowCalendar(false); }}
                onClose={() => setShowCalendar(false)}
                minimumDate={periodStart || undefined}
            />
        );
    }

    return (
        <BottomSheet
            ref={sheetRef}
            visible={visible}
            onClose={onClose}
            maxHeight="92%"
            paddingBottom={insets.bottom + 32}
            keyboardAvoiding
        >
            <SheetHeader kicker="Household" title={isEditing ? 'Edit expense' : 'Add expense'} onClose={handleClose} />

            <FormScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ paddingBottom: 24 }}
            >
                <AmountInput
                    ref={amountInputRef}
                    value={amount}
                    onChange={handleAmountChange}
                    currencySymbol={currencySymbol}
                />
                <FieldError message={errors.amount} className="-mt-3 mb-5 text-center" />

                {/* Category */}
                <ThemedText type="kicker" className="mb-3">Category</ThemedText>
                <View className={errors.category ? 'mb-2' : 'mb-7'}>
                    <CategoryChips
                        categories={categories}
                        selectedCategoryId={selectedCategoryId}
                        onSelect={handleCategorySelect}
                    />
                </View>
                <FieldError message={errors.category} className="mb-5" />

                <DateField label="Date" value={formattedDate} onPress={() => setShowCalendar(true)} />

                <TextField
                    label="Note (optional)"
                    value={notes}
                    onChange={setNotes}
                    placeholder="Add a note"
                    multiline
                    numberOfLines={2}
                    containerClassName="mb-7"
                />

                <AppButton
                    label={isEditing ? 'Update expense' : 'Add expense'}
                    onPress={handleSubmit}
                    loading={isSubmitting}
                    disabled={isSubmitting}
                />
            </FormScrollView>
        </BottomSheet>
    );
}
