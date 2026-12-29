// Owner-level global skills (~/.claude/skills, ~/.agents/skills) and Claude plugins
// (~/.claude/plugins) discovery plus selective mounting for bots with `isolateUserSkills`.
import { lstat, mkdir, readdir, readFile, rm, symlink } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { Bot } from '../../shared/bot-types'
import type {
  BotGlobalPluginEntry,
  BotGlobalSkillEntry,
  BotGlobalSkillsView
} from '../../shared/bots/skills/bot-skill-projects'
import { withoutByteOrderMark } from '../../shared/text/byte-order-mark'
import { scanSkillsFolder, type ScannedSkill } from './skills/bot-skill-projects'

const ALLOWED_GLOBAL_SKILLS_DIR = '.orca-allowed-global-skills'

type DiscoveredPluginInstall = BotGlobalPluginEntry & { installPath: string }

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value))
    : {}
}

async function readJsonRecord(path: string): Promise<Record<string, unknown>> {
  try {
    return asRecord(JSON.parse(withoutByteOrderMark(await readFile(path, 'utf8'))))
  } catch {
    return {}
  }
}

async function countPluginMcpServers(installPath: string): Promise<number> {
  const [mcpJson, manifest] = await Promise.all([
    readJsonRecord(join(installPath, '.mcp.json')),
    readJsonRecord(join(installPath, '.claude-plugin', 'plugin.json'))
  ])
  const top = asRecord(mcpJson.mcpServers)
  const embedded = asRecord(manifest.mcpServers)
  const names = new Set([...Object.keys(top), ...Object.keys(embedded)])
  return names.size
}

async function discoverGlobalPlugins(claudeDir: string): Promise<DiscoveredPluginInstall[]> {
  const [settings, installed] = await Promise.all([
    readJsonRecord(join(claudeDir, 'settings.json')),
    readJsonRecord(join(claudeDir, 'plugins', 'installed_plugins.json'))
  ])
  const enabledPlugins = asRecord(settings.enabledPlugins)
  const installedPlugins = asRecord(installed.plugins)
  const results: DiscoveredPluginInstall[] = []

  for (const [pluginId, rawInstalls] of Object.entries(installedPlugins)) {
    if (enabledPlugins[pluginId] !== true || !Array.isArray(rawInstalls)) {
      continue
    }
    const userInstall =
      rawInstalls.find((entry) => asRecord(entry).scope === 'user') ?? rawInstalls[0]
    const installPath = asRecord(userInstall).installPath
    if (typeof installPath !== 'string' || !installPath) {
      continue
    }
    const [skills, mcpServerCount, manifest] = await Promise.all([
      scanSkillsFolder(join(installPath, 'skills')).catch(() => []),
      countPluginMcpServers(installPath),
      readJsonRecord(join(installPath, '.claude-plugin', 'plugin.json'))
    ])
    const manifestName = manifest.name
    const name =
      typeof manifestName === 'string' && manifestName.trim()
        ? manifestName.trim()
        : (pluginId.split('@')[0] ?? pluginId)
    results.push({
      id: pluginId,
      name,
      skillCount: skills.length,
      mcpServerCount,
      installPath
    })
  }

  return results.sort((a, b) => a.name.localeCompare(b.name))
}

async function discoverGlobalSkillFolders(
  home: string,
  claudeDir: string
): Promise<{ entry: BotGlobalSkillEntry; folder: string }[]> {
  const claudeSkillsDir = join(claudeDir, 'skills')
  const agentsSkillsDir = join(home, '.agents', 'skills')
  const [claudeSkills, agentsSkills] = await Promise.all([
    scanSkillsFolder(claudeSkillsDir).catch((): ScannedSkill[] => []),
    scanSkillsFolder(agentsSkillsDir).catch((): ScannedSkill[] => [])
  ])
  const byName = new Map<string, { entry: BotGlobalSkillEntry; folder: string }>()
  for (const skill of claudeSkills) {
    byName.set(skill.name, {
      entry: { name: skill.name, description: skill.description, source: 'claude' },
      folder: skill.folder
    })
  }
  for (const skill of agentsSkills) {
    if (!byName.has(skill.name)) {
      byName.set(skill.name, {
        entry: { name: skill.name, description: skill.description, source: 'agents' },
        folder: skill.folder
      })
    }
  }
  return [...byName.values()].sort((a, b) => a.entry.name.localeCompare(b.entry.name))
}

