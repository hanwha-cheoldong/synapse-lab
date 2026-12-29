import type { CommandHandler } from '../dispatch/dispatch'
import {
  getOptionalPositiveIntegerFlag,
  getOptionalStringFlag,
  getRequiredStringFlag
} from '../arguments/flags'
import { printResult } from '../output/command-result-output'
import { RuntimeClientError } from '../runtime/connection/types'
import type {
  ConfluenceDataCenterConnectionStatus,
  ConfluenceReadResult,
  ConfluenceSearchResult,
  ConfluenceSpaceListResult,
  ConfluenceWriteResult
} from '#shared/confluence-datacenter/types'

function rejectSecretFlags(flags: Map<string, string | boolean>): void {
  for (const name of ['token', 'password', 'access-token', 'secret']) {
    if (flags.has(name)) {
      throw new RuntimeClientError(
        'invalid_argument',
        `Do not pass --${name} on the command line. Configure Confluence credentials in Settings > Integrations.`
      )
    }
  }
}

function getOptionalNonNegativeInt(
  flags: Map<string, string | boolean>,
  name: string
): number | undefined {
  const raw = getOptionalStringFlag(flags, name)
  if (raw === undefined) {
    return undefined
  }
  const parsed = Number(raw)
  if (!Number.isSafeInteger(parsed) || parsed < 0) {
    throw new RuntimeClientError('invalid_argument', `--${name} must be a non-negative integer.`)
  }
  return parsed
}

function formatStatus(status: ConfluenceDataCenterConnectionStatus): string {
  if (!status.configured) {
    return 'Not configured. Connect Confluence Data Center in Settings > Integrations.'
  }
  const lines = [
    `Configured (${status.source}): ${status.baseUrl ?? ''}`,
    `Auth mode: ${status.authMode ?? 'token'}`,
    `Account: ${status.account ?? status.username ?? 'unknown'}`,
    ...(status.serverVersion ? [`Server version: ${status.serverVersion}`] : []),
    ...(status.isHttp ? ['Warning: Using unencrypted HTTP connection.'] : []),
    ...(status.caFileConfigured ? ['TLS CA: Custom PEM file configured.'] : []),
    ...(status.credentialProtection === 'plaintext'
      ? ['Warning: Credential stored in plaintext fallback (0600).']
      : [])
  ]
  return lines.join('\n')
}

function formatSpaces(result: ConfluenceSpaceListResult): string {
  if (!result.ok) {
    return `Error (${result.errorCode}): ${result.error}`
  }
  if (result.spaces.length === 0) {
    return 'No Confluence spaces found.'
  }
  return result.spaces.map((space) => `${space.key}\t${space.name}\t${space.type ?? ''}`).join('\n')
}

function formatSearch(result: ConfluenceSearchResult): string {
  if (!result.ok) {
    return `Error (${result.errorCode}): ${result.error}`
  }
  if (result.results.length === 0) {
    return `No pages matched CQL: ${result.cql}`
  }
  return result.results
    .map((page) => `${page.id}\t${page.spaceKey ?? '-'}\tv${page.version ?? '?'}\t${page.title}`)
    .join('\n')
}

function formatRead(result: ConfluenceReadResult): string {
  if (!result.ok) {
    return `Error (${result.errorCode}): ${result.error}`
  }
  const { page } = result
  const header = [
    `# ${page.title} (id: ${page.id}, v${page.version})`,
    ...(page.spaceKey
      ? [`Space: ${page.spaceKey}${page.spaceName ? ` (${page.spaceName})` : ''}`]
      : []),
    ...(page.url ? [`URL: ${page.url}`] : []),
    ...(page.hasMacros || page.hasTables
      ? [
          `Notice: Contains ${[page.hasMacros ? 'macros' : null, page.hasTables ? 'tables' : null].filter(Boolean).join(' and ')}.`
        ]
      : []),
    ...(page.bodyTruncated
      ? [`[Truncated: showing ${page.bodyText.length} of ${page.bodyOriginalLength} characters]`]
      : [])
  ]
  return [...header, '', page.bodyText].join('\n')
}

function formatWrite(result: ConfluenceWriteResult): string {
  if (!result.ok) {
    if (result.errorCode === 'confirmationRequired' && result.confirmation) {
      const c = result.confirmation
      const lines = [
        `Confirmation required (${c.action}): ${c.summary}`,
        ...(c.spaceKey ? [`Space: ${c.spaceKey}`] : []),
        ...(c.pageId ? [`Page ID: ${c.pageId}`] : []),
        `Title: ${c.title}`,
        ...(c.currentVersion !== undefined && c.nextVersion !== undefined
          ? [`Version: ${c.currentVersion} -> ${c.nextVersion}`]
          : []),
        ...(c.lossRiskWarning ? [`Warning: ${c.lossRiskWarning}`] : []),
        'Re-run with --confirm after user approval to apply this change.'
      ]
      return lines.join('\n')
    }
    return `Error (${result.errorCode}): ${result.error}`
  }
  return `Saved page #${result.page.id} "${result.page.title}" (v${result.version})${result.page.url ? `\n${result.page.url}` : ''}`
}

