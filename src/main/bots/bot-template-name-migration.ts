import { resolveBotTemplateId } from '../../shared/bots/create/bot-templates'
import type { BotController } from './core/bot-controller'

const LEGACY_SYNAPSE_LAB_DEV_BOT_NAMES = new Map([
  ['Synapse Lab development', 'Electron development'],
  ['Synapse Lab 개발', '일렉트론 개발']
])

/** Renames the built-in development bot once without touching user-renamed bots. */
export async function migrateLegacyTemplateBotNames(
  bots: Pick<BotController, 'list' | 'update'>
): Promise<void> {
  await Promise.all(
    bots
      .list()
      .filter(
        (bot) =>
          resolveBotTemplateId(bot.templateId) === 'synapse-lab-dev' &&
          LEGACY_SYNAPSE_LAB_DEV_BOT_NAMES.has(bot.name)
      )
      .map(async (bot) => {
        const name = LEGACY_SYNAPSE_LAB_DEV_BOT_NAMES.get(bot.name)
        if (name) {
          await bots.update(bot.id, { name })
        }
      })
  )
}

/** bots.list's listing, read after the one-time development bot rename. */
export async function listingAfterTemplateNameMigration(
  bots: Pick<BotController, 'list' | 'update' | 'listing'>
): Promise<ReturnType<BotController['listing']>> {
  await migrateLegacyTemplateBotNames(bots)
  return bots.listing()
}