export async function readBotGlobalSkillsView(
  claudeConfigDir?: string | null,
  home = homedir()
): Promise<BotGlobalSkillsView> {
  const claudeDir = claudeConfigDir?.trim() || join(home, '.claude')
  const [skills, plugins] = await Promise.all([
    discoverGlobalSkillFolders(home, claudeDir),
    discoverGlobalPlugins(claudeDir)
  ])
  return {
    skills: skills.map((item) => item.entry),
    plugins: plugins.map(({ id, name, skillCount, mcpServerCount }) => ({
      id,
      name,
      skillCount,
      mcpServerCount
    }))
  }
}

export type BotClaudeSkillPolicy = {
  isolateUserSkills: boolean
  extraPlugins: { type: 'local'; path: string }[]
  extraSkillDirs: string[]
}

/** Syncs a bot-local `.claude/skills` directory containing only the allowed global skills and
 *  resolves `--plugin-dir` paths for allowed user plugins when `isolateUserSkills` is true. */
export async function resolveBotClaudeSkillPolicy(
  bot: Pick<Bot, 'isolateUserSkills' | 'allowedGlobalSkills' | 'allowedPlugins'>,
  botHome: string,
  claudeConfigDir?: string | null,
  home = homedir()
): Promise<BotClaudeSkillPolicy | null> {
  if (bot.isolateUserSkills !== true) {
    return null
  }
  const claudeDir = claudeConfigDir?.trim() || join(home, '.claude')
  const [discoveredSkills, discoveredPlugins] = await Promise.all([
    discoverGlobalSkillFolders(home, claudeDir),
    discoverGlobalPlugins(claudeDir)
  ])

  const allowedSkillSet = new Set(bot.allowedGlobalSkills ?? [])
  const allowedPluginSet = new Set(bot.allowedPlugins ?? [])

  const mountRoot = join(botHome, ALLOWED_GLOBAL_SKILLS_DIR)
  const skillsTargetDir = join(mountRoot, '.claude', 'skills')
  await mkdir(skillsTargetDir, { recursive: true })

  const wantedSkills = discoveredSkills.filter((item) => allowedSkillSet.has(item.entry.name))
  const wantedNames = new Set(wantedSkills.map((item) => item.entry.name))
  const existingEntries = await readdir(skillsTargetDir).catch(() => [])
  await Promise.all(
    existingEntries
      .filter((name) => !wantedNames.has(name))
      .map((name) => rm(join(skillsTargetDir, name), { recursive: true, force: true }))
  )

  await Promise.all(
    wantedSkills.map(async (item) => {
      const target = join(skillsTargetDir, item.entry.name)
      const stat = await lstat(target).catch(() => null)
      if (stat) {
        return
      }
      await symlink(item.folder, target, process.platform === 'win32' ? 'junction' : 'dir').catch(
        () => {}
      )
    })
  )

  const extraPlugins = discoveredPlugins
    .filter((plugin) => allowedPluginSet.has(plugin.id) || allowedPluginSet.has(plugin.name))
    .map((plugin) => ({ type: 'local' as const, path: plugin.installPath }))

  return {
    isolateUserSkills: true,
    extraPlugins,
    extraSkillDirs: wantedSkills.length > 0 ? [mountRoot] : []
  }
}

/** The launch's policy lookup: null for a session that is not a bot's. */
export function botClaudeSkillPolicyResolver<R>(
  botOf: (record: R) => Bot | null | undefined,
  homeOf: (bot: Bot) => string
): (record: R, claudeConfigDir: string | null) => Promise<BotClaudeSkillPolicy | null> {
  return async (record, claudeConfigDir) => {
    const bot = botOf(record)
    return bot ? resolveBotClaudeSkillPolicy(bot, homeOf(bot), claudeConfigDir) : null
  }
}
