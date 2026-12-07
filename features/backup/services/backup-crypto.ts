/**
 * Password-protected backup files.
 *
 *   key        PBKDF2-HMAC-SHA256(password, 16-byte random salt), 32 bytes
 *   cipher     AES-256-GCM, fresh 12-byte random nonce per file
 *   integrity  the GCM tag covers the ciphertext AND the file header (format,
 *              version, KDF parameters), so a tampered or truncated file — or
 *              swapped parameters — fails to decrypt instead of restoring junk
 *
 * Pure JS (@noble, audited, no dependencies) because Hermes has no WebCrypto;
 * random bytes come from the OS via expo-crypto.
 */
import { gcm } from '@noble/ciphers/aes';
import { bytesToUtf8, utf8ToBytes } from '@noble/ciphers/utils';
import { pbkdf2Async } from '@noble/hashes/pbkdf2';
import { sha256 } from '@noble/hashes/sha2';
import { getRandomBytes } from 'expo-crypto';

export const ENCRYPTED_FORMAT = 'folio-encrypted-backup';
const ENVELOPE_VERSION = 1;

/**
 * PBKDF2 work factor. Pure JS on a phone is far slower than native code, so
 * this sits below OWASP's 600k (native) figure; it is stored in each file, so
 * it can be raised later without breaking old backups. The minimum password
 * length makes up for part of the difference.
 */
export const DEFAULT_ITERATIONS = 310_000;
/** Bounds accepted when reading a file (a crafted huge count would hang the app). */
const MIN_ITERATIONS = 100_000;
const MAX_ITERATIONS = 5_000_000;

export const MIN_PASSWORD_LENGTH = 10;

const SALT_BYTES = 16;
const NONCE_BYTES = 12;
const KEY_BYTES = 32;

export interface KdfParams {
    name: 'PBKDF2-SHA256';
    iterations: number;
    /** base64 */
    salt: string;
}

export interface EncryptedBackupFile {
    format: typeof ENCRYPTED_FORMAT;
    version: number;
    kdf: KdfParams;
    cipher: 'AES-256-GCM';
    /** base64 */
    nonce: string;
    /** base64 ciphertext + GCM tag */
    data: string;
}

/** A derived key plus the parameters needed to write them into a file header. */
export interface BackupCryptoKey {
    key: Uint8Array;
    kdf: KdfParams;
}

export class BackupDecryptError extends Error {
    constructor() {
        super('Wrong backup password, or the file is damaged.');
        this.name = 'BackupDecryptError';
    }
}

/** The file is encrypted with a key this phone doesn't have: ask the user for the password. */
export class BackupPasswordRequiredError extends Error {
    constructor() {
        super('This backup is protected with a password.');
        this.name = 'BackupPasswordRequiredError';
    }
}

// ── base64 (Hermes and Node both provide btoa/atob) ─────────────────────────

export function toBase64(bytes: Uint8Array): string {
    let binary = '';
    const CHUNK = 0x8000; // keep String.fromCharCode's argument list small
    for (let i = 0; i < bytes.length; i += CHUNK) {
        binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
    }
    return btoa(binary);
}

export function fromBase64(b64: string): Uint8Array {
    const binary = atob(b64);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
    return out;
}

// ── Keys ────────────────────────────────────────────────────────────────────

export async function deriveKey(password: string, kdf: KdfParams): Promise<Uint8Array> {
    // Async: yields to the event loop between blocks so the UI keeps drawing.
    return pbkdf2Async(sha256, utf8ToBytes(password), fromBase64(kdf.salt), {
        c: kdf.iterations,
        dkLen: KEY_BYTES,
        asyncTick: 20,
    });
}

/** A new key from a password, with a fresh random salt. */
export async function createBackupKey(password: string, iterations = DEFAULT_ITERATIONS): Promise<BackupCryptoKey> {
    if (password.length < MIN_PASSWORD_LENGTH) {
        throw new Error(`Use at least ${MIN_PASSWORD_LENGTH} characters.`);
    }
    const kdf: KdfParams = { name: 'PBKDF2-SHA256', iterations, salt: toBase64(getRandomBytes(SALT_BYTES)) };
    return { key: await deriveKey(password, kdf), kdf };
}

// ── Files ───────────────────────────────────────────────────────────────────

/** Header bytes bound into the GCM tag; field order is fixed. */
function headerAad(version: number, kdf: KdfParams): Uint8Array {
    return utf8ToBytes(JSON.stringify({
        format: ENCRYPTED_FORMAT,
        version,
        kdf: { name: kdf.name, iterations: kdf.iterations, salt: kdf.salt },
        cipher: 'AES-256-GCM',
    }));
}

export function encryptBackup(plaintextJson: string, { key, kdf }: BackupCryptoKey): EncryptedBackupFile {
    const nonce = getRandomBytes(NONCE_BYTES);
    const sealed = gcm(key, nonce, headerAad(ENVELOPE_VERSION, kdf)).encrypt(utf8ToBytes(plaintextJson));
    return {
        format: ENCRYPTED_FORMAT,
        version: ENVELOPE_VERSION,
        kdf,
        cipher: 'AES-256-GCM',
        nonce: toBase64(nonce),
        data: toBase64(sealed),
    };
}

export function isEncryptedBackup(value: unknown): value is EncryptedBackupFile {
    return !!value && typeof value === 'object' && (value as { format?: unknown }).format === ENCRYPTED_FORMAT;
}

/** Check a file's header before spending seconds on key derivation. */
export function assertValidEnvelope(file: EncryptedBackupFile): void {
    const ok =
        file.version === ENVELOPE_VERSION &&
        file.cipher === 'AES-256-GCM' &&
        file.kdf?.name === 'PBKDF2-SHA256' &&
        Number.isInteger(file.kdf.iterations) &&
        file.kdf.iterations >= MIN_ITERATIONS &&
        file.kdf.iterations <= MAX_ITERATIONS &&
        typeof file.kdf.salt === 'string' &&
        typeof file.nonce === 'string' &&
        typeof file.data === 'string';
    if (!ok) throw new Error('This encrypted backup was made by a different version of the app, or is damaged.');
    let salt: Uint8Array, nonce: Uint8Array;
    try {
        salt = fromBase64(file.kdf.salt);
        nonce = fromBase64(file.nonce);
    } catch {
        throw new BackupDecryptError();
    }
    if (salt.length !== SALT_BYTES || nonce.length !== NONCE_BYTES) throw new BackupDecryptError();
}

/** Decrypt with a key already derived for this file's salt and iterations. */
export function decryptWithKey(file: EncryptedBackupFile, key: Uint8Array): string {
    assertValidEnvelope(file);
    try {
        const opened = gcm(key, fromBase64(file.nonce), headerAad(file.version, file.kdf)).decrypt(fromBase64(file.data));
        return bytesToUtf8(opened);
    } catch {
        // Wrong key and tampered data are indistinguishable by design.
        throw new BackupDecryptError();
    }
}

/** Derive the key from the password and decrypt. Returns the key too, so it can be kept. */
export async function decryptBackup(file: EncryptedBackupFile, password: string): Promise<{ json: string; key: BackupCryptoKey }> {
    assertValidEnvelope(file);
    const key = await deriveKey(password, file.kdf);
    return { json: decryptWithKey(file, key), key: { key, kdf: file.kdf } };
}
