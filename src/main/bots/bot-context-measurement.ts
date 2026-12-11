// Measures a bot's fixed context breakdown by category (system/tools, SOUL, MEMORY, template
// rules, skills, MCP servers, and per-turn blocks) for Settings and before/after comparison.
import type { Bot } from '../../shared/bot-types'
import {
  estimateContextTokens,
  type BotContextBreakdown,
  type BotContextBreakdownCategory
} from '../../shared/bots/bot-context-breakdown'
import type {
  BotGlobalSkillsView,
  BotOwnSkillsView,
  BotSkillProjectView
} from '../../shared/bots/bot-skill-projects'
import {
  DEV_BOT_TOKEN_QUOTA_RULES,
  isDevBotTemplateId
} from '../../shared/bots/dev-bot-token-quota-rules'
import {
  DEV_BOT_PR_OPEN_REPORT_RULES,
  PLANNING_BOT_PR_REPORT_RULES,
  isPlanningBotTemplateId
} from '../../shared/bots/pr-open-report-rules'
import { TEMPLATE_BOT_LANGUAGE_RULES } from '../../shared/bots/template-bot-language-rules'
import {
  BOT_FIRST_RUN_RULES,
  botRulesSections,
  quotedBotMemory,
  readBotHomeFiles
} from './bot-preamble'
import { botHomeFolder, localBotHomeFilesystem } from './bot-home'
import { readBotLaunchServers } from './bot-tools-file'
import { mcpServersForLaunch } from '../mcp-servers/mcp-host-list-launch'
import { BOT_ACTIVE_WORK } from './bot-active-work'
import { BOT_RECENT_CHATS } from './bot-recent-chats'

function category(
  id: BotContextBreakdownCategory['id'],
  label: string,
  text: string,
  detail?: string
): BotContextBreakdownCategory {
  return {
    id,
    label,
    chars: text.length,
    estimatedTokens: estimateContextTokens(text),
    ...(detail ? { detail } : {})
  }
}

export async function measureBotFixedContext(
  bot: Bot,
  sources: {
    ownSkills?: BotOwnSkillsView
    projectSkills: readonly BotSkillProjectView[]
    globalSkills?: BotGlobalSkillsView
  }
): Promise<BotContextBreakdown> {
  const home = botHomeFolder(bot)
  const [files, ownTools, hostTools] = await Promise.all([
    readBotHomeFiles(localBotHomeFilesystem, home),
    readBotLaunchServers(home).catch(() => ({ servers: [] })),
    bot.hostMcpServers
      ? mcpServersForLaunch(bot.agent, { key: bot.projectId ?? null }).catch(() => ({
          servers: []
        }))
      : Promise.resolve({ servers: [] })
  ])

  const { block: rulesAndTools } = botRulesSections(bot.agent)
  const soulText = files.soul?.trim() || ''
  const memoryText = quotedBotMemory(files.memory)
  const templateRuleParts = [
    ...(bot.templateId ? [TEMPLATE_BOT_LANGUAGE_RULES.join('\n')] : []),
    ...(isDevBotTemplateId(bot.templateId)
      ? [DEV_BOT_TOKEN_QUOTA_RULES.join('\n'), DEV_BOT_PR_OPEN_REPORT_RULES.join('\n')]
      : []),
    ...(isPlanningBotTemplateId(bot.templateId) ? [PLANNING_BOT_PR_REPORT_RULES.join('\n')] : [])
  ]
  const templateRulesText = templateRuleParts.join('\n\n')

  // Estimate skill index footprint from loaded own, linked-project, and global/plugin skills.
  const ownList = sources.ownSkills?.skills ?? []
  const projectList = sources.projectSkills.flatMap((p) => (p.status === 'local' ? p.skills : []))
  const globalSkills = sources.globalSkills?.skills ?? []
  const globalPlugins = sources.globalSkills?.plugins ?? []

  const allowedSkillSet = new Set(bot.allowedGlobalSkills ?? [])
  const allowedPluginSet = new Set(bot.allowedPlugins ?? [])
  const activeGlobalSkills =
    bot.isolateUserSkills === true
      ? globalSkills.filter((s) => allowedSkillSet.has(s.name))
      : globalSkills
  const activePlugins =
    bot.isolateUserSkills === true
      ? globalPlugins.filter((p) => allowedPluginSet.has(p.id) || allowedPluginSet.has(p.name))
      : globalPlugins

  const skillEntriesText = [
    ...ownList.map((s) => `${s.name}: ${s.description ?? ''}`),
    ...projectList.map((s) => `${s.name}: ${s.description ?? ''}`),
    ...activeGlobalSkills.map((s) => `${s.name}: ${s.description ?? ''}`)
  ].join('\n')
  const pluginSkillCount = activePlugins.reduce((sum, p) => sum + p.skillCount, 0)
  // Each plugin skill description averages ~120 chars in the agent skill index.
  const skillsText =
    pluginSkillCount > 0
      ? `${skillEntriesText}\n${'x'.repeat(pluginSkillCount * 120)}`
      : skillEntriesText
  const totalSkillCount =
    ownList.length + projectList.length + activeGlobalSkills.length + pluginSkillCount

  const pluginMcpCount = activePlugins.reduce((sum, p) => sum + p.mcpServerCount, 0)
  const activeOrcaMcpCount = ownTools.servers.length + hostTools.servers.length
  const totalMcpCount = activeOrcaMcpCount + pluginMcpCount
  // Typical MCP server schema + instructions average ~600 chars per connected server.
  const mcpText = totalMcpCount > 0 ? 'x'.repeat(totalMcpCount * 600) : ''

  const turnBlocksSample = bot.firstRun
    ? BOT_FIRST_RUN_RULES
    : 'x'.repeat(Math.round(BOT_ACTIVE_WORK.chars * 0.4 + BOT_RECENT_CHATS.replyChars * 2))

  const categories: BotContextBreakdownCategory[] = [
    category('systemAndTools', 'System & tools', rulesAndTools),
    category('soul', 'SOUL.md', soulText),
    category('memory', 'MEMORY.md', memoryText),
    category('templateRules', 'Template rules', templateRulesText),
    category('skills', 'Skills', skillsText, `${totalSkillCount} skills`),
    category('mcp', 'MCP servers', mcpText, `${totalMcpCount} servers`),
    category('turnBlocks', 'Turn blocks', turnBlocksSample)
  ]

  const totalChars = categories.reduce((sum, item) => sum + item.chars, 0)
  const totalEstimatedTokens = categories.reduce((sum, item) => sum + item.estimatedTokens, 0)

  return {
    totalChars,
    totalEstimatedTokens,
    categories,
    measuredAt: Date.now()
  }
}
