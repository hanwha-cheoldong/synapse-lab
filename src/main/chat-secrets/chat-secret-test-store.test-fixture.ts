import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import type { SecretSealing, SecretStore } from '../../shared/secure-storage/secret-store'

/** Real AES sealing under a throwaway key, standing in for the OS keychain. */
export function createTestSecretStore(
  sealing: SecretSealing = { kind: 'os-keychain' }
): SecretStore {
  const key = randomBytes(32)
  return {
    isEncryptionAvailable: () => true,
    describeSealing: () => sealing,
    describeProtectionGap: () => null,
    encryptString: (plain) => {
      const iv = randomBytes(12)
      const cipher = createCipheriv('aes-256-gcm', key, iv)
      const body = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
      return Buffer.concat([iv, cipher.getAuthTag(), body])
    },
    decryptString: (sealed) => {
      const decipher = createDecipheriv('aes-256-gcm', key, sealed.subarray(0, 12))
      decipher.setAuthTag(sealed.subarray(12, 28))
      return Buffer.concat([decipher.update(sealed.subarray(28)), decipher.final()]).toString(
        'utf8'
      )
    }
  }
}
