import * as SecureStore from '@/lib/secure-storage';
import { logger } from '@/lib/logger';

/** '1' when household expenses count against budgets. Off by default. */
const INCLUDE_HOUSEHOLD_KEY = 'folio_budget_include_household';

// Read on every budget load and budget alert; cached after the first read.
let cached: boolean | null = null;

export const BudgetSettings = {
    async getIncludeHousehold(): Promise<boolean> {
        if (cached !== null) return cached;
        try {
            cached = (await SecureStore.getItemAsync(INCLUDE_HOUSEHOLD_KEY)) === '1';
        } catch (e) {
            logger.error('Could not read budget household setting', e);
            return false;
        }
        return cached;
    },

    async setIncludeHousehold(enabled: boolean): Promise<void> {
        await SecureStore.setItemAsync(INCLUDE_HOUSEHOLD_KEY, enabled ? '1' : '0');
        cached = enabled;
    },

    /** Factory reset: back to the default (off). */
    async reset(): Promise<void> {
        cached = null;
        await SecureStore.deleteItemAsync(INCLUDE_HOUSEHOLD_KEY).catch(() => {});
    },
};
