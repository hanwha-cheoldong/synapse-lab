import React from 'react'
import { AgentIcon } from '@/components/agent/icons/AgentIcon'
import { isTuiAgent } from '../../../../../shared/agent-launch/catalog/tui-agent-config'
import { botAgentLabel } from '../core/bot-presentation'

export function multiAnswerAgentLabel(agent: string): string {
  return isTuiAgent(agent) ? botAgentLabel(agent) : agent
}

export function BotMultiAnswerAgentName({ agent }: { agent: string }): React.JSX.Element {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <AgentIcon agent={isTuiAgent(agent) ? agent : null} size={14} />
      <span className="truncate font-medium">{multiAnswerAgentLabel(agent)}</span>
    </span>
  )
}
