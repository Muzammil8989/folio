import { parseAmount } from '@/lib/utils/currency';
import { AppButton, BottomSheet, BottomSheetRef, FieldError, FormScrollView, SheetHeader, TextField, ThemedText } from '@/components/common';
import { Pressable } from '@/components/common/pressable';
import { useAccounts } from '@/features/accounts/hooks/use-accounts';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { createHouseholdTransfer, getCategories } from '@/lib/db/queries';
import { formatWithCommas } from '@/lib/utils/format-amount';
import { logger } from '@/lib/logger';
import { toast } from '@/lib/toast';
import { POPULAR_CURRENCIES } from '@/features/user/services/user-service';
import { IoniconsName } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { toLocalDateStr } from '@/components/common/calendar-picker';

interface TransferModalProps {
    visible: boolean;
    onClose: () => void;
    onSuccess: () => void;
    remaining: number;
    currencyCode: string;
}

type Errors = { amount?: string; account?: string };

export function TransferModal({ visible, onClose, onSuccess, remaining, currencyCode }: TransferModalProps) {
    const insets = useSafeAreaInsets();
    const colors = useThemeColors();
    const { accounts, refresh: refreshAccounts } = useAccounts();
    const currencySymbol = POPULAR_CURRENCIES.find(c => c.code === currencyCode)?.symbol ?? '$';
    const sheetRef = useRef<BottomSheetRef>(null);

    const [amount, setAmount] = useState('');
    const [selectedAccountId, setSelectedAccountId] = useState<number | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errors, setErrors] = useState<Errors>({});

    const remainingLabel = `${currencySymbol}${remaining.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

    useEffect(() => {
        if (visible) {
            refreshAccounts();
            // Round to cents: remaining can carry float noise (0.30000000000000004).
            setAmount(remaining > 0 ? (Math.round(remaining * 100) / 100).toFixed(2) : '');
            setSelectedAccountId(null);
            setErrors({});
        }
    }, [visible, remaining, refreshAccounts]);

    const handleClose = () => {
        Keyboard.dismiss();
        sheetRef.current?.dismiss(onClose);
    };

    const handleAmountChange = (v: string) => {
        setAmount(v);
        if (errors.amount) setErrors(e => ({ ...e, amount: undefined }));
    };

    const selectAccount = (id: number) => {
        setSelectedAccountId(id);
        if (errors.account) setErrors(e => ({ ...e, account: undefined }));
    };

    const handleTransfer = async () => {
        const parsed = parseAmount(amount);
        const next: Errors = {};
        if (!amount || isNaN(parsed) || parsed <= 0) {
            next.amount = 'Enter an amount above zero';
        } else if (Math.round(parsed * 100) > Math.round(remaining * 100)) {
            next.amount = `Can't be more than what's left (${currencySymbol}${remaining.toLocaleString('en-US', { maximumFractionDigits: 2 })})`;
        }
        if (!selectedAccountId) next.account = 'Choose an account to transfer to';
        if (next.amount || next.account || !selectedAccountId) {
            setErrors(next);
            return;
        }

        const selectedAccount = accounts.find(a => a.id === selectedAccountId);
        const accountName = selectedAccount?.name ?? 'Account';
        const today = toLocalDateStr(new Date());

        setIsSubmitting(true);
        try {
            const incomeCategories = await getCategories('income');
            const otherIncome = incomeCategories.find(c => c.name === 'Other Income') ?? incomeCategories[0];
            if (!otherIncome) {
                toast.error('No income category found. Add one in Settings → Categories.');
                setIsSubmitting(false);
                return;
            }

            await createHouseholdTransfer({
                amount: parsed,
                accountId: selectedAccountId,
                accountName,
                incomeCategoryId: otherIncome.id,
                date: today,
            });

            toast.success(`${currencySymbol}${parsed.toLocaleString('en-US')} transferred to ${accountName}`);
            handleClose();
            onSuccess();
        } catch (e) {
            logger.error('TransferModal: failed to transfer', e);
            toast.error('Transfer failed. Please try again.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const parsedAmount = parseAmount(amount);
    const amountHint = !!amount && !isNaN(parsedAmount) && parsedAmount > 0 ? formatWithCommas(amount) : undefined;

    return (
        <BottomSheet
            ref={sheetRef}
            visible={visible}
            onClose={onClose}
            maxHeight="90%"
            paddingBottom={insets.bottom + 32}
            keyboardAvoiding
        >
            <SheetHeader kicker="Household" title="Transfer to account" onClose={handleClose} />

            <FormScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ paddingBottom: 24 }}
            >
                <ThemedText type="caption" className="text-sm leading-5 -mt-2 mb-5">
                    Remaining balance will be deducted from household and added to your account. Both entries can be deleted independently.
                </ThemedText>

                {/* Available */}
                <View className="flex-row items-center justify-between py-3 mb-2 border-t border-b border-divider dark:border-dark-divider">
                    <ThemedText type="label" style={{ color: colors.textSecondary }}>Available to transfer</ThemedText>
                    <ThemedText type="figure" className="text-[17px]">{remainingLabel}</ThemedText>
                </View>

                {/* How it works */}
                <View className="mb-6">
                    <View className="flex-row items-center py-2">
                        <Ionicons name="remove-circle-outline" size={16} color={colors.expense} style={{ marginRight: 8 }} />
                        <ThemedText type="caption" className="flex-1 text-[13px]" style={{ color: colors.textSecondary }}>
                            Household balance reduces by transfer amount
                        </ThemedText>
                    </View>
                    <View className="flex-row items-center py-2">
                        <Ionicons name="add-circle-outline" size={16} color={colors.income} style={{ marginRight: 8 }} />
                        <ThemedText type="caption" className="flex-1 text-[13px]" style={{ color: colors.textSecondary }}>
                            Selected account balance increases by same amount
                        </ThemedText>
                    </View>
                </View>

                <TextField
                    label="Amount to transfer"
                    value={amount}
                    onChange={handleAmountChange}
                    prefix={currencySymbol}
                    placeholder={String(remaining)}
                    numeric
                    hint={amountHint}
                    error={errors.amount}
                    containerClassName="mb-6"
                />

                {/* Account picker */}
                <ThemedText type="kicker" className="mb-1">Destination account</ThemedText>
                {accounts.length === 0 ? (
                    <ThemedText type="caption" className="text-center py-4">
                        No accounts available
                    </ThemedText>
                ) : (
                    <View accessibilityRole="radiogroup">
                        {accounts.map(account => {
                            const isSelected = selectedAccountId === account.id;
                            return (
                                <Pressable
                                    key={account.id}
                                    onPress={() => selectAccount(account.id)}
                                    accessibilityRole="radio"
                                    accessibilityState={{ checked: isSelected }}
                                    accessibilityLabel={`${account.name}, ${account.type}`}
                                    className="flex-row items-center py-3 min-h-[56px] border-b border-divider dark:border-dark-divider"
                                    style={({ pressed }) => pressed && { backgroundColor: colors.backgroundAlt }}
                                >
                                    <View className="w-9 h-9 rounded-full items-center justify-center mr-3 border border-divider dark:border-dark-divider">
                                        <Ionicons
                                            name={(account.icon as IoniconsName) || 'wallet-outline'}
                                            size={17}
                                            color={account.color || colors.textSecondary}
                                        />
                                    </View>
                                    <View className="flex-1">
                                        <ThemedText type="defaultSemiBold" className="text-[15px] leading-5" numberOfLines={1}>
                                            {account.name}
                                        </ThemedText>
                                        <ThemedText type="caption" className="capitalize">
                                            {account.type}
                                        </ThemedText>
                                    </View>
                                    <Ionicons
                                        name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
                                        size={22}
                                        color={isSelected ? colors.primary : colors.borderStrong}
                                    />
                                </Pressable>
                            );
                        })}
                    </View>
                )}
                <FieldError message={errors.account} className="mt-2" />

                <View className="mt-7">
                    <AppButton
                        label="Transfer to balance"
                        onPress={handleTransfer}
                        loading={isSubmitting}
                        disabled={isSubmitting}
                    />
                </View>
            </FormScrollView>
        </BottomSheet>
    );
}
