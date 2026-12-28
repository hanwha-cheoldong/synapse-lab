import {
  SYNAPSE_LAB_DEV_DO_RULES,
  SYNAPSE_LAB_DEV_DONT_RULES
} from '../../shared/bots/electron-dev-soul-rules'
import { DESIGN_BOUNDARY, DESIGN_HARNESS_RULE } from '../../shared/bots/design-harness-rules'
import {
  DESIGN_REFERENCE_RULE,
  GENERATE_ICONS_RULE,
  WEB_DESIGN_CRAFT_RULE
} from '../../shared/bots/design-reference-rule'
import { KOREA_SI_CLIENT_RULE } from '../../shared/bots/korea-si-rules'
import { botTemplate, resolveBotTemplateId } from '../../shared/bots/create/bot-templates'
import { proposalSoul, type ProposalSoulExtras } from '../../shared/bots/create/bot-proposal'
import type { BotCreateParams } from '../../shared/rpc-contract/bots-params'
import { ANDROID_DEV_DO_RULES, ANDROID_DEV_DONT_RULES } from './bot-template-android-files'
import { IOS_DEV_DO_RULES, IOS_DEV_DONT_RULES } from './bot-template-ios-files'
import { MOBILE_WEB_DEV_DO_RULES, MOBILE_WEB_DEV_DONT_RULES } from './bot-template-mobile-web-files'
import { SERVER_DEV_DO_RULES, SERVER_DEV_DONT_RULES } from './bot-template-server-files'
import {
  PRODUCT_PLANNING_DO_RULES,
  PRODUCT_PLANNING_DONT_RULES
} from './bot-template-product-planning-files'

const TEMPLATE_SOUL_EXTRAS: Partial<Record<string, ProposalSoulExtras>> = {
  'synapse-lab-dev': { how: SYNAPSE_LAB_DEV_DO_RULES, never: SYNAPSE_LAB_DEV_DONT_RULES },
  'android-dev': { how: ANDROID_DEV_DO_RULES, never: ANDROID_DEV_DONT_RULES },
  'ios-dev': { how: IOS_DEV_DO_RULES, never: IOS_DEV_DONT_RULES },
  'mobile-web-dev': { how: MOBILE_WEB_DEV_DO_RULES, never: MOBILE_WEB_DEV_DONT_RULES },
  'ui-ux-design': {
    how: [KOREA_SI_CLIENT_RULE, DESIGN_REFERENCE_RULE, WEB_DESIGN_CRAFT_RULE, GENERATE_ICONS_RULE],
    never: [DESIGN_BOUNDARY]
  },
  'server-dev': { how: SERVER_DEV_DO_RULES, never: SERVER_DEV_DONT_RULES },
  'product-planning': { how: PRODUCT_PLANNING_DO_RULES, never: PRODUCT_PLANNING_DONT_RULES }
}

export function templateProposalSoul(
  name: string,
  seed: BotCreateParams['seed'],
  templateId?: string
): string | undefined {
  if (!seed) {
    return undefined
  }
  const resolvedTemplateId = resolveBotTemplateId(templateId)
  const extras = resolvedTemplateId ? TEMPLATE_SOUL_EXTRAS[resolvedTemplateId] : undefined
  if (botTemplate(resolvedTemplateId)?.skills.includes('design-harness')) {
    return proposalSoul(name, seed, {
      ...extras,
      how: [...(extras?.how ?? []), DESIGN_HARNESS_RULE]
    })
  }
  return proposalSoul(name, seed, extras)
}
