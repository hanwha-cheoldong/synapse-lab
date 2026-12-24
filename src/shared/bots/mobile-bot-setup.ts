// The saved mobile dev bot pick: first run writes it, and profiles keep what the removed checklist step saved.
import * as z from 'zod'
import {
  parseRoutableExecutionHostId,
  type ExecutionHostId
} from '../execution-host/execution-host'
import { lazyZodSchema } from '../schema/lazy-zod-schema'

/** Built-in template ids; a bot of a kind is one whose `templateId` is that id. */
export const MOBILE_BOT_KINDS = ['android-dev', 'ios-dev', 'mobile-web-dev'] as const
export type MobileBotKind = (typeof MOBILE_BOT_KINDS)[number]

const MAX_ID_LENGTH = 256

const HostId = lazyZodSchema(() =>
  z.custom<ExecutionHostId>(
    (value) =>
      typeof value === 'string' &&
      value.length <= MAX_ID_LENGTH &&
      parseRoutableExecutionHostId(value) !== null
  )
)

const BotId = lazyZodSchema(() => z.string().min(1).max(MAX_ID_LENGTH))

/** The bot covering each kind, by kind. */
const DesignatedBotsSchema = lazyZodSchema(() =>
  z.object({
    'android-dev': BotId.optional(),
    'ios-dev': BotId.optional(),
    'mobile-web-dev': BotId.optional()
  })
)
export type MobileBotDesignations = z.infer<typeof DesignatedBotsSchema>

export const MobileBotSetupSchema = lazyZodSchema(() =>
  z.object({
    /** The kinds last confirmed, and the computer they were confirmed for. */
    selection: z
      .object({
        hostId: HostId,
        kinds: z.array(z.enum(MOBILE_BOT_KINDS)).min(1).max(MOBILE_BOT_KINDS.length)
      })
      .nullable(),
    /** By host id: a bot id names a bot only on its own host. */
    designated: z.record(z.string().max(MAX_ID_LENGTH), DesignatedBotsSchema)
  })
)
export type MobileBotSetup = z.infer<typeof MobileBotSetupSchema>

export function parseMobileBotSetup(value: unknown): MobileBotSetup | undefined {
  const parsed = MobileBotSetupSchema.safeParse(value)
  return parsed.success ? parsed.data : undefined
}

/** One bot covers one kind: a bot keeps only the first of its names in kind order. */
function singleKindDesignations(
  kinds: readonly MobileBotKind[],
  designations: MobileBotDesignations
): MobileBotDesignations {
  const claimed = new Set<string>()
  const kept: MobileBotDesignations = {}
  for (const kind of MOBILE_BOT_KINDS) {
    const id = designations[kind]
    if (id && kinds.includes(kind) && !claimed.has(id)) {
      claimed.add(id)
      kept[kind] = id
    }
  }
  return kept
}

/** The setup after the owner confirms `kinds` on a host. `designations` replaces that host's; one for a
 *  kind left unpicked is dropped. Other hosts keep theirs. */
export function withMobileBotSelection(
  previous: MobileBotSetup | null | undefined,
  hostId: ExecutionHostId,
  kinds: readonly MobileBotKind[],
  designations: MobileBotDesignations
): MobileBotSetup {
  const named = singleKindDesignations(kinds, designations)
  const { [hostId]: _replaced, ...others } = previous?.designated ?? {}
  return {
    selection: kinds.length > 0 ? { hostId, kinds: [...kinds] } : null,
    designated: Object.keys(named).length > 0 ? { ...others, [hostId]: named } : others
  }
}
