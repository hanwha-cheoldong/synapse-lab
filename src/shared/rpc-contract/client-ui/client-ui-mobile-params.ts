import * as z from 'zod'
import { MobileBotSetupSchema } from '../../bots/mobile-bot-setup'

export const mobileClientUiParams = () => ({
  mobileBotSetup: MobileBotSetupSchema.optional(),
  mobileEmulatorTabIntroDismissed: z.boolean().optional(),
  mobileEmulatorAgentSetupDismissed: z.boolean().optional()
})
