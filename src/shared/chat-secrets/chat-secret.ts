/** A key pasted into one chat, held by the chat's host for a day and handed to one command at a time. */
import { parseExecutionHostId } from '../execution-host/execution-host'

export const CHAT_SECRET_TTL_MS = 24 * 60 * 60_000
// Below the shortest agent shell timeout (two minutes), so the reason reaches the agent.
export const CHAT_SECRET_APPROVAL_WAIT_MS = 90_000
export const CHAT_SECRET_TOKEN_ENV = 'ORCA_CHAT_SECRET_TOKEN'
export const CHAT_SECRET_VALUE_MAX_LENGTH = 16 * 1024
export const CHAT_SECRETS_PER_CHAT_MAX = 20

const NAME_PATTERN = /^[A-Z][A-Z0-9_]{0,63}$/
// The value becomes an environment variable, so a name must not change how the command runs.
const RESERVED_NAMES = new Set([
  'PATH',
  'PATHEXT',
  'HOME',
  'SHELL',
  'USER',
  'IFS',
  'ENV',
  'PWD',
  'CDPATH',
  'BASH_ENV',
  'ZDOTDIR',
  'TMPDIR',
  'COMSPEC',
  'SYSTEMROOT',
  'NODE_OPTIONS',
  'NODE_PATH',
  'PERL5OPT',
  'PERL5LIB',
  'PYTHONPATH',
  'PYTHONHOME',
  'PYTHONSTARTUP',
  'RUBYOPT',
  'JAVA_TOOL_OPTIONS',
  'GIT_SSH',
  'GIT_SSH_COMMAND',
  'GIT_ASKPASS',
  'SSH_ASKPASS'
])
const RESERVED_PREFIXES = ['LD_', 'DYLD_', 'ORCA_', 'ELECTRON_', 'GIT_CONFIG', 'BASH_FUNC']

export function isValidChatSecretName(name: string): boolean {
  return (
    NAME_PATTERN.test(name) &&
    !RESERVED_NAMES.has(name) &&
    !RESERVED_PREFIXES.some((prefix) => name.startsWith(prefix))
  )
}

export type ChatSecretUnsupportedReason = 'agent' | 'platform' | 'ssh' | 'wsl'

/** Judged on the computer that runs the chat's agent; macOS is the only one enabled so far. */
export function chatSecretUnsupportedReason(chat: {
  agent: string
  platform: NodeJS.Platform
  executionHostId: string
  wslDistro: string | null
}): ChatSecretUnsupportedReason | null {
  if (parseExecutionHostId(chat.executionHostId)?.kind === 'ssh') {
    return 'ssh'
  }
  if (chat.wslDistro !== null) {
    return 'wsl'
  }
  if (chat.agent !== 'claude' && chat.agent !== 'antigravity') {
    return 'agent'
  }
  return chat.platform === 'darwin' ? null : 'platform'
}

export type ChatSecretErrorCode =
  | 'unsupported_agent'
  | 'unsupported_platform'
  | 'unsupported_ssh'
  | 'unsupported_wsl'
  | 'unsupported_remote'
  | 'secure_storage_unavailable'
  | 'storage_failed'
  | 'invalid_name'
  | 'invalid_value'
  | 'name_taken'
  | 'too_many'
  | 'access_denied'
  | 'secret_not_found'
  | 'secret_expired'
  | 'approval_denied'
  | 'approval_timeout'

export type ChatSecretFailure = { ok: false; code: ChatSecretErrorCode; message: string }

export type ChatSecretSummary = { name: string; expiresAt: number; allowed: boolean }

export type ChatSecretStoreResult =
  | {
      ok: true
      stored: ChatSecretSummary[]
      /** The host seals with a key of its own, not the OS keychain. */
      weakerProtection: boolean
      /** Goes to the agent with the message, always. */
      guidance: string
    }
  | (ChatSecretFailure & { names?: string[] })

export type ChatSecretResolveResult = { ok: true; env: Record<string, string> } | ChatSecretFailure

/** A use waiting for the person's first allow of these keys in this chat. */
export type ChatSecretApprovalRequest = {
  requestId: string
  names: string[]
  /** The distinct commands that asked, as the agent's CLI reported them. */
  commands: string[]
  /** How many more distinct commands asked than `commands` holds. */
  moreCommands: number
  createdAt: number
  /** An allow lasts until this, for any command of this chat's agent and its subagents. */
  allowedUntil: number
  /** False once the command stopped waiting; an allow then counts for its next run. */
  waiting: boolean
}

/** How the agent is told to use stored keys; safe forms only, since a key in argv shows in `ps`. */
export function chatSecretAgentGuidance(names: readonly string[]): string {
  // Every chat agent's shell carries this app's CLI path, whatever the command is called.
  const cliCommand = '"$ORCA_CLI_COMMAND"'
  const flags = names.map((name) => `--name ${name}`).join(' ')
  const first = names[0] ?? 'NAME'
  return [
    `Keys the user stored for this chat: ${names.join(', ')}. You get each only inside a command run as \`${cliCommand} secret run ${flags} -- <command>\`, as an environment variable of that name.`,
    'Never print a value or write it to a file, and never place it in a command argument.',
    `Pass it through stdin: \`${cliCommand} secret run --name ${first} -- sh -c 'printf "Authorization: Bearer %s" "$${first}" | curl -H @- <url>'\`, or with curl 8.3+: \`curl --variable %${first} --expand-header "Authorization: Bearer {{${first}}}" <url>\`.`,
    'The first use asks the user to allow it. If it was not answered in time, ask the user to allow it in this chat, then run the same command again.',
    'If it fails with host_unreachable or EPERM, your sandbox blocked it: ask for approval to run that command outside the sandbox. If you cannot ask, tell the user keys cannot be used in this mode.'
  ].join('\n')
}
