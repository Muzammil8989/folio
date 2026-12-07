import type { Transaction } from '@/features/transactions/hooks/use-transactions';
import { useUser } from '@/features/user/context/user-context';
import { deleteTransaction } from '@/lib/db/queries';
import { logger } from '@/lib/logger';
import { toast } from '@/lib/toast';
import { useModalActions } from '@/providers/modal-context';
import * as Haptics from 'expo-haptics';
import React, { useCallback, useState } from 'react';
import { EditTransactionModal } from './edit-transaction-modal';
import { TransactionActionSheet } from './transaction-action-sheet';
import { TransactionDeleteSheet } from './transaction-delete-sheet';

/**
 * What happens when a transaction is tapped, wherever it is listed:
 * details sheet → Edit or Delete (with confirmation). Render it once per
 * screen and pass the tapped row as `transaction`; `onDismiss` clears it.
 */
export function TransactionActions({
    transaction,
    onDismiss,
}: {
    transaction: Transaction | null;
    onDismiss: () => void;
}) {
    const { profile } = useUser();
    const { triggerRefresh } = useModalActions();
    const [editing, setEditing] = useState<Transaction | null>(null);
    const [deleting, setDeleting] = useState<Transaction | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const handleConfirmDelete = useCallback(async () => {
        if (!deleting) return;
        setIsDeleting(true);
        try {
            await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            // Also removes linked household / loan records in the same DB transaction.
            await deleteTransaction(deleting.id);
            setDeleting(null);
            // Every list listening for transaction refreshes reloads.
            triggerRefresh();
        } catch (e) {
            logger.error('Failed to delete transaction', e);
            toast.error('Failed to delete transaction');
        } finally {
            setIsDeleting(false);
        }
    }, [deleting, triggerRefresh]);

    return (
        <>
            <EditTransactionModal
                visible={!!editing}
                transaction={editing}
                onClose={() => setEditing(null)}
                onSuccess={() => triggerRefresh()}
            />

            {transaction && (
                <TransactionActionSheet
                    transaction={transaction}
                    profile={profile}
                    onEdit={() => { setEditing(transaction); onDismiss(); }}
                    onDelete={() => { setDeleting(transaction); onDismiss(); }}
                    onClose={onDismiss}
                />
            )}

            {deleting && (
                <TransactionDeleteSheet
                    transaction={deleting}
                    profile={profile}
                    isDeleting={isDeleting}
                    onCancel={() => setDeleting(null)}
                    onConfirm={handleConfirmDelete}
                />
            )}
        </>
    );
}
