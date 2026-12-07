/**
 * Lets `className` style Reanimated's Animated.View. NativeWind only maps
 * className on components it knows about; without this, rows and headers that
 * animate in (accounts, categories, bills, lock screen) rendered unstyled —
 * stacked vertically with no dividers. Imported once from the root layout.
 */
import { cssInterop } from 'nativewind';
import Animated from 'react-native-reanimated';

cssInterop(Animated.View, { className: 'style' });
