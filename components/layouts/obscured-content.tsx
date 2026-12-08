import React from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';

/**
 * Wraps app content that may sit underneath the lock screen or privacy cover.
 * Those overlays only cover it visually: without this, TalkBack / VoiceOver
 * can still swipe to (and activate) everything behind them.
 */
export function ObscuredContent({
    hidden,
    style,
    children,
}: {
    hidden: boolean;
    style?: StyleProp<ViewStyle>;
    children: React.ReactNode;
}) {
    return (
        <View
            // Always its own native layer. Under the New Architecture, toggling
            // the accessibility props below would otherwise turn this view's
            // layer on and off, and Android would detach and re-attach the whole
            // screen stack every time a sheet opens or the app is backgrounded:
            // sheets then show up behind the screen and screens draw over each
            // other (overlapping text).
            collapsable={false}
            style={style}
            accessibilityElementsHidden={hidden}
            importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
            testID="obscured-content"
        >
            {children}
        </View>
    );
}
