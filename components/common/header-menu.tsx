import { useThemeColors } from '@/hooks/use-theme-colors';
import { Ionicons } from '@expo/vector-icons';
import React, { useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { AppModal } from './app-modal';
import { Pressable } from './pressable';
import { ThemedText } from './themed-text';

export interface HeaderMenuItem {
    key: string;
    label: string;
    icon: React.ComponentProps<typeof Ionicons>['name'];
    onPress: () => void;
    destructive?: boolean;
}

const BUTTON_GAP = 6;
const EDGE_MARGIN = 12;
const MENU_MIN_WIDTH = 220;

/**
 * One round "more" button for a header's right slot. Tapping it opens a small
 * dropdown under the button with the given actions, so a header never needs
 * more than one button. Same 44px size as HeaderIconButton.
 */
export function HeaderMenu({
    items,
    accessibilityLabel = 'More options',
}: {
    items: HeaderMenuItem[];
    accessibilityLabel?: string;
}) {
    const colors = useThemeColors();
    const { width: windowWidth } = useWindowDimensions();
    const buttonRef = useRef<View>(null);
    const [anchor, setAnchor] = useState<{ top: number; right: number } | null>(null);

    const open = () => {
        buttonRef.current?.measureInWindow((x, y, w, h) => {
            setAnchor({ top: y + h + BUTTON_GAP, right: Math.max(EDGE_MARGIN, windowWidth - (x + w)) });
        });
    };
    const close = () => setAnchor(null);

    return (
        <>
            <Pressable
                ref={buttonRef}
                collapsable={false}
                onPress={open}
                accessibilityRole="button"
                accessibilityLabel={accessibilityLabel}
                accessibilityState={{ expanded: !!anchor }}
                className="w-11 h-11 rounded-full items-center justify-center border border-divider dark:border-dark-divider"
                style={({ pressed }) => ({ backgroundColor: pressed || anchor ? colors.backgroundAlt : 'transparent' })}
            >
                <Ionicons name="ellipsis-horizontal" size={20} color={colors.textPrimary} />
            </Pressable>

            <AppModal visible={!!anchor} transparent animationType="fade" onRequestClose={close}>
                <Pressable
                    style={StyleSheet.absoluteFill}
                    onPress={close}
                    accessibilityRole="button"
                    accessibilityLabel="Close menu"
                />
                {anchor && (
                    <Animated.View
                        entering={FadeInDown.duration(160)}
                        accessibilityRole="menu"
                        style={{
                            position: 'absolute',
                            top: anchor.top,
                            right: anchor.right,
                            minWidth: MENU_MIN_WIDTH,
                            paddingVertical: 6,
                            borderRadius: 16,
                            borderWidth: 1,
                            borderColor: colors.divider,
                            backgroundColor: colors.surface,
                            shadowColor: '#000',
                            shadowOpacity: 0.18,
                            shadowRadius: 16,
                            shadowOffset: { width: 0, height: 8 },
                            elevation: 8,
                        }}
                    >
                        {items.map((item, i) => (
                            <Pressable
                                key={item.key}
                                onPress={() => {
                                    close();
                                    item.onPress();
                                }}
                                accessibilityRole="menuitem"
                                accessibilityLabel={item.label}
                                className="flex-row items-center px-4"
                                style={({ pressed }) => ({
                                    minHeight: 48,
                                    backgroundColor: pressed ? colors.backgroundAlt : 'transparent',
                                    borderTopWidth: i === 0 ? 0 : StyleSheet.hairlineWidth,
                                    borderTopColor: colors.divider,
                                })}
                            >
                                <Ionicons
                                    name={item.icon}
                                    size={19}
                                    color={item.destructive ? colors.error : colors.textPrimary}
                                    style={{ marginRight: 12 }}
                                />
                                <ThemedText
                                    type="defaultSemiBold"
                                    className="text-[15px]"
                                    style={item.destructive ? { color: colors.error } : undefined}
                                >
                                    {item.label}
                                </ThemedText>
                            </Pressable>
                        ))}
                    </Animated.View>
                )}
            </AppModal>
        </>
    );
}
