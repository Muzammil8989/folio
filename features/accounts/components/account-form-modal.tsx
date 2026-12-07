import { parseAmount, getCurrencySymbol } from '@/lib/utils/currency';
import tokens from '@/theme/tokens';
import {
    AppButton,
    BottomSheet,
    FormScrollView,
    SheetHeader,
    TextField,
    ThemedText,
    type BottomSheetRef,
} from '@/components/common';
import { Pressable } from '@/components/common/pressable';
import { useUser } from '@/features/user/context/user-context';
import { AccountWithBalance, createAccount, updateAccount } from '@/lib/db/queries';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { logger } from '@/lib/logger';
import { toast } from '@/lib/toast';
import { IoniconsName } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import React, { useRef, useState } from 'react';
import { Keyboard, View } from 'react-native';

type AccountType = 'checking' | 'savings' | 'credit' | 'cash' | 'other';

const ACCOUNT_TYPES: { value: AccountType; label: string; icon: IoniconsName }[] = [
    { value: 'checking', label: 'Checking', icon: 'card' },
    { value: 'savings', label: 'Savings', icon: 'wallet' },
    { value: 'credit', label: 'Credit card', icon: 'card-outline' },
    { value: 'cash', label: 'Cash', icon: 'cash' },
    { value: 'other', label: 'Other', icon: 'ellipsis-horizontal-circle' },
];

const ACCOUNT_COLORS: string[] = tokens.swatches;

const ACCOUNT_ICONS = [
    'wallet', 'card', 'cash', 'business', 'briefcase',
    'gift', 'home', 'planet', 'rocket', 'shield'
] as const;

interface AccountFormModalProps {
    visible: boolean;
    /** Account being edited, or null when adding a new one. */
    editingAccount: AccountWithBalance | null;
    onClose: () => void;
    onSaved: () => void;
}

/**
 * Add / edit sheet for a payment method. Owns its form state so typing only
 * re-renders the sheet, not the account list behind it. The parent remounts
 * it (via `key`) each time it opens, so the initial state below is the reset.
 */
export function AccountFormModal({ visible, editingAccount, onClose, onSaved }: AccountFormModalProps) {
    const colors = useThemeColors();
    const { profile } = useUser();
    const sheetRef = useRef<BottomSheetRef>(null);

    const [name, setName] = useState(editingAccount?.name ?? '');
    const [type, setType] = useState<AccountType>(editingAccount?.type ?? 'checking');
    // Edit the stored opening balance; `balance` includes all transactions.
    const [balance, setBalance] = useState(editingAccount ? editingAccount.initial_balance.toString() : '0');
    const [selectedColor, setSelectedColor] = useState(editingAccount?.color || ACCOUNT_COLORS[0]);
    const [selectedIcon, setSelectedIcon] = useState<typeof ACCOUNT_ICONS[number]>(
        (editingAccount?.icon as typeof ACCOUNT_ICONS[number]) || 'wallet'
    );
    const [nameError, setNameError] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const close = () => {
        Keyboard.dismiss();
        sheetRef.current?.dismiss(onClose);
    };

    const handleSave = async () => {
        if (!name.trim()) {
            setNameError('Enter a name');
            return;
        }

        const numBalance = parseAmount(balance) || 0;

        setIsSubmitting(true);
        try {
            if (editingAccount) {
                await updateAccount(editingAccount.id, {
                    name: name.trim(),
                    type,
                    balance: numBalance,
                    color: selectedColor,
                    icon: selectedIcon,
                });
                toast.success('Payment method updated');
            } else {
                await createAccount({
                    name: name.trim(),
                    type,
                    balance: numBalance,
                    currency: profile.currency || 'USD',
                    color: selectedColor,
                    icon: selectedIcon,
                });
                toast.success('Payment method added');
            }
            Keyboard.dismiss();
            sheetRef.current?.dismiss(onSaved);
        } catch (error: any) {
            logger.error('Error saving account:', error);
            toast.error(error.message || 'Failed to save payment method');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <BottomSheet ref={sheetRef} visible={visible} onClose={onClose}>
            <SheetHeader
                title={editingAccount ? 'Edit payment method' : 'Add payment method'}
                onClose={close}
            />

            <FormScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ paddingBottom: 24 }}
            >
                <TextField
                    label="Name"
                    value={name}
                    onChange={v => { setName(v); if (nameError) setNameError(null); }}
                    placeholder="e.g. Chase Bank, Cash Wallet"
                    error={nameError}
                    autoCapitalize="words"
                />

                {/* Type */}
                <View className="mb-6">
                    <ThemedText type="kicker" className="mb-3">Type</ThemedText>
                    <View className="flex-row flex-wrap" style={{ gap: 8 }} accessibilityRole="radiogroup">
                        {ACCOUNT_TYPES.map(accountType => {
                            const on = type === accountType.value;
                            return (
                                <Pressable
                                    key={accountType.value}
                                    onPress={() => setType(accountType.value)}
                                    accessibilityRole="radio"
                                    accessibilityState={{ selected: on }}
                                    accessibilityLabel={accountType.label}
                                    className="flex-row items-center rounded-full px-3.5"
                                    style={({ pressed }) => ({
                                        minHeight: 44,
                                        borderWidth: on ? 1.5 : 1,
                                        borderColor: on ? colors.textPrimary : colors.divider,
                                        backgroundColor: on ? colors.surface : pressed ? colors.backgroundAlt : 'transparent',
                                    })}
                                >
                                    <Ionicons name={accountType.icon} size={15} color={on ? colors.primary : colors.textMuted} />
                                    <ThemedText type="label" className="ml-1.5" style={{ color: on ? colors.textPrimary : colors.textSecondary }}>
                                        {accountType.label}
                                    </ThemedText>
                                </Pressable>
                            );
                        })}
                    </View>
                </View>

                <TextField
                    label="Initial balance"
                    value={balance}
                    onChange={setBalance}
                    placeholder="0.00"
                    prefix={getCurrencySymbol(profile.currency)}
                    numeric
                />

                {/* Icon */}
                <View className="mb-6">
                    <ThemedText type="kicker" className="mb-3">Icon</ThemedText>
                    <View className="flex-row flex-wrap" style={{ gap: 8 }} accessibilityRole="radiogroup">
                        {ACCOUNT_ICONS.map(icon => {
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
                                    <Ionicons
                                        name={icon as IoniconsName}
                                        size={22}
                                        color={on ? selectedColor : colors.textMuted}
                                    />
                                </Pressable>
                            );
                        })}
                    </View>
                </View>

                {/* Colour */}
                <View className="mb-8">
                    <ThemedText type="kicker" className="mb-3">Color</ThemedText>
                    <View className="flex-row flex-wrap" style={{ gap: 8 }} accessibilityRole="radiogroup">
                        {ACCOUNT_COLORS.map((color, i) => {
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
                    label={`${editingAccount ? 'Update' : 'Add'} payment method`}
                    onPress={handleSave}
                    loading={isSubmitting}
                    disabled={isSubmitting}
                />
            </FormScrollView>
        </BottomSheet>
    );
}
