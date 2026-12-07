import { TextInput } from 'react-native';

type TextInputState = {
    currentlyFocusedInput?: () => unknown;
    currentlyFocusedField?: () => unknown;
};

/**
 * The text input that has focus, or null. React Native has
 * `TextInput.State.currentlyFocusedInput()`; React Native Web only has
 * `currentlyFocusedField()`, and calling the missing one crashed the app on
 * web whenever a sheet closed.
 */
export function focusedTextInput<T = unknown>(): T | null {
    const state = TextInput.State as unknown as TextInputState;
    const node = state.currentlyFocusedInput?.() ?? state.currentlyFocusedField?.() ?? null;
    return (node ?? null) as T | null;
}
