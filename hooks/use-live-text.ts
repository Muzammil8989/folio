import { useCallback, useRef, useState } from 'react';

/**
 * Text for a controlled <TextInput> that never lags behind the keyboard.
 *
 * A controlled input hands every keystroke to the screen's state and gets the
 * text back as `value`. Sheets render through a portal and re-render heavy
 * forms, so that round trip can arrive after the next keystroke. The native
 * input is then told to show older text: the cursor jumps back and letters
 * come out in the wrong order (worst with predictive keyboards).
 *
 * This keeps the text in the input's own state, updated in the same event the
 * keystroke arrives in, and still reports every change to the parent. The
 * parent's `value` is only followed when it changes to something the user did
 * not just type: a form reset, or the parent rewriting the text.
 */
export function useLiveText(value: string, onChange: (next: string) => void) {
    const [text, setText] = useState(value);
    // Values sent to the parent whose echo has not come back yet, oldest first.
    const pending = useRef<string[]>([]);
    const lastValue = useRef(value);

    if (value !== lastValue.current) {
        lastValue.current = value;
        const echoed = pending.current.indexOf(value);
        if (echoed >= 0) {
            // The parent caught up with something typed: keep what is on screen.
            pending.current.splice(0, echoed + 1);
        } else {
            pending.current = [];
            if (value !== text) setText(value);
        }
    }

    const handleChange = useCallback(
        (next: string) => {
            pending.current.push(next);
            // A parent that ignores changes never echoes; don't grow forever.
            if (pending.current.length > 32) pending.current.shift();
            setText(next);
            onChange(next);
        },
        [onChange],
    );

    return [text, handleChange] as const;
}
