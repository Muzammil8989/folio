import { useLiveText } from '@/hooks/use-live-text';
import { act, renderHook } from '@testing-library/react-native';

function setup(initial = '') {
    const onChange = jest.fn();
    const hook = renderHook(({ value }: { value: string }) => useLiveText(value, onChange), {
        initialProps: { value: initial },
    });
    return { ...hook, onChange };
}

describe('useLiveText', () => {
    it('shows each keystroke immediately and reports it to the parent', () => {
        const { result, onChange } = setup();
        act(() => result.current[1]('a'));
        act(() => result.current[1]('ab'));
        expect(result.current[0]).toBe('ab');
        expect(onChange).toHaveBeenNthCalledWith(1, 'a');
        expect(onChange).toHaveBeenNthCalledWith(2, 'ab');
    });

    it('ignores a late echo of older text, so the input never jumps back', () => {
        const { result, rerender } = setup();
        act(() => {
            result.current[1]('a');
            result.current[1]('ab');
        });
        // The parent only now catches up to the first keystroke.
        rerender({ value: 'a' });
        expect(result.current[0]).toBe('ab');
        rerender({ value: 'ab' });
        expect(result.current[0]).toBe('ab');
    });

    it('follows the parent when it changes the text itself (form reset)', () => {
        const { result, rerender } = setup();
        act(() => result.current[1]('hello'));
        rerender({ value: 'hello' });
        rerender({ value: '' });
        expect(result.current[0]).toBe('');
    });

    it('follows the parent when it rewrites what was typed', () => {
        const { result, rerender } = setup();
        act(() => result.current[1]('1,5'));
        rerender({ value: '1.5' });
        expect(result.current[0]).toBe('1.5');
    });

    it('starts from the parent value', () => {
        const { result } = setup('note');
        expect(result.current[0]).toBe('note');
    });
});
