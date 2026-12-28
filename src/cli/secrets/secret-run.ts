// `orca secret run --name X -- cmd`: asks this computer's Orca for the chat's stored keys and puts
// them in that one command's environment.
import { spawnProcess } from '@orca/process-host'
import {
  CHAT_SECRET_APPROVAL_WAIT_MS,
  CHAT_SECRET_TOKEN_ENV,
  isValidChatSecretName,
  type ChatSecretResolveResult
} from '../../shared/chat-secrets/chat-secret'
import { errorMessage } from '../../shared/errors/error-message'
import type { CommandHandler } from '../dispatch/dispatch'
import { McpCommandNotFoundError, prepareMcpCommandLaunch } from '../mcp/mcp-command-launch'
import type { RuntimeClient } from '../runtime/client'
import { RuntimeClientError, RuntimeRpcFailureError } from '../runtime/connection/types'

const USAGE = 'Usage: orca secret run --name <NAME> [--name <NAME>...] -- <command> [args...]'

export function parseSecretRunArgs(argv: readonly string[]): {
  names: string[]
  command: string
  args: string[]
} {
  const separator = argv.indexOf('--')
  const [command, ...args] = separator === -1 ? [] : argv.slice(separator + 1)
  const names: string[] = []
  for (let i = 0; i < separator; i += 1) {
    const [flag, inline] = argv[i].split(/=(.*)/s, 2)
    const value = inline ?? argv[++i]
    if (flag !== '--name' || i >= separator || !isValidChatSecretName(value)) {
      throw new RuntimeClientError('invalid_argument', USAGE)
    }
    names.push(value)
  }
  if (!command || names.length === 0) {
    throw new RuntimeClientError('invalid_argument', USAGE)
  }
  return { names: [...new Set(names)], command, args }
}

async function resolveKeys(
  client: Pick<RuntimeClient, 'call'>,
  names: string[],
  command: string
): Promise<Record<string, string>> {
  const token = process.env[CHAT_SECRET_TOKEN_ENV]
  if (!token) {
    throw new RuntimeClientError(
      'access_denied',
      'This command is not running in a chat that may use stored keys, so nothing ran.'
    )
  }
  let answer: ChatSecretResolveResult
  try {
    const response = await client.call<ChatSecretResolveResult>(
      'chatSecrets.resolve',
      // A cut command ends in an ellipsis, so the person is not shown it as whole.
      { token, names, command: command.length > 4000 ? `${command.slice(0, 3999)}…` : command },
      { timeoutMs: CHAT_SECRET_APPROVAL_WAIT_MS + 20_000 }
    )
    answer = response.result
  } catch (error) {
    if (error instanceof RuntimeRpcFailureError) {
      throw error
    }
    throw new RuntimeClientError(
      'host_unreachable',
      `Synapse Lab could not be reached, so nothing ran (${errorMessage(error)}). A sandbox can block this: ask for approval to run the command outside the sandbox.`
    )
  }
  if (!answer.ok) {
    throw new RuntimeClientError(answer.code, answer.message)
  }
  return answer.env
}

export const SECRET_HANDLERS: Record<string, CommandHandler> = {
  'secret run': async ({ client, cwd, rawArgs }) => {
    const { names, command, args } = parseSecretRunArgs(rawArgs ?? [])
    const keys = await resolveKeys(client, names, [command, ...args].join(' '))
    const inherited = { ...process.env }
    delete inherited[CHAT_SECRET_TOKEN_ENV]
    let launch: ReturnType<typeof prepareMcpCommandLaunch>
    try {
      launch = prepareMcpCommandLaunch({ command, args, env: keys }, cwd, {
        baseEnv: inherited,
        preserveUserDataPath: true
      })
    } catch (error) {
      if (error instanceof McpCommandNotFoundError) {
        throw new RuntimeClientError('not_found', error.message)
      }
      throw error
    }
    if (process.platform !== 'win32' && typeof process.execve === 'function') {
      // Keeps stdin, output and signals exactly as the agent's shell set them.
      process.execve(launch.program, [command, ...launch.args], launch.env)
    }
    await new Promise<void>((done, fail) => {
      const child = spawnProcess({
        program: launch.program,
        args: launch.args,
        env: launch.env,
        cwd,
        stdio: 'inherit'
      })
      child.once('error', fail)
      child.once('exit', (code) => {
        process.exitCode = code ?? 1
        done()
      })
    })
  }
}
