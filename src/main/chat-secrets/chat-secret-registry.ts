import type { ChatSecretService } from './chat-secret-service'

let installed: ChatSecretService | null = null

export function setChatSecretService(service: ChatSecretService | null): void {
  installed = service
}

export function getChatSecretService(): ChatSecretService | null {
  return installed
}
