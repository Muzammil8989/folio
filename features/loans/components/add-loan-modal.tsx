import { parseAmount } from '@/lib/utils/currency';
import { AmountInput, AppButton, BottomSheet, BottomSheetRef, FieldButton, FieldError, FormScrollView, SegmentedControl, type SegmentOption, SheetHeader, TextField, ThemedText } from '@/components/common';
import { CalendarPicker, toLocalDateStr } from '@/components/common/calendar-picker';
import { AccountPicker } from '@/features/transactions/components/account-picker';
import { useAccounts } from '@/features/accounts/hooks/use-accounts';
import { SystemLoanCategoryIds } from '@/features/loans/hooks/use-loans';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { createLoan, LoanWithDetails, updateLoan } from '@/lib/db/queries';
import { logger } from '@/lib/logger';
import { toast } from '@/lib/toast';
import { POPULAR_CURRENCIES } from '@/features/user/services/user-service';
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type LoanType = 'given' | 'taken';
type FieldErrors = Partial<Record<'person' | 'amount' | 'account', string>>;

const TYPE_SEGMENTS: readonly SegmentOption<LoanType>[] = [
  { key: 'given', label: 'Given (I lent)', accessibilityLabel: 'Given: I lent money' },
  { key: 'taken', label: 'Taken (I borrowed)', accessibilityLabel: 'Taken: I borrowed money' },
];

interface AddLoanModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess: () => void;
  editingLoan?: LoanWithDetails | null;
  currencyCode: string;
  categoryIds: SystemLoanCategoryIds;
}

