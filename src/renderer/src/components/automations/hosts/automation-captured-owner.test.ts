import { describe, expect, it } from 'vitest'
import { AUTOMATION_ORPHAN_ISSUES } from '../../../../../shared/automations/ownership/automation-list-scope'
import { automationActionAvailability } from './automation-captured-owner'

describe('automationActionAvailability', () => {
  it('allows editing and saving a missing-project orphan to reassign its target', () => {
    const captured = {
      owner: null,
      authority: { kind: 'desktop' } as const,
      selector: { kind: 'orphan' as const, issue: AUTOMATION_ORPHAN_ISSUES.projectMissing }
    }

    expect(automationActionAvailability(captured, 'edit').kind).toBe('orphan-fenced')
    expect(automationActionAvailability(captured, 'save').kind).toBe('orphan-fenced')
    expect(automationActionAvailability(captured, 'run').kind).toBe('blocked')
    expect(
      automationActionAvailability({ owner: null, selector: captured.selector }, 'edit').kind
    ).toBe('blocked')
  })

  it('does not make unrelated orphan records editable', () => {
    const captured = {
      owner: null,
      authority: { kind: 'desktop' } as const,
      selector: { kind: 'orphan' as const, issue: AUTOMATION_ORPHAN_ISSUES.targetMissing }
    }

    expect(automationActionAvailability(captured, 'edit').kind).toBe('blocked')
  })
})
