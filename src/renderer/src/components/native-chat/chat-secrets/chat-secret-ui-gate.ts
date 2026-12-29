/** Off for people until the real-app check of stored keys is done; a developer flag turns it on. */
export function chatSecretUiEnabled(): boolean {
  return globalThis.localStorage?.getItem('synapseLab.chatSecretsPreview') === '1'
}
