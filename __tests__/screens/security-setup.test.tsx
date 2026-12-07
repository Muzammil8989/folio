jest.unmock('@/lib/db/db-client');
import SecuritySetupScreen from '@/app/security-setup';
import { pinMatches, SecurityService } from '@/features/auth/services/security-service';
import { renderWithProviders } from '@/tests/helpers/render-with-providers';
import { installInMemorySecureStore } from '@/tests/helpers/secure-store';
import { createTestDb, TestDb } from '@/tests/helpers/test-db';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React from 'react';

jest.mock('expo-router', () => ({
  router: { replace: jest.fn(), push: jest.fn(), back: jest.fn() },
  useLocalSearchParams: jest.fn(() => ({})),
}));

let db: TestDb;
let store: Map<string, string>;

beforeEach(async () => {
  db = await createTestDb();
  (useSQLiteContext as jest.Mock).mockReturnValue(db.expo);
  (LocalAuthentication.authenticateAsync as jest.Mock).mockResolvedValue({ success: false });
  store = installInMemorySecureStore();
});
afterEach(() => db.close());

const openWith = (params: Record<string, string>) =>
  (useLocalSearchParams as jest.Mock).mockReturnValue(params);

/** Type four digits on the keypad and wait for the step to be processed. */
async function typePin(pin: string) {
  for (const d of pin) fireEvent.press(screen.getByLabelText(d));
  // The screen waits 150ms, then hashes (10k rounds); keys are ignored meanwhile.
  await act(() => new Promise(resolve => setTimeout(resolve, 800)));
}

/** Render with the current secure-store contents (the helper installs a fresh store). */
async function render() {
  const result = await renderWithProviders(<SecuritySetupScreen />, { secureStore: Object.fromEntries(store) });
  store = result.secureStore;
  return result;
}

const storedPinIs = (pin: string) => pinMatches(pin, store.get('user_security_pin') ?? null).ok;

describe('Security setup — replacing a PIN', () => {
  it('asks for the current PIN before a new one can be set (mode=set, e.g. from a deep link)', async () => {
    await SecurityService.setPin('1234');
    openWith({ mode: 'set' });
    await render();

    expect(await screen.findByText('Change PIN')).toBeTruthy();
    expect(screen.getByText('Enter your current PIN first')).toBeTruthy();

    // A wrong PIN does not reach the "create" step.
    await typePin('0000');
    await waitFor(() => expect(screen.getByText('Change PIN')).toBeTruthy());
    expect(screen.queryByText('Secure Your Account')).toBeNull();
    expect(storedPinIs('1234')).toBe(true);

    // The right one does.
    await typePin('1234');
    expect(await screen.findByText('Secure Your Account')).toBeTruthy();
  });

  it('treats an unknown or missing mode as "set", still behind the current PIN', async () => {
    await SecurityService.setPin('1234');
    openWith({ mode: 'anything' });
    await render();
    expect(await screen.findByText('Change PIN')).toBeTruthy();
  });

  it('goes straight to creating a PIN when none exists yet', async () => {
    openWith({ mode: 'set' });
    await render();
    expect(await screen.findByText('Secure Your Account')).toBeTruthy();
  });
});
