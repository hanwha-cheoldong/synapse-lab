import { describe, expect, it } from 'vitest'
import {
  AGENT_SESSION_RESTART_CONTINUATION_MESSAGE,
  AGENT_SESSION_RESTART_CONTINUATION_NOTE,
  AGENT_SESSION_RESTART_CONTINUATION_REFUSED_NOTE,
  AGENT_SESSION_RESTART_CONTINUATION_UNCONFIRMED_NOTE,
  AGENT_SESSION_RESTART_NOT_CONNECTED_NOTE,
  AGENT_SESSION_RESTART_WORK_CONTINUATION_MESSAGE
} from './agent-session-restart-continuation'
import type { AgentJournalRenderItem } from '../../journal/agent-session-journal-types'
import { latestStructuredAgentSessionPrompt } from '../../requests/structured-agent-session-latest-request'
import { agentSessionMessagePayload } from '../../requests/structured-agent-session-send-mutation'
import { nativeChatMessageSenderFields } from '../../../native-chat-message-sender-fields'
import { restartContinuationBody } from '../../../../main/native-chat/agent-session-wire/recovery/structured-agent-session-restart-continuation-envelope'

const RESTART_STRINGS = [
  AGENT_SESSION_RESTART_CONTINUATION_MESSAGE,
  AGENT_SESSION_RESTART_WORK_CONTINUATION_MESSAGE,
  AGENT_SESSION_RESTART_CONTINUATION_NOTE,
  AGENT_SESSION_RESTART_CONTINUATION_REFUSED_NOTE,
  AGENT_SESSION_RESTART_CONTINUATION_UNCONFIRMED_NOTE,
  AGENT_SESSION_RESTART_NOT_CONNECTED_NOTE
]

function rootUserItem(
  itemId: string,
  text: string,
  origin?: 'restart-continuation'
): AgentJournalRenderItem {
  return {
    itemId,
    sequence: 1,
    sequenceIndex: 0,
    observedAt: 1_000,
    revision: 1,
    body: {
      kind: 'message',
      role: 'user',
      blocks: [{ type: 'text', text }],
      ...(origin ? { origin } : {})
    }
  }
}

describe('restart continuation branding and preview', () => {
  it('uses Synapse Lab instead of Orca across continuation prompts and notes', () => {
    for (const copy of RESTART_STRINGS) {
      expect(copy).not.toMatch(/\bOrca\b/)
      expect(copy).toContain('Synapse Lab')
    }
  })

  it('marks automatic continuations with origin without changing the provider payload', () => {
    const body = restartContinuationBody({ activity: undefined })
    expect(body.origin).toBe('restart-continuation')
    expect(agentSessionMessagePayload(body)).toEqual({
      kind: 'message',
      role: 'user',
      blocks: [{ type: 'text', text: AGENT_SESSION_RESTART_CONTINUATION_MESSAGE }]
    })
  })

  it('skips automatic restart continuations in latest prompt previews while keeping user-typed text', () => {
    const prior = rootUserItem('u1', 'Fix the login redirect')
    const autoContinue = rootUserItem(
      'u2',
      AGENT_SESSION_RESTART_CONTINUATION_MESSAGE,
      'restart-continuation'
    )
    expect(latestStructuredAgentSessionPrompt([prior, autoContinue])).toBe('Fix the login redirect')

    const userTypedSameText = rootUserItem('u3', AGENT_SESSION_RESTART_CONTINUATION_MESSAGE)
    expect(latestStructuredAgentSessionPrompt([prior, userTypedSameText])).toBe(
      AGENT_SESSION_RESTART_CONTINUATION_MESSAGE
    )
  })

  it('projects restartContinuation only for host-originated messages, never user-typed text', () => {
    const hostBody = restartContinuationBody({ activity: undefined })
    expect(nativeChatMessageSenderFields(hostBody, 'user')).toEqual({ restartContinuation: true })

    const userBody = rootUserItem('u4', AGENT_SESSION_RESTART_CONTINUATION_MESSAGE).body
    expect(nativeChatMessageSenderFields(userBody, 'user')).toEqual({})
  })
})
