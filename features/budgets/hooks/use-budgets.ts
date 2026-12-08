import { isDbReady } from '@/lib/db/db-client';
import { loadBudgetsWithSpend, type BudgetWithSpend } from '../services/budget-spend';
import { BudgetSettings } from '../services/budget-settings';
import { useModalActions, useRefreshSignal, type RefreshDomain } from '@/providers/modal-context';
import { logger } from '@/lib/logger';
import { useCallback, useEffect, useRef, useState } from 'react';
import { InteractionManager } from 'react-native';

export type { BudgetWithSpend };

// Spend comes from transactions (and household expenses when that setting is
// on); names/icons from categories.
const REFRESH_DOMAINS: readonly RefreshDomain[] = ['budgets', 'transactions', 'categories', 'household'];

export function useBudgets() {
    const [budgets, setBudgets] = useState<BudgetWithSpend[]>([]);
    const [loading, setLoading] = useState(true);
    const mountedRef = useRef(true);
    const refreshSignal = useRefreshSignal(REFRESH_DOMAINS);

    useEffect(() => {
        mountedRef.current = true;
        return () => { mountedRef.current = false; };
    }, []);

    const refresh = useCallback(async () => {
        if (!isDbReady()) return;
        setLoading(true);
        try {
            const withSpend = await loadBudgetsWithSpend();
            if (mountedRef.current) setBudgets(withSpend);
        } catch (e) {
            logger.error('Failed to fetch budgets', e);
        } finally {
            if (mountedRef.current) setLoading(false);
        }
    }, []);

    // Defer until interactions/animations finish so the skeleton stays stable
    // through the tab transition instead of flipping to content mid-slide.
    useEffect(() => {
        const task = InteractionManager.runAfterInteractions(() => refresh());
        return () => task.cancel();
    }, [refresh, refreshSignal]);

    return { budgets, loading, refresh };
}

/** Whether household expenses count against budgets, and a switch for it. */
export function useIncludeHousehold() {
    const [enabled, setEnabled] = useState(false);
    const { triggerRefresh } = useModalActions();

    useEffect(() => {
        let active = true;
        BudgetSettings.getIncludeHousehold().then(v => { if (active) setEnabled(v); });
        return () => { active = false; };
    }, []);

    const toggle = useCallback(async () => {
        const next = !enabled;
        setEnabled(next);
        try {
            await BudgetSettings.setIncludeHousehold(next);
            triggerRefresh(['budgets']);
        } catch (e) {
            logger.error('Failed to save budget household setting', e);
            setEnabled(!next);
        }
    }, [enabled, triggerRefresh]);

    return { enabled, toggle };
}
