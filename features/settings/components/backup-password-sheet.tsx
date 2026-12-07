import { AppButton, BottomSheet, BottomSheetRef, FormScrollView, SheetHeader, TextField, ThemedText } from '@/components/common';
import { MIN_PASSWORD_LENGTH } from '@/features/backup/services/backup-crypto';
import { BackupService } from '@/features/backup/services/backup-service';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { logger } from '@/lib/logger';
import { toast } from '@/lib/toast';
import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface BackupPasswordSheetProps {
    visible: boolean;
    /** Whether a backup password is already set. */
    enabled: boolean;
    onClose: () => void;
    onChanged: () => void;
}

type Errors = { password?: string; confirm?: string };

/**
 * Set, change or turn off the backup password. With one set, every backup
 * (manual and automatic) is encrypted; restoring needs the password.
 */
export function BackupPasswordSheet({ visible, enabled, onClose, onChanged }: BackupPasswordSheetProps) {
    const colors = useThemeColors();
    const insets = useSafeAreaInsets();
    const sheetRef = useRef<BottomSheetRef>(null);
    const [editing, setEditing] = useState(!enabled);
    const [password, setPassword] = useState('');
    const [confirm, setConfirm] = useState('');
    const [errors, setErrors] = useState<Errors>({});
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        if (!visible) return;
        setEditing(!enabled);
        setPassword('');
        setConfirm('');
        setErrors({});
    }, [visible, enabled]);

    const close = () => sheetRef.current?.dismiss(onClose);

    const save = async () => {
        const next: Errors = {};
        if (password.length < MIN_PASSWORD_LENGTH) next.password = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
        else if (confirm !== password) next.confirm = 'The passwords don\'t match.';
        setErrors(next);
        if (next.password || next.confirm) return;
        setBusy(true);
        try {
            // Key derivation is deliberately slow (a few seconds on a phone).
            await BackupService.setBackupPassword(password);
            toast.success('Backups are now encrypted');
            onChanged();
            close();
        } catch (e) {
            logger.error('Could not set backup password', e);
            toast.error('Could not set the backup password');
        } finally {
            setBusy(false);
        }
    };

    const turnOff = async () => {
        setBusy(true);
        try {
            await BackupService.clearBackupPassword();
            toast.info('Backups are no longer encrypted');
            onChanged();
            close();
        } finally {
            setBusy(false);
        }
    };

    return (
        <BottomSheet ref={sheetRef} visible={visible} onClose={onClose} paddingBottom={insets.bottom + 24} keyboardAvoiding>
            <SheetHeader kicker="Backup" title={enabled && !editing ? 'Backup password' : enabled ? 'Change backup password' : 'Set a backup password'} onClose={close} />

            <FormScrollView errorCount={Object.values(errors).filter(Boolean).length} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 8 }}>
                {enabled && !editing ? (
                    <>
                        <ThemedText className="text-[15px] leading-6 mb-6" style={{ color: colors.textSecondary }}>
                            Your backups are encrypted. You need this password to restore them on any phone.
                        </ThemedText>
                        <AppButton label="Change password" icon="key-outline" onPress={() => setEditing(true)} />
                        <View className="h-2" />
                        <AppButton label="Turn off encryption" variant="secondary" onPress={turnOff} loading={busy} disabled={busy} />
                        <ThemedText type="caption" className="mt-3">
                            Backups you already saved stay encrypted with the old password.
                        </ThemedText>
                    </>
                ) : (
                    <>
                        <ThemedText className="text-[15px] leading-6 mb-4" style={{ color: colors.textSecondary }}>
                            Encrypts every backup file, so it can&apos;t be read if someone else gets hold of it.
                        </ThemedText>
                        <View className="rounded-xl px-4 py-3 mb-5 bg-warningBg dark:bg-dark-warningBg">
                            <ThemedText className="text-[14px] leading-5" style={{ color: colors.warningText }}>
                                If you forget this password, encrypted backups can&apos;t be opened. Folio can&apos;t recover it.
                            </ThemedText>
                        </View>
                        <TextField
                            label="Password"
                            value={password}
                            onChange={v => { setPassword(v); if (errors.password) setErrors(e => ({ ...e, password: undefined })); }}
                            secureTextEntry
                            autoCapitalize="none"
                            autoCorrect={false}
                            textContentType="newPassword"
                            hint={`At least ${MIN_PASSWORD_LENGTH} characters. A short sentence is easy to remember.`}
                            error={errors.password}
                        />
                        <TextField
                            label="Confirm password"
                            value={confirm}
                            onChange={v => { setConfirm(v); if (errors.confirm) setErrors(e => ({ ...e, confirm: undefined })); }}
                            secureTextEntry
                            autoCapitalize="none"
                            autoCorrect={false}
                            textContentType="newPassword"
                            error={errors.confirm}
                            containerClassName="mb-6"
                        />
                        <AppButton
                            label={busy ? 'Encrypting…' : 'Save password'}
                            icon="lock-closed-outline"
                            onPress={save}
                            loading={busy}
                            disabled={busy}
                        />
                    </>
                )}
            </FormScrollView>
        </BottomSheet>
    );
}
