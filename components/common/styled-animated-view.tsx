/**
 * StyledAnimatedView: a Reanimated Animated.View that also takes `className`.
 *
 * Why not cssInterop(Animated.View, { className: 'style' }): NativeWind then
 * handles every Animated.View in the app and merges its `style` array into one
 * object. Reanimated finds its animated-style handle inside that object and
 * keeps only the animated values, so every plain style next to it is lost:
 * sheets render with no background, width or padding, backdrops vanish,
 * buttons lose their layout. Here NativeWind writes the className styles to
 * a separate prop, and the `style` array reaches Reanimated untouched.
 *
 * Plain Animated.View (no className) is not touched by NativeWind at all.
 */
import { cssInterop } from 'nativewind';
import React, { forwardRef } from 'react';
import type { StyleProp, View, ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

type AnimatedViewProps = React.ComponentProps<typeof Animated.View>;

type BaseProps = AnimatedViewProps & {
  /** Styles NativeWind resolved from className. Inline `style` wins over them. */
  classStyle?: StyleProp<ViewStyle>;
};

const ClassStyledAnimatedView = forwardRef<View, BaseProps>(function ClassStyledAnimatedView(
  { classStyle, style, ...rest },
  ref,
) {
  return <Animated.View ref={ref} {...rest} style={classStyle ? [classStyle, style] : style} />;
});

cssInterop(ClassStyledAnimatedView, { className: 'classStyle' });

export const StyledAnimatedView = ClassStyledAnimatedView as React.ForwardRefExoticComponent<
  AnimatedViewProps & { className?: string } & React.RefAttributes<View>
>;
