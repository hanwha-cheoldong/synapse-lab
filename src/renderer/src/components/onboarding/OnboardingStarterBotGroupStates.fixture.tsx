import { useEffect } from 'react'
import { toast } from 'sonner'
import { defineFixture } from '../../component-fixtures/component-fixture'
import { Checkbox } from '../ui/checkbox'
import { Toaster } from '../ui/sonner'

const bots = ['Mobile product planning', 'Android', 'iOS', 'Mobile web']

function StarterBotsCard({
  checked,
  failureNotice = false
}: {
  checked: boolean
  failureNotice?: boolean
}): React.JSX.Element {
  return (
    <div className="w-[760px] rounded-xl border border-border bg-card p-6 shadow-sm">
      <h1 className="text-xl font-semibold text-foreground">Set up your starter CoBots</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Your mobile product planning CoBot is always created. Add the mobile development CoBots you
        need.
      </p>
      <div className="mt-5 space-y-2">
        {bots.map((bot, index) => (
          <div
            key={bot}
            className="flex items-center gap-3 rounded-lg border border-border px-4 py-3"
          >
            <Checkbox checked={index === 0 || checked} disabled={index === 0} />
            <div>
              <div className="text-sm font-medium text-foreground">{bot}</div>
              <div className="text-xs text-muted-foreground">Plans and builds mobile apps.</div>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4 flex items-start gap-3">
        <Checkbox checked={checked} aria-label="Group these CoBots together" />
        <div>
          <div className="text-sm font-medium text-foreground">Group these CoBots together</div>
          <div className="text-xs text-muted-foreground">
            Create a Mobile Team group in the sidebar.
          </div>
        </div>
      </div>
      {failureNotice ? (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          <div className="font-medium">Starter CoBots were created, but grouping them failed.</div>
          <div className="mt-1 text-xs">You can create the group later from the sidebar.</div>
        </div>
      ) : null}
    </div>
  )
}

function SidebarResult(): React.JSX.Element {
  return (
    <div className="flex min-h-[520px] w-[920px] bg-background text-foreground">
      <aside className="w-64 border-r border-border bg-muted/20 p-4">
        <div className="mb-5 text-sm font-semibold">Bots</div>
        <div className="rounded-lg bg-accent px-3 py-2 text-sm font-medium">Mobile Team</div>
        <div className="ml-4 mt-2 space-y-1 border-l border-border pl-3 text-sm text-muted-foreground">
          {bots.map((bot) => (
            <div key={bot} className="py-1">
              {bot}
            </div>
          ))}
        </div>
      </aside>
      <main className="flex-1 p-10">
        <div className="text-2xl font-semibold">Mobile Team</div>
        <p className="mt-2 text-sm text-muted-foreground">
          4 starter CoBots are ready to work together.
        </p>
      </main>
    </div>
  )
}

export const groupCreated = defineFixture({
  width: 920,
  render: () => <SidebarResult />
})

export const groupingDisabled = defineFixture({
  width: 820,
  render: () => <StarterBotsCard checked={false} />
})

const GROUP_CREATION_FAILED_TOAST_ID = 'onboarding-starter-bot-group-creation-failed'

export const groupCreationFailed = defineFixture({
  width: 820,
  render: () => <GroupCreationFailed />,
  interact: async (frame) => {
    const deadline = performance.now() + 3000
    while (!frame.ownerDocument.querySelector('[data-sonner-toast][data-mounted="true"]')) {
      if (performance.now() > deadline) {
        throw new Error('The group creation failure toast never appeared')
      }
      await new Promise((resolve) => setTimeout(resolve, 50))
    }
    const toaster = frame.ownerDocument.querySelector<HTMLElement>('[data-sonner-toaster]')
    if (toaster) {
      Object.assign(toaster.style, {
        position: 'absolute',
        right: '16px',
        bottom: '16px',
        left: 'auto',
        top: 'auto'
      })
    }
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
})

function GroupCreationFailed(): React.JSX.Element {
  useEffect(() => {
    toast.warning('Starter CoBots were created, but grouping them failed.', {
      id: GROUP_CREATION_FAILED_TOAST_ID,
      description: 'You can create the group later from the sidebar.',
      duration: Number.POSITIVE_INFINITY
    })
    return () => {
      toast.dismiss(GROUP_CREATION_FAILED_TOAST_ID)
    }
  }, [])
  return (
    <div className="relative pb-24">
      <StarterBotsCard checked failureNotice />
      <Toaster closeButton toastOptions={{ className: 'font-sans text-sm' }} />
    </div>
  )
}
