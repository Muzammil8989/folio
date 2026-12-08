import { useThemeColors } from '@/hooks/use-theme-colors';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { Pressable } from './pressable';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemedText } from './themed-text';

const BACK_SIZE = 44;

export interface ScreenHeaderProps {
    title: string;
    /** One muted line under the title. */
    subtitle?: string;
    /** Small uppercase line above the title, e.g. "NOVEMBER 2026". */
    kicker?: string;
    onBack?: () => void;
    /** Hide the back chevron — tab screens are roots and have nothing to go back to. */
    showBack?: boolean;
    right?: React.ReactNode;
    /** Add safe-area top padding to the header itself (use when header is NOT inside a SafeArea-padded ScrollView) */
    withInsets?: boolean;
    /** Show a hairline rule under the header */
    border?: boolean;
}

/**
 * The one header for every screen.
 *
 * Tab screens:   <ScreenHeader showBack={false} kicker="NOVEMBER 2026" title="Budgets" right={…} />
 * Stack screens: <ScreenHeader title="Loans" subtitle="2 open" />
 */
export function ScreenHeader({
    title,
    subtitle,
    kicker,
    onBack,
    showBack = true,
    right,
    withInsets = false,
    border = false,
}: ScreenHeaderProps) {
    const colors = useThemeColors();
    const insets = useSafeAreaInsets();
    // Width the right-hand buttons really take (1 or 2 round buttons, or more).
    const [rightWidth, setRightWidth] = useState(0);

    // Detail screens centre the title between the back arrow and the buttons;
    // tab roots (no back arrow) keep the large left-aligned editorial title.
    const centered = showBack;
    // Both sides get the same width so the title sits in the true middle.
    const sideWidth = Math.max(BACK_SIZE, rightWidth);
    const align = centered ? 'center' : 'flex-start';

    const back = showBack && (
        <Pressable
            onPress={onBack ?? (() => router.back())}
            className="w-11 h-11 items-center justify-center rounded-full"
            style={{ marginLeft: -12 }}
            hitSlop={4}
            accessibilityRole="button"
            accessibilityLabel="Back"
        >
            <Ionicons name="chevron-back" size={24} color={colors.textPrimary} />
        </Pressable>
    );

    const titleBlock = (
        <View className="flex-1" style={{ alignItems: align }}>
            {!!kicker && (
                <ThemedText type="kicker" className="mb-1" numberOfLines={1} style={{ textAlign: centered ? 'center' : 'left' }}>
                    {kicker}
                </ThemedText>
            )}
            {/* A long title shrinks to fit beside the buttons instead of ending in "…". */}
            <ThemedText
                type="headline"
                className="text-[28px] leading-[34px]"
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
                accessibilityRole="header"
                style={{ textAlign: centered ? 'center' : 'left', maxWidth: '100%' }}
            >
                {title}
            </ThemedText>
            {subtitle ? (
                <ThemedText type="caption" className="mt-1" numberOfLines={1} style={{ textAlign: centered ? 'center' : 'left', maxWidth: '100%' }}>
                    {subtitle}
                </ThemedText>
            ) : null}
        </View>
    );

    return (
        <View
            className={`px-5 pb-4${border ? ' border-b border-divider dark:border-dark-divider' : ''}`}
            style={{ paddingTop: withInsets ? insets.top + 12 : 16 }}
        >
            <View className="flex-row items-center" style={{ minHeight: BACK_SIZE }}>
                {centered ? (
                    <>
                        <View style={{ width: sideWidth, alignItems: 'flex-start' }}>{back}</View>
                        {titleBlock}
                        {/* Absolute so it measures its natural width, whatever the slot allows. */}
                        <View style={{ width: sideWidth, alignSelf: 'stretch' }}>
                            {right ? (
                                <View
                                    className="flex-row items-center gap-2"
                                    style={{ position: 'absolute', right: 0, top: 0, bottom: 0 }}
                                    onLayout={e => setRightWidth(Math.ceil(e.nativeEvent.layout.width))}
                                >
                                    {right}
                                </View>
                            ) : null}
                        </View>
                    </>
                ) : (
                    <>
                        {titleBlock}
                        {right ? <View className="ml-3 flex-row items-center gap-2">{right}</View> : null}
                    </>
                )}
            </View>
        </View>
    );
}

/** Round 44px icon button for header right slots. */
export function HeaderIconButton({
    icon,
    onPress,
    accessibilityLabel,
}: {
    icon: React.ComponentProps<typeof Ionicons>['name'];
    onPress: () => void;
    accessibilityLabel: string;
}) {
    const colors = useThemeColors();
    return (
        <Pressable
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel}
            className="w-11 h-11 rounded-full items-center justify-center border border-divider dark:border-dark-divider"
            style={({ pressed }) => ({ backgroundColor: pressed ? colors.backgroundAlt : 'transparent' })}
        >
            <Ionicons name={icon} size={20} color={colors.textPrimary} />
        </Pressable>
    );
}