export const CONFLUENCE_HANDLERS: Record<string, CommandHandler> = {
  'confluence status': async (context) => {
    rejectSecretFlags(context.flags)
    const response =
      await context.client.call<ConfluenceDataCenterConnectionStatus>('confluence.status')
    printResult(response, context.json, formatStatus)
  },
  'confluence spaces': async (context) => {
    rejectSecretFlags(context.flags)
    const limit = getOptionalPositiveIntegerFlag(context.flags, 'limit')
    const start = getOptionalNonNegativeInt(context.flags, 'start')
    const rawType = getOptionalStringFlag(context.flags, 'type')?.toLowerCase()
    if (rawType !== undefined && rawType !== 'global' && rawType !== 'personal') {
      throw new RuntimeClientError('invalid_argument', '--type must be global or personal.')
    }
    const response = await context.client.call<ConfluenceSpaceListResult>('confluence.spaces', {
      limit,
      start,
      type: rawType
    })
    printResult(response, context.json, formatSpaces)
  },
  'confluence search': async (context) => {
    rejectSecretFlags(context.flags)
    const cql = getOptionalStringFlag(context.flags, 'cql')
    const query = getOptionalStringFlag(context.flags, 'query')
    const spaceKey = getOptionalStringFlag(context.flags, 'space')
    if (!cql && !query && !spaceKey) {
      throw new RuntimeClientError(
        'invalid_argument',
        'Provide at least one of --cql, --query, or --space.'
      )
    }
    const limit = getOptionalPositiveIntegerFlag(context.flags, 'limit')
    const start = getOptionalNonNegativeInt(context.flags, 'start')
    const response = await context.client.call<ConfluenceSearchResult>('confluence.search', {
      cql,
      query,
      spaceKey,
      limit,
      start
    })
    printResult(response, context.json, formatSearch)
  },
  'confluence read': async (context) => {
    rejectSecretFlags(context.flags)
    const pageId = getRequiredStringFlag(context.flags, 'id')
    const maxChars = getOptionalPositiveIntegerFlag(context.flags, 'max-chars')
    const includeStorage = context.flags.get('include-storage') === true
    const response = await context.client.call<ConfluenceReadResult>('confluence.read', {
      pageId,
      maxChars,
      includeStorage: includeStorage || undefined
    })
    printResult(response, context.json, formatRead)
  },
  'confluence create': async (context) => {
    rejectSecretFlags(context.flags)
    const spaceKey = getRequiredStringFlag(context.flags, 'space')
    const title = getRequiredStringFlag(context.flags, 'title')
    const body = getRequiredStringFlag(context.flags, 'body')
    const parentPageId = getOptionalStringFlag(context.flags, 'parent')
    const rawFormat = getOptionalStringFlag(context.flags, 'format')?.toLowerCase()
    if (rawFormat !== undefined && rawFormat !== 'text' && rawFormat !== 'storage') {
      throw new RuntimeClientError('invalid_argument', '--format must be text or storage.')
    }
    const confirm = context.flags.get('confirm') === true
    const response = await context.client.call<ConfluenceWriteResult>('confluence.create', {
      spaceKey,
      title,
      body,
      parentPageId,
      representation: rawFormat,
      confirm
    })
    printResult(response, context.json, formatWrite)
  },
  'confluence update': async (context) => {
    rejectSecretFlags(context.flags)
    const pageId = getRequiredStringFlag(context.flags, 'id')
    const title = getOptionalStringFlag(context.flags, 'title')
    const body = getRequiredStringFlag(context.flags, 'body')
    const rawFormat = getOptionalStringFlag(context.flags, 'format')?.toLowerCase()
    if (rawFormat !== undefined && rawFormat !== 'text' && rawFormat !== 'storage') {
      throw new RuntimeClientError('invalid_argument', '--format must be text or storage.')
    }
    const expectedVersion = getOptionalPositiveIntegerFlag(context.flags, 'expected-version')
    const minorEdit = context.flags.get('minor-edit') === true
    const confirm = context.flags.get('confirm') === true
    const response = await context.client.call<ConfluenceWriteResult>('confluence.update', {
      pageId,
      title,
      body,
      representation: rawFormat,
      expectedVersion,
      minorEdit: minorEdit || undefined,
      confirm
    })
    printResult(response, context.json, formatWrite)
  }
}
