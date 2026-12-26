import {
    createCipheriv,
    createDecipheriv,
    hkdfSync,
    randomBytes,
} from 'node:crypto'

/** Encrypts and authenticates small JSON values for use in cookies. */
export class Sealer {
    readonly #key: Buffer

    constructor(secret: string) {
        this.#key = Buffer.from(
            hkdfSync('sha256', secret, '', 'faf-website cookies', 32)
        )
    }

    /** `purpose` is bound to the result, so cookies cannot be swapped. */
    seal(purpose: string, value: unknown, maxAgeSeconds: number): string {
        const iv = randomBytes(12)
        const cipher = createCipheriv('aes-256-gcm', this.#key, iv)
        cipher.setAAD(Buffer.from(purpose))
        const expires = Date.now() + maxAgeSeconds * 1000
        const body = Buffer.concat([
            cipher.update(JSON.stringify([expires, value]), 'utf8'),
            cipher.final(),
        ])
        return Buffer.concat([iv, cipher.getAuthTag(), body]).toString(
            'base64url'
        )
    }

    open<T>(purpose: string, sealed: string | undefined): T | undefined {
        if (!sealed) return undefined
        try {
            const raw = Buffer.from(sealed, 'base64url')
            const decipher = createDecipheriv(
                'aes-256-gcm',
                this.#key,
                raw.subarray(0, 12),
                { authTagLength: 16 }
            )
            decipher.setAAD(Buffer.from(purpose))
            decipher.setAuthTag(raw.subarray(12, 28))
            const text =
                decipher.update(raw.subarray(28), undefined, 'utf8') +
                decipher.final('utf8')
            const [expires, value] = JSON.parse(text) as [number, T]
            return expires > Date.now() ? value : undefined
        } catch {
            // Tampered, truncated, or sealed with a previous secret.
            return undefined
        }
    }
}
