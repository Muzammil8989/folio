import { parseAmount } from '@/lib/utils/currency';
import { AmountInput, AppButton, BottomSheet, BottomSheetRef, FieldError, FormScrollView, SegmentedControl, type SegmentOption, SheetHeader, ThemedText } from '@/components/common';
import { CalendarPicker, toLocalDateStr } from '@/components/common/calendar-picker';
import { HouseholdConfig, HouseholdPeriodOverlapError, upsertHouseholdConfig } from '@/lib/db/queries';
import { logger } from '@/lib/logger';
import { toast } from '@/lib/toast';
import { POPULAR_CURRENCIES } from '@/features/user/services/user-service';
import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, TextInput } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DateField } from './date-field';

type Period = 'monthly' | 'weekly' | 'yearly';
const PERIOD_SEGMENTS: readonly SegmentOption<Period>[] = [
    { key: 'monthly', label: 'Monthly' },
    { key: 'weekly', label: 'Weekly' },
    { key: 'yearly', label: 'Yearly' },
];
const PERIOD_NOUN: Record<Period, string> = { monthly: 'month', weekly: 'week', yearly: 'year' };

function formatDay(iso: string) {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

interface IncomeSetupModalProps {
    visible: boolean;
    onClose: () => void;
    onSuccess: () => void;
    existingConfig: HouseholdConfig | null;
    currencyCode: string;
}

type Errors = { amount?: string; startDate?: string };

export function IncomeSetupModal({ visible, onClose, onSuccess, existingConfig, currencyCode }: IncomeSetupModalProps) {
    const insets = useSafeAreaInsets();
    const currencySymbol = POPULAR_CURRENCIES.find(c => c.code === currencyCode)?.symbol ?? '$';

    const [amount, setAmount] = useState('');
    const [period, setPeriod] = useState<Period>('monthly');
    const [periodStartDate, setPeriodStartDate] = useState(toLocalDateStr(new Date()));
    const [showCalendar, setShowCalendar] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errors, setErrors] = useState<Errors>({});
    const amountInputRef = useRef<TextInput>(null);
    const sheetRef = useRef<BottomSheetRef>(null);

    useEffect(() => {
        if (!visible || !!existingConfig) return;
        const t = setTimeout(() => amountInputRef.current?.focus(), 400);
        return () => clearTimeout(t);
    }, [visible, existingConfig]);

    useEffect(() => {
        if (visible) {
            setErrors({});
            if (existingConfig) {
                setAmount(String(existingConfig.income_amount));
                setPeriod(existingConfig.period as Period);
                setPeriodStartDate(existingConfig.period_start_date);
            } else {
                setAmount('');
                setPeriod('monthly');
                setPeriodStartDate(toLocalDateStr(new Date()));
            }
        }
    }, [visible, existingConfig]);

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

    const handleSubmit = async () => {
        const parsed = parseAmount(amount);
        if (!amount || isNaN(parsed) || parsed <= 0) {
            setErrors(e => ({ ...e, amount: 'Enter an income above zero' }));
            return;
        }
        setIsSubmitting(true);
        try {
            await upsertHouseholdConfig({
                income_amount: parsed,
                period,
                period_start_date: periodStartDate,
            });
            toast.success(existingConfig ? 'Household income updated' : 'Household income set up');
            handleClose();
            onSuccess();
        } catch (e) {
            if (e instanceof HouseholdPeriodOverlapError) {
                // Starting earlier would pull a month that is already in history back in.
                setErrors(prev => ({
                    ...prev,
                    startDate: `Start date must be after ${formatDay(e.lastArchivedEnd)}: earlier months are already in history.`,
                }));
                return;
            }
            logger.error('IncomeSetupModal: failed to save', e);
            toast.error('Failed to save household income');
        } finally {
            setIsSubmitting(false);
        }
    };

    const formattedStartDate = formatDay(periodStartDate);
    const periodNoun = PERIOD_NOUN[period];

    if (showCalendar) {
        return (
            <CalendarPicker
                selectedDate={periodStartDate}
                onSelectDate={(d) => {
                    setPeriodStartDate(d);
                    setShowCalendar(false);
                    setErrors(e => ({ ...e, startDate: undefined }));
                }}
                onClose={() => setShowCalendar(false)}
                quickActions={[
                    { label: 'Today', date: toLocalDateStr(new Date()) },
                    { label: '1st of month', date: (() => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-01`; })() },
                ]}
            />
        );
    }

    return (
        <BottomSheet
            ref={sheetRef}
            visible={visible}
            onClose={onClose}
            maxHeight="90%"
            paddingBottom={insets.bottom + 32}
            keyboardAvoiding
        >
            <SheetHeader
                kicker="Household"
                title={existingConfig ? `This ${periodNoun}'s income` : 'Set up household income'}
                onClose={handleClose}
            />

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
                {errors.amount ? (
                    <FieldError message={errors.amount} className="-mt-3 mb-6 text-center" />
                ) : (
                    <ThemedText type="caption" className="-mt-3 mb-6 text-center">
                        {`Applies to this ${periodNoun} only. Each ${periodNoun} keeps its own income and expenses in history.`}
                    </ThemedText>
                )}

                <ThemedText type="kicker" className="mb-1">Resets every</ThemedText>
                <SegmentedControl options={PERIOD_SEGMENTS} value={period} onChange={setPeriod} className="mb-6" />

                <DateField
                    label="Period starts on"
                    value={formattedStartDate}
                    onPress={() => setShowCalendar(true)}
                    error={errors.startDate}
                    containerClassName="mb-7"
                />

                <AppButton
                    label={existingConfig ? 'Update income' : 'Save & start tracking'}
                    onPress={handleSubmit}
                    loading={isSubmitting}
                    disabled={isSubmitting}
                />
            </FormScrollView>
        </BottomSheet>
    );
}
