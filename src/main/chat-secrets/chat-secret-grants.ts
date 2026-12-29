/** Which stored values the person allowed. Kept apart from the vault so their lifetime can change
 *  alone: today a restart forgets every allow, and nothing on disk can forge one. */
export type ChatSecretGrants = {
  has: (entryId: string) => boolean
  add: (entryId: string) => void
  /** Keeps only allows whose value still exists. */
  retain: (entryIds: ReadonlySet<string>) => void
}

export function createMemoryChatSecretGrants(): ChatSecretGrants {
  const allowed = new Set<string>()
  return {
    has: (entryId) => allowed.has(entryId),
    add: (entryId) => void allowed.add(entryId),
    retain: (entryIds) => {
      for (const entryId of allowed) {
        if (!entryIds.has(entryId)) {
          allowed.delete(entryId)
        }
      }
    }
  }
}
