import {
    BackupDecryptError,
    createBackupKey,
    decryptBackup,
    decryptWithKey,
    DEFAULT_ITERATIONS,
    encryptBackup,
    fromBase64,
    isEncryptedBackup,
    MIN_PASSWORD_LENGTH,
    toBase64,
} from '@/features/backup/services/backup-crypto';

// The lowest work factor files may use; keeps the suite fast.
const FAST = 100_000;
const PASSWORD = 'correct horse battery';
const PLAIN = JSON.stringify({ version: 3, data: { transactions: [{ notes: 'Rent for March', amount: 1200 }] } });

describe('backup encryption', () => {
    it('round-trips, and the file contains no readable data', async () => {
        const key = await createBackupKey(PASSWORD, FAST);
        const file = encryptBackup(PLAIN, key);

        expect(isEncryptedBackup(file)).toBe(true);
        expect(JSON.stringify(file)).not.toContain('Rent for March');
        expect((await decryptBackup(file, PASSWORD)).json).toBe(PLAIN);
    });

    it('uses a fresh salt per key and a fresh nonce per file', async () => {
        const a = await createBackupKey(PASSWORD, FAST);
        const b = await createBackupKey(PASSWORD, FAST);
        expect(a.kdf.salt).not.toBe(b.kdf.salt);
        expect(encryptBackup(PLAIN, a).nonce).not.toBe(encryptBackup(PLAIN, a).nonce);
    });

    it('rejects a wrong password', async () => {
        const file = encryptBackup(PLAIN, await createBackupKey(PASSWORD, FAST));
        await expect(decryptBackup(file, 'wrong password!')).rejects.toBeInstanceOf(BackupDecryptError);
    });

    it('detects a modified ciphertext', async () => {
        const file = encryptBackup(PLAIN, await createBackupKey(PASSWORD, FAST));
        const bytes = fromBase64(file.data);
        bytes[5] ^= 0x01;
        await expect(decryptBackup({ ...file, data: toBase64(bytes) }, PASSWORD)).rejects.toBeInstanceOf(BackupDecryptError);
    });

    it('detects a modified header (the KDF parameters are authenticated)', async () => {
        const key = await createBackupKey(PASSWORD, FAST);
        const file = encryptBackup(PLAIN, key);
        // Same key, but the header claims different parameters.
        expect(() => decryptWithKey({ ...file, kdf: { ...file.kdf, iterations: FAST + 1 } }, key.key)).toThrow(BackupDecryptError);
    });

    it('refuses absurd work factors before deriving anything', async () => {
        const file = encryptBackup(PLAIN, await createBackupKey(PASSWORD, FAST));
        await expect(decryptBackup({ ...file, kdf: { ...file.kdf, iterations: 1e9 } }, PASSWORD)).rejects.toThrow(/different version|damaged/);
        await expect(decryptBackup({ ...file, kdf: { ...file.kdf, iterations: 10 } }, PASSWORD)).rejects.toThrow(/different version|damaged/);
    });

    it('requires a minimum password length', async () => {
        await expect(createBackupKey('short', FAST)).rejects.toThrow(String(MIN_PASSWORD_LENGTH));
    });

    it('defaults to the documented work factor', async () => {
        expect((await createBackupKey(PASSWORD)).kdf).toMatchObject({ name: 'PBKDF2-SHA256', iterations: DEFAULT_ITERATIONS });
    });

    it('base64 handles large buffers', () => {
        const big = new Uint8Array(200_000).map((_, i) => i % 256);
        expect(fromBase64(toBase64(big))).toEqual(big);
    });
});
