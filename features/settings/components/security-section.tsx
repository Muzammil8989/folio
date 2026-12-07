import React from 'react';
import { Platform } from 'react-native';

import { SettingsGroup } from './settings-group';
import { SettingsItem } from './settings-item';
import { ToggleRow } from './toggle-row';

interface SecuritySectionProps {
    isPinSet: boolean;
    bioAvailable: boolean;
    bioEnabled: boolean;
    onPinPress: () => void;
    onBioToggle: () => void;
}

export function SecuritySection({
    isPinSet,
    bioAvailable,
    bioEnabled,
    onPinPress,
    onBioToggle,
}: SecuritySectionProps) {
    // A browser has no keychain: a PIN kept in browser storage can be read or
    // cleared by anyone at the computer, so the web build doesn't offer a lock.
    if (Platform.OS === 'web') {
        return (
            <SettingsGroup title="Security">
                <SettingsItem
                    icon="lock-closed-outline"
                    title="No app lock in the browser"
                    subtitle="Use the iPhone or Android app to protect Folio with a PIN or biometrics."
                    showChevron={false}
                    noBorder
                />
            </SettingsGroup>
        );
    }

    return (
        <SettingsGroup title="Security">
            <SettingsItem
                icon="lock-closed-outline"
                title="PIN lock"
                subtitle={isPinSet ? 'Tap to remove your PIN' : 'Ask for a PIN when the app opens'}
                value={isPinSet ? 'On' : 'Off'}
                onPress={onPinPress}
                noBorder={!bioAvailable}
            />
            {bioAvailable && (
                <ToggleRow
                    icon="finger-print-outline"
                    title="Biometrics"
                    subtitle={
                        !isPinSet
                            ? 'Set a PIN first to use biometrics'
                            : bioEnabled
                                ? 'Unlock with Face ID or fingerprint'
                                : 'Off'
                    }
                    enabled={bioEnabled}
                    onToggle={onBioToggle}
                    disabled={!isPinSet}
                    noBorder
                />
            )}
        </SettingsGroup>
    );
}
