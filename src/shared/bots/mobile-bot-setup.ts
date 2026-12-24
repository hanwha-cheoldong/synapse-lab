// The onboarding checklist's mobile dev bots: what the owner picked, which existing bots they named for a
// kind, and whether a host's bot list satisfies that pick.
import * as z from 'zod'
import {
  LOCAL_EXECUTION_HOST_ID,
  parseRoutableExecutionHostId,
  type ExecutionHostId
} from '../execution-host/execution-host'
import { lazyZodSchema } from '../schema/lazy-zod-schema'

/** Built-in template ids; a bot of a kind is one whose `templateId` is that id. */
export const MOBILE_BOT_KINDS = ['android-dev', 'ios-dev', 'mobile-web-dev'] as const
export type MobileBotKind = (typeof MOBILE_BOT_KINDS)[number]

/** Kinds only the Getting started step offers, saved apart from `selection` so older versions still read it. */
export const EXTRA_SETUP_BOT_KINDS = ['ui-ux-design', 'server-dev'] as const
/** Every kind the Getting started step offers, in row order. */
export const SETUP_BOT_KINDS = ['ui-ux-design', ...MOBILE_BOT_KINDS, 'server-dev'] as const
export type SetupBotKind = (typeof SETUP_BOT_KINDS)[number]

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

/** Existing bots the owner named, by kind. Only ever set by an explicit pick. */
const DesignatedBotsSchema = lazyZodSchema(() =>
  z.object({
    'android-dev': BotId.optional(),
    'ios-dev': BotId.optional(),
    'mobile-web-dev': BotId.optional(),
    'ui-ux-design': BotId.optional(),
    'server-dev': BotId.optional()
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
    extraSelection: z
      .object({
        hostId: HostId,
        kinds: z.array(z.enum(EXTRA_SETUP_BOT_KINDS)).min(1).max(EXTRA_SETUP_BOT_KINDS.length)
      })
      .optional(),
    /** By host id: a bot id names a bot only on its own host. */
    designated: z.record(z.string().max(MAX_ID_LENGTH), DesignatedBotsSchema)
  })
)
export type MobileBotSetup = z.infer<typeof MobileBotSetupSchema>

export function parseMobileBotSetup(value: unknown): MobileBotSetup | undefined {
  const parsed = MobileBotSetupSchema.safeParse(value)
  return parsed.success ? parsed.data : undefined
}

export type ListedMobileBot = { readonly id: string; readonly templateId?: string }

/** True for a bot this session must not count: one a failed create could not remove. */
export type IsUnusableBot = (hostId: ExecutionHostId, botId: string) => boolean

const everyBotUsable: IsUnusableBot = () => false

export type MobileBotMatch<B> = { source: 'template' | 'designated'; bot: B }

const isMobileKind = (kind: SetupBotKind): boolean =>
  MOBILE_BOT_KINDS.some((entry) => entry === kind)

/** Whether a bot's own template (`own`) keeps it from being named for another `kind`. A design or
 *  server bot stays nameable for a mobile kind, as before those kinds existed, unless its own is picked. */
export function isTakenByTemplate(
  own: SetupBotKind,
  kind: SetupBotKind,
  picked: readonly SetupBotKind[]
): boolean {
  return own !== kind && (isMobileKind(own) || !isMobileKind(kind) || picked.includes(own))
}

/** The kind a bot's own template makes it cover; null for any other bot. */
export function mobileBotTemplateKind(bot: ListedMobileBot): SetupBotKind | null {
  return SETUP_BOT_KINDS.find((kind) => kind === bot.templateId) ?? null
}

/** The bot that covers `kind`: one made from its template, else the one the owner named. A named bot
 *  whose template takes it elsewhere counts for nothing; `singleKindDesignations` knows what is picked. */
export function findMobileBot<B extends ListedMobileBot>(
  kind: SetupBotKind,
  bots: readonly B[],
  designatedId: string | undefined
): MobileBotMatch<B> | null {
  const made = bots.find((bot) => bot.templateId === kind)
  if (made) {
    return { source: 'template', bot: made }
  }
  const named = designatedId ? bots.find((bot) => bot.id === designatedId) : undefined
  const own = named ? mobileBotTemplateKind(named) : null
  return named && !(own && isTakenByTemplate(own, kind, []))
    ? { source: 'designated', bot: named }
    : null
}

/** One bot covers one kind: of the names for `kinds`, a bot keeps only the first in kind order, and none
 *  if its template covers another picked kind. A kind its template already covers needs no name. */
