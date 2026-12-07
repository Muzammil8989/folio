import { AmountInput, AppButton, BottomSheet, BottomSheetRef, FieldError, SegmentedControl, SheetHeader, ThemedText, toLocalDateStr } from '@/components/common';
import { Pressable } from '@/components/common/pressable';
import { useAccounts } from '@/features/accounts/hooks/use-accounts';
import { NotificationService } from '@/features/notifications/services/notification-service';
import { AccountPicker } from '@/features/transactions/components/account-picker';
import { UserService } from '@/features/user/services/user-service';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { moveSavings } from '@/lib/db/queries';
import type { SavingsGoal } from '@/lib/db/schema';
import { logger } from '@/lib/logger';
import { toast } from '@/lib/toast';
import { parseAmount } from '@/lib/utils/currency';
import { IoniconsName } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Direction = 'deposit' | 'withdraw';

interface ContributeSheetProps {
    goal: SavingsGoal;
    currency: string;
    onClose: () => void;
    onSuccess: () => void;
}

/**
 * Move real money into or out of a savings goal. The chosen account's balance
 * changes and the goal follows, so the same money is never counted as both
 * "available" and "saved".
 */
export function ContributeSheet({ goal, currency, onClose, onSuccess }: ContributeSheetProps) {
    const colors = useThemeColors();
    const insets = useSafeAreaInsets();
    const { accounts } = useAccounts();
    const [direction, setDirection] = useState<Direction>('deposit');
    const [amount, setAmount] = useState('');
    const [accountId, setAccountId] = useState<number | null>(null);
    const [showPicker, setShowPicker] = useState(false);
    const [saving, setSaving] = useState(false);
    // The sheet is mounted per open, so errors start empty every time.
    const [errors, setErrors] = useState<{ amount?: string; account?: string }>({});
    const amountInputRef = useRef<TextInput>(null);
    const sheetRef = useRef<BottomSheetRef>(null);

    useEffect(() => {
        const t = setTimeout(() => amountInputRef.current?.focus(), 400);
        return () => clearTimeout(t);
    }, []);

    useEffect(() => {
        if (accountId === null && accounts.length > 0) setAccountId(accounts[0].id);
    }, [accounts, accountId]);

    const handleClose = () => {
        amountInputRef.current?.blur();
        Keyboard.dismiss();
        sheetRef.current?.dismiss(onClose);
    };

    const deposit = direction === 'deposit';
    const remaining = Math.max(0, goal.target_amount - goal.saved_amount);
    const account = accounts.find(a => a.id === accountId);
    const canWithdraw = goal.saved_amount > 0;

    const handleSave = async () => {
        const val = parseAmount(amount);
        const cents = Math.round(val * 100);
        let amountError: string | undefined;
        if (isNaN(val) || val <= 0) amountError = 'Enter a valid amount';
        else if (deposit && cents > Math.round(remaining * 100)) {
            amountError = `Only ${UserService.formatCurrency(remaining, currency)} left to reach this goal`;
        } else if (!deposit && cents > Math.round(goal.saved_amount * 100)) {
            amountError = `Only ${UserService.formatCurrency(goal.saved_amount, currency)} saved in this goal`;
        } else if (deposit && account && cents > Math.round(account.balance * 100) && account.type !== 'credit') {
            amountError = `Not enough in ${account.name}. Available: ${UserService.formatCurrency(Math.max(0, account.balance), currency)}`;
        }
        const accountError = accountId ? undefined : 'Choose an account';
        setErrors({ amount: amountError, account: accountError });
        if (amountError || !accountId) return;

        setSaving(true);
        try {
            const result = await moveSavings({ goalId: goal.id, accountId, amount: val, date: toLocalDateStr(new Date()), direction });
            if (deposit) {
                toast.success(result.is_completed ? 'Goal reached!' : 'Saved to goal');
                const oldPct = goal.target_amount > 0 ? (goal.saved_amount / goal.target_amount) * 100 : 0;
                const newPct = goal.target_amount > 0 ? (result.saved_amount / goal.target_amount) * 100 : 0;
                for (const milestone of [50, 75, 100]) {
                    if (oldPct < milestone && newPct >= milestone) {
                        NotificationService.sendSavingsMilestone(goal.name, milestone).catch(() => {});
                        break;
                    }
                }
            } else {
                toast.success('Moved back to your account');
            }
            onSuccess();
        } catch (e) {
            logger.error('Failed to move savings', e);
            toast.error(e instanceof Error && /^Only /.test(e.message) ? e.message : 'Could not update the goal');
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
                paddingHorizontal={24}
                paddingTop={16}
                paddingBottom={insets.bottom + 28}
                keyboardAvoiding
            >
                <SheetHeader kicker="Savings goal" title={goal.name} onClose={handleClose} />

                {canWithdraw && (
                    <SegmentedControl
                        options={[
                            { key: 'deposit', label: 'Add money' },
                            { key: 'withdraw', label: 'Withdraw' },
                        ]}
                        value={direction}
                        onChange={d => { setDirection(d); setAmount(''); setErrors({}); }}
                        className="mb-1"
                    />
                )}

                <AmountInput
                    ref={amountInputRef}
                    value={amount}
                    onChange={v => { setAmount(v); if (errors.amount) setErrors(e => ({ ...e, amount: undefined })); }}
                    placeholder="0"
                    fontSize={36}
                />

                <View className="-mt-2 mb-5">
                    <FieldError message={errors.amount} className="text-center mb-1" />
                    <ThemedText type="caption" className="text-center" style={{ fontVariant: ['tabular-nums'] }}>
                        {deposit
                            ? `${UserService.formatCurrency(remaining, currency)} left to reach ${UserService.formatCurrency(goal.target_amount, currency)}`
                            : `${UserService.formatCurrency(goal.saved_amount, currency)} saved in this goal`}
                    </ThemedText>
                </View>

                <ThemedText type="kicker" className="mb-2">{deposit ? 'From account' : 'Into account'}</ThemedText>
                <Pressable
                    onPress={() => setShowPicker(true)}
                    accessibilityRole="button"
                    accessibilityLabel={`${deposit ? 'From' : 'Into'} account: ${account?.name ?? 'none selected'}`}
                    accessibilityHint={errors.account}
                    className="h-12 rounded-xl px-3.5 flex-row items-center"
                    style={({ pressed }) => ({
                        backgroundColor: pressed ? colors.backgroundAlt : colors.surface,
                        borderColor: errors.account ? colors.expense : colors.borderStrong,
                        borderWidth: errors.account ? 1.5 : 1,
                    })}
                >
                    <Ionicons name={(account?.icon as IoniconsName) || 'wallet-outline'} size={16} color={account?.color || colors.textSecondary} style={{ marginRight: 8 }} />
                    <ThemedText type="label" className="flex-1 text-[14px]" numberOfLines={1}>{account?.name ?? 'Choose'}</ThemedText>
                    {!!account && (
                        <ThemedText type="caption" className="mr-2" style={{ fontVariant: ['tabular-nums'] }}>
                            {UserService.formatCurrency(account.balance, currency)}
                        </ThemedText>
                    )}
                    <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
                </Pressable>
                <FieldError message={errors.account} className="mt-1.5" />
                <View className="h-6" />

                <AppButton
                    label={deposit ? 'Save to goal' : 'Withdraw'}
                    onPress={handleSave}
                    loading={saving}
                    disabled={saving}
                />
                <View className="h-1" />
            </BottomSheet>

            <AccountPicker
                visible={showPicker}
                accounts={accounts}
                selectedAccountId={accountId}
                onSelect={(id) => {
                    setAccountId(id);
                    // A different account can also fix "Not enough in …".
                    setErrors({});
                    setShowPicker(false);
                }}
                onClose={() => setShowPicker(false)}
            />
        </>
    );
}
