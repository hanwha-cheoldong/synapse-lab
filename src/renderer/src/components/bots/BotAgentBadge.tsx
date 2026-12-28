import React from 'react'
import { AgentIcon } from '@/components/agent/icons/AgentIcon'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import type { TerminalAgent } from '../../../../shared/agent-status/identity/terminal-agent'
import { botAgentLabel } from './core/bot-presentation'

/** Assigned AI agent icon badge shown beside a bot's name in the sidebar list. */
export function BotAgentBadge({
  agent,
  className
}: {
  agent: TerminalAgent | null | undefined
  className?: string
}): React.JSX.Element {
  const t = useTranslate()
  const agentName = agent ? botAgentLabel(agent) : t('bots.row.unknownAgent', 'Unknown agent')
  const tip = t('bots.row.agentBadge', 'Agent: {{agent}}', { agent: agentName })

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          role="img"
          aria-label={tip}
          data-bot-agent-badge={agent ?? 'unknown'}
          className={cn(
            'inline-flex size-3 shrink-0 items-center justify-center text-muted-foreground',
            className
          )}
        >
          <AgentIcon agent={agent} size={12} className="size-3" />
        </span>
      </TooltipTrigger>
      <TooltipContent side="top" sideOffset={4}>
        {tip}
      </TooltipContent>
    </Tooltip>
  )
}
