import { defineFixture } from '../../component-fixtures/component-fixture'
import { MarkdownTranslateControls } from './MarkdownTranslateControls'

const noop = (): void => undefined

function frame(props: Partial<React.ComponentProps<typeof MarkdownTranslateControls>>) {
  return (
    <div className="flex h-9 items-center justify-end gap-1 border-b border-border px-3">
      <MarkdownTranslateControls
        run={undefined}
        available={['claude', 'antigravity']}
        effectiveAgent="claude"
        pickedAgent={null}
        blockReason={null}
        onTranslate={noop}
        onCancel={noop}
        onSelectAgent={noop}
        {...props}
      />
    </div>
  )
}

export const idle = defineFixture({ width: 420, render: () => frame({}) })

export const progress = defineFixture({
  width: 420,
  render: () => frame({ run: { requestId: 'r', done: 1, total: 5, canceling: false } })
})

export const noAi = defineFixture({
  width: 420,
  render: () => frame({ available: [], effectiveAgent: null, blockReason: 'noAgent' }),
  interact: async (root) => {
    const button = root.querySelector('button')
    for (const type of ['pointerover', 'pointerenter', 'pointermove']) {
      button?.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'mouse' }))
    }
    await new Promise((resolve) => setTimeout(resolve, 1500))
  }
})

export const menu = defineFixture({
  width: 420,
  render: () => frame({ pickedAgent: 'antigravity' }),
  interact: async (root) => {
    const trigger = root.querySelectorAll('button')[1]
    trigger?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }))
    trigger?.click()
    await new Promise((resolve) => setTimeout(resolve, 300))
  }
})
