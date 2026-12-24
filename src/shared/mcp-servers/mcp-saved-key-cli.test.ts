import { expect, it } from 'vitest'
import { savedValueServerNames } from '../../main/bots/bot-tool-launch-authentication'
import { claudeMcpWithheldRow } from '../../main/claude/structured/startup/claude-mcp-withheld-note'
import { structuredAgentSessionStatusBlock } from '../agent-session/view/structured-agent-session-status-block'
import { nativeChatNoticeLook } from '../native-chat/transcript/notices/native-chat-notice'

it('counts saved environment variables and headers, never an Orca sign-in', () => {
  const url = (name: string, credential?: string) => ({
    name,
    url: 'https://example.invalid/mcp',
    transport: 'http' as const,
    ...(credential ? { credential } : {})
  })
  expect(
    savedValueServerNames(
      [
        url('headers', 'h'),
        url('sign-in', 'o'),
        url('open'),
        { name: 'env', command: 'run', args: [], credential: 'e' },
        { name: 'bare', command: 'run', args: [] }
      ],
      new Map<string, unknown>([
        ['h', 'sealed'],
        ['o', ['oauth', 'https://example.invalid/mcp', 1]]
      ])
    )
  ).toEqual(['headers', 'env'])
})

it('reaches the chat as the servers and versions the launch found', () => {
  const notice = { servers: ['one', 'two'], required: '2.1.326', current: '2.1.300' }
  const block = structuredAgentSessionStatusBlock(claudeMcpWithheldRow(notice))
  expect(nativeChatNoticeLook(block)).toEqual({ kind: 'mcp-cli-withheld', ...notice })
})
