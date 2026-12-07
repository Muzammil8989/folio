jest.unmock('@/lib/db/db-client');
import SettingsScreen from '@/app/settings';
import { SecurityService } from '@/features/auth/services/security-service';
import { renderWithProviders } from '@/tests/helpers/render-with-providers';
import { installInMemorySecureStore } from '@/tests/helpers/secure-store';
import { createTestDb, TestDb } from '@/tests/helpers/test-db';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import React from 'react';
import { Alert } from 'react-native';

jest.mock('expo-router', () => ({
  router: { replace: jest.fn(), push: jest.fn(), back: jest.fn() },
  useLocalSearchParams: jest.fn(() => ({})),
  // Settings loads the security state on focus; run it as a plain effect here.
  // (require: jest.mock factories can't use imports from the module scope.)
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  useFocusEffect: (effect: () => void | (() => void)) => require('react').useEffect(effect, [effect]),
}));

let db: TestDb;

beforeEach(async () => {
  db = await createTestDb();
  (useSQLiteContext as jest.Mock).mockReturnValue(db.expo);
  jest.clearAllMocks();
  // A phone with no biometrics enrolled: the case that used to skip authentication.
  (LocalAuthentication.hasHardwareAsync as jest.Mock).mockResolvedValue(false);
  (LocalAuthentication.isEnrolledAsync as jest.Mock).mockResolvedValue(false);
});
afterEach(() => {
  db.close();
  jest.restoreAllMocks();
});

describe('Settings → Factory reset', () => {
  it('with an app PIN, goes through the PIN check instead of a bare confirm dialog', async () => {
    const store = installInMemorySecureStore();
    await SecurityService.setPin('1234');
    const alert = jest.spyOn(Alert, 'alert');

    await renderWithProviders(<SettingsScreen />, { secureStore: Object.fromEntries(store) });
    // Wait for the screen to learn a PIN is set.
    await waitFor(() => expect(screen.getByText('Factory reset')).toBeTruthy());
    await waitFor(async () => {
      fireEvent.press(screen.getByText('Factory reset'));
      expect(router.push).toHaveBeenCalledWith({ pathname: '/security-setup', params: { mode: 'reset' } });
    });
    expect(alert).not.toHaveBeenCalled();
  });
});
