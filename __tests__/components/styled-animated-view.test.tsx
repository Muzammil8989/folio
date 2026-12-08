/**
 * Reanimated only recognises an animated style while its handle object is
 * still in the `style` array. If NativeWind merges the array into one object,
 * Reanimated keeps the animated values and drops every plain style next to
 * them (sheets lost their background, width and padding).
 */
import { StyledAnimatedView } from '@/components/common/styled-animated-view';
import { render, screen } from '@testing-library/react-native';
import React from 'react';
import Animated from 'react-native-reanimated';

// Shape of what useAnimatedStyle returns on a device.
const animatedHandle = () => ({ viewDescriptors: {}, initial: { value: { opacity: 0 } }, styleUpdaterContainer: {} });

function styleOf(testID: string): unknown[] {
  const style = screen.getByTestId(testID).props.style;
  return Array.isArray(style) ? style.flat(Infinity) : [style];
}

describe('Animated views keep their style array', () => {
  it('passes a plain Animated.View style through untouched', () => {
    const handle = animatedHandle();
    const plain = { flex: 1, backgroundColor: 'red' };
    render(<Animated.View testID="plain" style={[plain, handle as never]} />);
    const style = styleOf('plain');
    expect(style).toContain(handle);
    expect(style).toContain(plain);
  });

  it('keeps the animated handle and inline styles alongside className styles', () => {
    const handle = animatedHandle();
    const plain = { width: '100%' as const };
    render(<StyledAnimatedView testID="styled" className="p-4" style={[plain, handle as never]} />);
    const style = styleOf('styled');
    expect(style).toContain(handle);
    expect(style).toContain(plain);
  });
});