export function singleKindDesignations(
  kinds: readonly SetupBotKind[],
  bots: readonly ListedMobileBot[],
  designations: MobileBotDesignations | undefined
): MobileBotDesignations {
  const claimed = new Set(
    bots.filter((bot) => kinds.some((kind) => kind === bot.templateId)).map((bot) => bot.id)
  )
  const kept: MobileBotDesignations = {}
  for (const kind of SETUP_BOT_KINDS) {
    const id = designations?.[kind]
    if (!id || !kinds.includes(kind) || bots.some((bot) => bot.templateId === kind)) {
      continue
    }
    if (!claimed.has(id)) {
      claimed.add(id)
      kept[kind] = id
    }
  }
  return kept
}

/** The confirmed pick, both halves together, in row order. */
export function savedBotSelection(
  setup: MobileBotSetup | null | undefined
): { hostId: ExecutionHostId; kinds: SetupBotKind[] } | null {
  const hostId = setup?.selection?.hostId ?? setup?.extraSelection?.hostId
  if (!hostId) {
    return null
  }
  const picked: readonly SetupBotKind[] = [setup?.selection, setup?.extraSelection].flatMap(
    (part) => (part?.hostId === hostId ? part.kinds : [])
  )
  return { hostId, kinds: SETUP_BOT_KINDS.filter((kind) => picked.includes(kind)) }
}

/** With a saved pick, every picked kind is covered on its host. With none, this computer has at least
 *  one bot made from a mobile template. */
export function isMobileBotSetupDone(
  setup: MobileBotSetup | null | undefined,
  hostBots: (hostId: ExecutionHostId) => readonly ListedMobileBot[],
  isUnusable: IsUnusableBot = everyBotUsable
): boolean {
  const selection = savedBotSelection(setup)
  const hostId = selection?.hostId ?? LOCAL_EXECUTION_HOST_ID
  const bots = hostBots(hostId).filter((bot) => !isUnusable(hostId, bot.id))
  if (!selection) {
    return MOBILE_BOT_KINDS.some((kind) => findMobileBot(kind, bots, undefined) !== null)
  }
  const named = singleKindDesignations(selection.kinds, bots, setup?.designated[hostId])
  return selection.kinds.every((kind) => findMobileBot(kind, bots, named[kind]) !== null)
}

/** The setup after Getting started confirms `kinds` on a host. `designations` replaces that host's; one
 *  for a kind left unpicked is dropped. Other hosts keep theirs. */
export function withSetupBotSelection(
  previous: MobileBotSetup | null | undefined,
  hostId: ExecutionHostId,
  kinds: readonly SetupBotKind[],
  designations: MobileBotDesignations
): MobileBotSetup {
  const named = singleKindDesignations(kinds, [], designations)
  const { [hostId]: _replaced, ...others } = previous?.designated ?? {}
  const mobile = MOBILE_BOT_KINDS.filter((kind) => kinds.includes(kind))
  const extra = EXTRA_SETUP_BOT_KINDS.filter((kind) => kinds.includes(kind))
  return {
    selection: mobile.length > 0 ? { hostId, kinds: mobile } : null,
    ...(extra.length > 0 ? { extraSelection: { hostId, kinds: extra } } : {}),
    designated: Object.keys(named).length > 0 ? { ...others, [hostId]: named } : others
  }
}

/** First run confirms mobile kinds only: the design and server picks and names on that host stay. */
export function withMobileBotSelection(
  previous: MobileBotSetup | null | undefined,
  hostId: ExecutionHostId,
  kinds: readonly MobileBotKind[],
  designations: MobileBotDesignations
): MobileBotSetup {
  const extra = previous?.extraSelection
  const extraNames: MobileBotDesignations = {}
  for (const kind of EXTRA_SETUP_BOT_KINDS) {
    const id = previous?.designated[hostId]?.[kind]
    if (id) {
      extraNames[kind] = id
    }
  }
  return withSetupBotSelection(
    previous,
    hostId,
    [...kinds, ...(extra?.hostId === hostId ? extra.kinds : [])],
    { ...extraNames, ...designations }
  )
}

/** The setup without one named bot; the pick stays, so its kind reads as not covered. */
export function withoutMobileBotDesignation(
  setup: MobileBotSetup,
  hostId: ExecutionHostId,
  kind: SetupBotKind
): MobileBotSetup {
  const { [kind]: _released, ...named } = setup.designated[hostId] ?? {}
  const { [hostId]: _replaced, ...others } = setup.designated
  return {
    ...setup,
    designated: Object.keys(named).length > 0 ? { ...others, [hostId]: named } : others
  }
}
