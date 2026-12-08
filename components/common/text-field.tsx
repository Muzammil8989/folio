import { useLiveText } from '@/hooks/use-live-text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { fonts } from '@/theme/typography';
import React, { forwardRef, useState } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { ThemedText } from './themed-text';

export interface TextFieldProps extends Omit<TextInputProps, 'value' | 'onChangeText' | 'onChange'> {
    label: string;
    value: string;
    onChange: (v: string) => void;
    /** Text before the input, e.g. a currency symbol. */
    prefix?: string;
    /** Text after the input, e.g. "shares". */
    suffix?: string;
    /** Line under the field; replaced by the error while there is one. */
    hint?: string;
    /** Shown under the field in the expense colour, and outlines it. */
    error?: string | null;
    /** Decimal keypad and the figure font. */
    numeric?: boolean;
    /** Spacing around the whole field (default mb-5). */
    containerClassName?: string;
}

/**
 * The one text input: kicker label, outlined box, focus ring, inline error.
 *
 * Fonts are set by family, never by `fontWeight`: a weight on top of a custom
 * font makes Android fall back to the system typeface.
 */
export const TextField = forwardRef<TextInput, TextFieldProps>(function TextField(
    { label, value, onChange, prefix, suffix, hint, error, numeric, multiline, containerClassName = 'mb-5', onFocus, onBlur, editable = true, style, ...rest },
    ref,
) {
    const colors = useThemeColors();
    const [text, handleChange] = useLiveText(value, onChange);
    const [focused, setFocused] = useState(false);
    const borderColor = error ? colors.expense : focused ? colors.inputBorderFocused : colors.inputBorder;

    return (
        <View className={containerClassName}>
            <ThemedText type="kicker" className="mb-2">{label}</ThemedText>
            <View
                className="flex-row rounded-xl px-4"
                style={{
                    alignItems: multiline ? 'flex-start' : 'center',
                    backgroundColor: editable ? colors.inputBg : colors.backgroundAlt,
                    borderColor,
                    // Thicker while focused or invalid; the padding shrinks to match so text doesn't shift.
                    borderWidth: focused || error ? 1.5 : 1,
                    paddingHorizontal: focused || error ? 15.5 : 16,
                    minHeight: multiline ? 72 : 52,
                }}
            >
                {!!prefix && (
                    <ThemedText style={{ color: colors.textMuted, fontFamily: fonts.figure, marginRight: 6 }}>{prefix}</ThemedText>
                )}
                <TextInput
                    ref={ref}
                    value={text}
                    onChangeText={handleChange}
                    placeholderTextColor={colors.inputPlaceholder}
                    keyboardType={numeric ? 'decimal-pad' : rest.keyboardType}
                    accessibilityLabel={label}
                    accessibilityHint={error ?? undefined}
                    underlineColorAndroid="transparent"
                    editable={editable}
                    multiline={multiline}
                    textAlignVertical={multiline ? 'top' : 'center'}
                    onFocus={e => { setFocused(true); onFocus?.(e); }}
                    onBlur={e => { setFocused(false); onBlur?.(e); }}
                    maxFontSizeMultiplier={1.3}
                    {...rest}
                    style={[
                        {
                            flex: 1,
                            paddingVertical: multiline ? 12 : 14,
                            fontSize: numeric ? 17 : 16,
                            color: editable ? colors.inputText : colors.textMuted,
                            fontFamily: numeric ? fonts.figureSemiBold : fonts.sansMedium,
                        },
                        numeric && { fontVariant: ['tabular-nums'] },
                        style,
                    ]}
                />
                {!!suffix && <ThemedText type="caption" style={{ marginLeft: 6 }}>{suffix}</ThemedText>}
            </View>
            {error ? (
                <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(120)}>
                    <ThemedText type="caption" className="mt-1.5" style={{ color: colors.expense }} accessibilityLiveRegion="polite">
                        {error}
                    </ThemedText>
                </Animated.View>
            ) : hint ? (
                <ThemedText type="caption" className="mt-1.5">{hint}</ThemedText>
            ) : null}
        </View>
    );
});
