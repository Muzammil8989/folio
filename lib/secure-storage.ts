/**
 * Key-value store for secrets and small settings: the OS keychain/keystore on
 * iOS and Android (expo-secure-store), localStorage on web.
 *
 * expo-secure-store has no web implementation, so calling it there throws and
 * the app can't load the profile or security settings. A browser has no
 * keychain; localStorage (same-origin only) is the closest equivalent, so on
 * web these values are only as private as the browser profile itself.
 *
 * Same API as expo-secure-store; services import it in its place.
 */
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const isWeb = Platform.OS === 'web';

function webStorage(): Storage | null {
    try {
        return typeof localStorage === 'undefined' ? null : localStorage;
    } catch {
        // Blocked storage (private mode, sandboxed frame).
        return null;
    }
}

type Options = SecureStore.SecureStoreOptions;

// Arguments are forwarded exactly as given (no trailing undefined), so native
// behaviour and call signatures stay identical to calling expo-secure-store.
export async function getItemAsync(key: string, ...options: [Options?]): Promise<string | null> {
    if (!isWeb) return SecureStore.getItemAsync(key, ...options);
    return webStorage()?.getItem(key) ?? null;
}

export async function setItemAsync(key: string, value: string, ...options: [Options?]): Promise<void> {
    if (!isWeb) return SecureStore.setItemAsync(key, value, ...options);
    webStorage()?.setItem(key, value);
}

export async function deleteItemAsync(key: string, ...options: [Options?]): Promise<void> {
    if (!isWeb) return SecureStore.deleteItemAsync(key, ...options);
    webStorage()?.removeItem(key);
}