export function AddLoanModal({ visible, onClose, onSuccess, editingLoan, currencyCode, categoryIds }: AddLoanModalProps) {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const { accounts } = useAccounts();
  const currencySymbol = POPULAR_CURRENCIES.find(c => c.code === currencyCode)?.symbol ?? '$';
  const sheetRef = useRef<BottomSheetRef>(null);

  const isEditing = !!editingLoan;

  const [loanType, setLoanType] = useState<LoanType>('given');
  const [personName, setPersonName] = useState('');
  const [amount, setAmount] = useState('');
  const [selectedAccountId, setSelectedAccountId] = useState<number | null>(null);
  const [date, setDate] = useState(toLocalDateStr(new Date()));
  const [showDueDate, setShowDueDate] = useState(false);
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showDueDatePicker, setShowDueDatePicker] = useState(false);
  const [showAccountPicker, setShowAccountPicker] = useState(false);

  useEffect(() => {
    if (visible) {
      setErrors({});
      if (editingLoan) {
        setLoanType(editingLoan.type);
        setPersonName(editingLoan.person_name);
        setAmount(String(editingLoan.amount));
        setSelectedAccountId(editingLoan.account_id);
        setDate(editingLoan.date);
        if (editingLoan.due_date) { setShowDueDate(true); setDueDate(editingLoan.due_date); }
        else { setShowDueDate(false); setDueDate(''); }
        setNotes(editingLoan.notes ?? '');
      } else {
        setLoanType('given');
        setPersonName('');
        setAmount('');
        setSelectedAccountId(accounts.length > 0 ? accounts[0].id : null);
        setDate(toLocalDateStr(new Date()));
        setShowDueDate(false);
        setDueDate('');
        setNotes('');
      }
    }
    // Only reset when the sheet opens or switches loan, not when the accounts
    // list refreshes mid-entry (that wiped what the user had typed).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, editingLoan]);

  useEffect(() => {
    if (accounts.length > 0 && !selectedAccountId && !isEditing) {
      setSelectedAccountId(accounts[0].id);
    }
  }, [accounts, selectedAccountId, isEditing]);

  const selectedAccount = accounts.find(a => a.id === selectedAccountId);

  const clearError = (field: keyof FieldErrors) => {
    setErrors(prev => (prev[field] ? { ...prev, [field]: undefined } : prev));
  };

  const handleClose = () => {
    Keyboard.dismiss();
    setShowDatePicker(false);
    setShowDueDatePicker(false);
    setShowAccountPicker(false);
    sheetRef.current?.dismiss(onClose);
  };

  const handleSubmit = async () => {
    const parsed = parseAmount(amount);
    const next: FieldErrors = {};
    if (!personName.trim()) next.person = 'Enter a name';
    if (!amount || isNaN(parsed) || parsed <= 0) next.amount = 'Enter an amount greater than zero';
    if (!selectedAccountId) next.account = 'Choose an account';
    if (next.person || next.amount || next.account) {
      setErrors(next);
      return;
    }
    if (!selectedAccountId) return;

    setIsSubmitting(true);
    try {
      if (isEditing && editingLoan) {
        await updateLoan(editingLoan.id, {
          person_name: personName.trim(),
          due_date: showDueDate && dueDate ? dueDate : null,
          notes: notes.trim() || null,
        });
        toast.success('Loan updated');
      } else {
        await createLoan(
          { type: loanType, person_name: personName.trim(), amount: parsed, account_id: selectedAccountId, date, due_date: showDueDate && dueDate ? dueDate : null, notes: notes.trim() || null, is_settled: 0 },
          categoryIds
        );
        toast.success(loanType === 'given' ? 'Loan given recorded' : 'Loan taken recorded');
      }
      handleClose();
      onSuccess();
    } catch (e) {
      logger.error('AddLoanModal: failed to save', e);
      toast.error('Failed to save loan');
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatDisplayDate = (d: string) => {
    if (!d) return '';
    const [y, m, day] = d.split('-').map(Number);
    return new Date(y, m - 1, day).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  if (showDatePicker) {
    return <CalendarPicker selectedDate={date} onSelectDate={(d) => { setDate(d); setShowDatePicker(false); }} onClose={() => setShowDatePicker(false)} />;
  }
  if (showDueDatePicker) {
    return <CalendarPicker selectedDate={dueDate || toLocalDateStr(new Date())} onSelectDate={(d) => { setDueDate(d); setShowDueDatePicker(false); }} onClose={() => setShowDueDatePicker(false)} />;
  }

  return (
    <>
      <BottomSheet
        ref={sheetRef}
        visible={visible}
        onClose={onClose}
        maxHeight="92%"
        paddingBottom={insets.bottom + 32}
        keyboardAvoiding
      >
        <SheetHeader title={isEditing ? 'Edit loan' : 'Add loan'} onClose={handleClose} />

        <FormScrollView errorCount={Object.values(errors).filter(Boolean).length} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 24 }}>
          {/* Type (new loans only) */}
          {!isEditing && (
            <SegmentedControl options={TYPE_SEGMENTS} value={loanType} onChange={setLoanType} className="mb-6" />
          )}

          <TextField
            label={loanType === 'given' ? 'Given to' : 'Taken from'}
            value={personName}
            onChange={v => { setPersonName(v); clearError('person'); }}
            placeholder={loanType === 'given' ? "Person's name" : 'Who gave you the money'}
            editable={!isEditing}
            error={errors.person}
            autoCapitalize="words"
          />

          {/* Amount */}
          {!isEditing && (
            <>
              <AmountInput
                value={amount}
                onChange={v => { setAmount(v); clearError('amount'); }}
                currencySymbol={currencySymbol}
              />
              <FieldError message={errors.amount} className="text-center -mt-3 mb-5" />
            </>
          )}

          {/* Account & date */}
          {!isEditing && (
            <View className="flex-row gap-3 mb-5">
              <View className="flex-1">
                <ThemedText type="kicker" className="mb-2">Account</ThemedText>
                <FieldButton
                  onPress={() => setShowAccountPicker(true)}
                  accessibilityLabel={`Account: ${selectedAccount?.name ?? 'none selected'}`}
                  icon={(selectedAccount?.icon ?? 'wallet-outline') as React.ComponentProps<typeof Ionicons>['name']}
                  iconColor={selectedAccount?.color ?? colors.textSecondary}
                  label={selectedAccount?.name ?? 'Choose'}
                  trailing="chevron-down"
                  error={!!errors.account}
                />
                <FieldError message={errors.account} className="mt-1.5" />
              </View>
              <View className="flex-1">
                <ThemedText type="kicker" className="mb-2">Date</ThemedText>
                <FieldButton
                  onPress={() => setShowDatePicker(true)}
                  accessibilityLabel={`Date: ${formatDisplayDate(date)}`}
                  icon="calendar-outline"
                  label={formatDisplayDate(date)}
                  trailing="chevron-forward"
                />
              </View>
            </View>
          )}

          {/* Due date (optional) */}
          <View className="border-t border-b border-divider dark:border-dark-divider mb-6">
            <View className="flex-row items-center justify-between min-h-[56px]">
              <View className="flex-row items-center flex-1 mr-3">
                <Ionicons name="time-outline" size={18} color={colors.textSecondary} style={{ marginRight: 10 }} />
                <View className="flex-1">
                  <ThemedText type="defaultSemiBold" className="text-[15px] leading-5">Due date</ThemedText>
                  {!showDueDate && <ThemedText type="caption">Optional</ThemedText>}
                </View>
              </View>
              <Switch
                value={showDueDate}
                onValueChange={setShowDueDate}
                trackColor={{ false: colors.borderStrong, true: colors.primary }}
                thumbColor={colors.textOnPrimary}
                accessibilityLabel="Due date"
              />
            </View>
            {showDueDate && (
              <View className="pb-4">
                <FieldButton
                  onPress={() => setShowDueDatePicker(true)}
                  accessibilityLabel={dueDate ? `Due date: ${formatDisplayDate(dueDate)}` : 'Pick due date'}
                  icon="calendar-outline"
                  label={dueDate ? formatDisplayDate(dueDate) : 'Pick due date'}
                  trailing="chevron-forward"
                />
              </View>
            )}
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
            label={isEditing ? 'Update loan' : loanType === 'given' ? 'Record loan given' : 'Record loan taken'}
            onPress={handleSubmit}
            loading={isSubmitting}
            disabled={isSubmitting}
          />
        </FormScrollView>
      </BottomSheet>

      <AccountPicker
        visible={showAccountPicker}
        accounts={accounts}
        selectedAccountId={selectedAccountId}
        onSelect={(id) => { setSelectedAccountId(id); clearError('account'); setShowAccountPicker(false); }}
        onClose={() => setShowAccountPicker(false)}
      />
    </>
  );
}
