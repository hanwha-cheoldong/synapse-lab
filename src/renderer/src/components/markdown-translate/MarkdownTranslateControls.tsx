import { Check, ChevronDown, Globe, Languages, LoaderCircle, X } from 'lucide-react'
import { AgentIcon } from '@/components/agent/icons/AgentIcon'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import type { TuiAgent } from '../../../../shared/agent-launch/catalog/tui-agent'
import type { MarkdownTranslateAgentPick } from '../../../../shared/markdown-translate/markdown-translate-types'
import { getCommitMessageAgentSpec } from '../../../../shared/source-control/ai/generation/commit-message-agent-spec'
import type { MarkdownTranslateRunState } from './markdown-translate-store'
import type { TranslateBlockReason } from './use-markdown-translate'

const ICON_BUTTON =
  'flex flex-shrink-0 items-center gap-1 rounded p-1 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring aria-disabled:cursor-default aria-disabled:opacity-50 aria-disabled:hover:bg-transparent aria-disabled:hover:text-muted-foreground'

function agentLabel(agent: TuiAgent): string {
  return getCommitMessageAgentSpec(agent)?.label ?? agent
}

type MarkdownTranslateControlsProps = {
  run: MarkdownTranslateRunState | undefined
  available: readonly TuiAgent[]
  effectiveAgent: TuiAgent | null
  /** 'google', a usable remembered AI, or null to follow the default AI. */
  pickedAgent: MarkdownTranslateAgentPick
  blockReason: TranslateBlockReason
  onTranslate: () => void
  onCancel: () => void
  onSelectAgent: (agent: MarkdownTranslateAgentPick) => void
}

export function MarkdownTranslateControls({
  run,
  available,
  effectiveAgent,
  pickedAgent,
  blockReason,
  onTranslate,
  onCancel,
  onSelectAgent
}: MarkdownTranslateControlsProps): React.JSX.Element {
  const t = useTranslate()
  const busy = run !== undefined
  const blocked = blockReason !== null
  const progress =
    run && run.total > 1 ? t('markdownTranslate.progress', '{{done}}/{{total}}', run) : null

  const reason = blocked
    ? {
        detecting: t('markdownTranslate.blocked.detecting', 'Checking available AI…'),
        noAgent: t(
          'markdownTranslate.blocked.noAgent',
          'No AI available for translation. Install and enable Claude or Antigravity.'
        ),
        noContent: t('markdownTranslate.blocked.noContent', 'The document is not loaded yet.')
      }[blockReason]
    : null
  const label = t('markdownTranslate.button', 'Translate')
  const tooltip = reason ?? t('markdownTranslate.tooltip', 'Translate to Korean in a new window')

  return (
    <>
      <TooltipProvider>
        <div className="flex flex-shrink-0 items-center">
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-disabled={busy || blocked || undefined}
                aria-busy={busy || undefined}
                aria-label={reason ? `${label}: ${reason}` : label}
                className={ICON_BUTTON}
                onClick={() => {
                  if (!busy && !blocked) {
                    onTranslate()
                  }
                }}
              >
                {busy ? (
                  <LoaderCircle
                    size={14}
                    className="animate-spin motion-reduce:animate-none motion-reduce:opacity-60"
                  />
                ) : (
                  <Languages size={14} />
                )}
                <span>{label}</span>
                {progress ? <span className="tabular-nums">{progress}</span> : null}
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={4}>
              {tooltip}
            </TooltipContent>
          </Tooltip>
          {busy ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-disabled={run.canceling || undefined}
                  aria-label={t('markdownTranslate.cancel', 'Cancel translation')}
                  className={ICON_BUTTON}
                  onClick={() => {
                    if (!run.canceling) {
                      onCancel()
                    }
                  }}
                >
                  <X size={14} />
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom" sideOffset={4}>
                {t('markdownTranslate.cancel', 'Cancel translation')}
              </TooltipContent>
            </Tooltip>
          ) : (
            <DropdownMenu>
              <Tooltip>
                <TooltipTrigger asChild>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      aria-label={t('markdownTranslate.chooseAi', 'Choose translation engine')}
                      className={ICON_BUTTON}
                    >
                      <ChevronDown size={12} />
                    </button>
                  </DropdownMenuTrigger>
                </TooltipTrigger>
                <TooltipContent side="bottom" sideOffset={4}>
                  {t('markdownTranslate.chooseAi', 'Choose translation engine')}
                </TooltipContent>
              </Tooltip>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => onSelectAgent(null)}>
                  <span className="flex-1">
                    {t('markdownTranslate.useDefault', 'Use default AI')}
                    {pickedAgent === null && effectiveAgent
                      ? ` (${agentLabel(effectiveAgent)})`
                      : ''}
                  </span>
                  {pickedAgent === null ? <Check size={14} /> : null}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  title={t(
                    'markdownTranslate.googleNotice',
                    'Sends document text to external Google servers (free, unofficial).'
                  )}
                  onSelect={() => onSelectAgent('google')}
                >
                  <Globe size={14} className="shrink-0 text-muted-foreground" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span>{t('markdownTranslate.googleLabel', 'Google Translate')}</span>
                    <span className="text-xs leading-tight text-muted-foreground">
                      {t(
                        'markdownTranslate.googleNoticeShort',
                        'Sends text to Google servers (unofficial)'
                      )}
                    </span>
                  </span>
                  {pickedAgent === 'google' ? <Check size={14} className="shrink-0" /> : null}
                </DropdownMenuItem>
                {available.length > 0 ? <DropdownMenuSeparator /> : null}
                {available.map((agent) => (
                  <DropdownMenuItem key={agent} onSelect={() => onSelectAgent(agent)}>
                    <AgentIcon agent={agent} size={14} />
                    <span className={cn('flex-1')}>{agentLabel(agent)}</span>
                    {pickedAgent === agent ? <Check size={14} /> : null}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </TooltipProvider>
      <span aria-hidden className="mx-1 h-4 w-px flex-shrink-0 bg-border" />
    </>
  )
}
