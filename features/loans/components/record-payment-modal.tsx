import { parseAmount } from '@/lib/utils/currency';
import { AmountInput, AppButton, BottomSheet, BottomSheetRef, FieldButton, FieldError, FormScrollView, SheetHeader, TextField, ThemedText } from '@/components/common';
import { CalendarPicker, toLocalDateStr } from '@/components/common/calendar-picker';
import { Pressable } from '@/components/common/pressable';
import { SystemLoanCategoryIds } from '@/features/loans/hooks/use-loans';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { createLoanPayment, LoanWithDetails, toCents } from '@/lib/db/queries';
import { logger } from '@/lib/logger';
import { toast } from '@/lib/toast';
import { POPULAR_CURRENCIES, UserService } from '@/features/user/services/user-service';
import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, View, type TextInput } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface RecordPaymentModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess: () => void;
  loan: LoanWithDetails | null;
  currencyCode: string;
  categoryIds: SystemLoanCategoryIds;
}

export function RecordPaymentModal({ visible, onClose, onSuccess, loan, currencyCode, categoryIds }: RecordPaymentModalProps) {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const currencySymbol = POPULAR_CURRENCIES.find(c => c.code === currencyCode)?.symbol ?? '$';
  const sheetRef = useRef<BottomSheetRef>(null);

  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(toLocalDateStr(new Date()));
  const [notes, setNotes] = useState('');
  const [amountError, setAmountError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const amountInputRef = useRef<TextInput>(null);

  const isGiven = loan?.type === 'given';

  useEffect(() => {
    if (visible) {
      setAmount('');
      setDate(toLocalDateStr(new Date()));
      setNotes('');
      setAmountError(null);
      const t = setTimeout(() => amountInputRef.current?.focus(), 400);
      return () => clearTimeout(t);
    }
  }, [visible]);

  if (!loan) return null;

  const remaining = UserService.formatCurrency(loan.remaining_amount, currencyCode);

  const changeAmount = (v: string) => {
    setAmount(v);
    if (amountError) setAmountError(null);
  };

  const handleClose = () => {
    amountInputRef.current?.blur();
    Keyboard.dismiss();
    setShowDatePicker(false);
    sheetRef.current?.dismiss(onClose);
  };

  const handleSubmit = async () => {
    const parsed = parseAmount(amount);
    if (!amount || isNaN(parsed) || parsed <= 0) {
      setAmountError('Enter an amount greater than zero');
      return;
    }
    if (toCents(parsed) > toCents(loan.remaining_amount)) {
      setAmountError(`Amount exceeds the remaining ${remaining}`);
      return;
    }
    setIsSubmitting(true);
    try {
      await createLoanPayment(
        { loan_id: loan.id, amount: parsed, date, notes: notes.trim() || null },
        { id: loan.id, type: loan.type, person_name: loan.person_name, account_id: loan.account_id, amount: loan.amount, settled_amount: loan.settled_amount },
        categoryIds
      );
      const isFullyPaid = toCents(parsed) >= toCents(loan.remaining_amount);
      toast.success(isFullyPaid ? 'Loan fully settled!' : 'Payment recorded');
      handleClose();
      onSuccess();
    } catch (e) {
      logger.error('RecordPaymentModal: failed', e);
      toast.error(e instanceof Error && e.message.startsWith('Payment is more') ? e.message : 'Failed to record payment');
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatDisplayDate = (d: string) => {
    const [y, m, day] = d.split('-').map(Number);
    return new Date(y, m - 1, day).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  if (showDatePicker) {
    return <CalendarPicker selectedDate={date} onSelectDate={(d) => { setDate(d); setShowDatePicker(false); }} onClose={() => setShowDatePicker(false)} />;
  }

  return (
    <BottomSheet
      ref={sheetRef}
      visible={visible}
      onClose={onClose}
      maxHeight="85%"
      paddingBottom={insets.bottom + 32}
      keyboardAvoiding
    >
      <SheetHeader
        kicker={isGiven ? `From ${loan.person_name}` : `To ${loan.person_name}`}
        title={isGiven ? 'Record repayment' : 'Record payment'}
        onClose={handleClose}
      />

      {/* Remaining balance */}
      <View className="flex-row items-center justify-between py-3 border-t border-b border-divider dark:border-dark-divider">
        <View accessible accessibilityLabel={`Remaining ${remaining}`}>
          <ThemedText type="kicker">Remaining</ThemedText>
          <ThemedText type="figure" className="text-[22px] leading-7" numberOfLines={1}>
            {remaining}
          </ThemedText>
        </View>
        <Pressable
          onPress={() => changeAmount(String(loan.remaining_amount))}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`Use full amount, ${remaining}`}
          className="flex-row items-center min-h-[36px] px-3 rounded-full border border-borderStrong dark:border-dark-borderStrong"
          style={({ pressed }) => pressed && { backgroundColor: colors.backgroundAlt }}
        >
          <ThemedText type="label" style={{ color: colors.primary }}>Full amount</ThemedText>
        </Pressable>
      </View>

      <FormScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 24 }}>
        <AmountInput
          ref={amountInputRef}
          value={amount}
          onChange={changeAmount}
          currencySymbol={currencySymbol}
          // Money coming back to you reads as income; paying back is plain ink.
          color={isGiven ? colors.income : undefined}
        />
        <FieldError message={amountError} className="text-center -mt-3 mb-5" />

        <View className="mb-5">
          <ThemedText type="kicker" className="mb-2">Date</ThemedText>
          <FieldButton
            onPress={() => setShowDatePicker(true)}
            accessibilityLabel={`Date: ${formatDisplayDate(date)}`}
            icon="calendar-outline"
            label={formatDisplayDate(date)}
            trailing="chevron-forward"
          />
        </View>

        <TextField
          label="Notes (optional)"
          value={notes}
          onChange={setNotes}
          placeholder="Add a note"
          multiline
          numberOfLines={2}
          containerClassName="mb-8"
        />

        <AppButton
          label={isGiven ? 'Record repayment' : 'Record payment'}
          onPress={handleSubmit}
          loading={isSubmitting}
          disabled={isSubmitting}
        />
      </FormScrollView>
    </BottomSheet>
  );
}
