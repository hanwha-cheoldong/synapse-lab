import { describe, expect, it } from 'vitest'
import {
  ACTIVITY_STEP_LEFT_OUT,
  connectorTurnActivityLine,
  connectorTurnActivityStepTitle,
  connectorTurnCommand
} from './connector-turn-activity-line'
import { describeToolInput } from '../native-chat/tools/native-chat-tool-summary'

const INVENTED_USER = 'morgan'

describe('connectorTurnActivityLine', () => {
  const lineFor = (name: string, input: Record<string, unknown>) =>
    connectorTurnActivityLine(name, describeToolInput(input), connectorTurnCommand(name, input))
      ?.text

  it.each([
    ['its description', 'Checking the open reports', 'Checking the open reports'],
    ['no description', undefined, 'Running a command'],
    ['a blank description', ' \n ', 'Running a command'],
    ['the command as its description', 'example-tool  --list reports', 'Running a command'],
    ['the command in markup', '`example-tool --list reports`', 'Running a command'],
    ['a secret', 'Sign in with API_KEY=sk-1234567890abcdef', 'Running a command'],
    ['a secret on a later line', 'Sign in\npassword: example-pass', 'Running a command'],
    ['a local path', 'Reading /Users/morgan/notes/plan.md', 'Reading plan.md'],
    [
      'several lines',
      'Checking the reports\n\n- then\r\nthe totals',
      'Checking the reports - then the totals'
    ],
    ['a channel mention', 'Tell @channel and @morgan', 'Tell channel and morgan'],
    ['a Slack mention', 'Tell <!channel> and <@U0EXAMPLE>', 'Tell !channel and U0EXAMPLE'],
    ['an email address', 'Mail person@example.com', 'Mail person@example.com'],
    ['other markup', 'Check `a_b` and **c** < 5', 'Check `a_b` and **c** < 5'],
    ['a hidden character', 'Check\u202e the reports', 'Check the reports']
  ])('shows a command as %s', (_case, description, expected) => {
    const command = 'example-tool --list reports'
    expect(lineFor('Bash', { command, description })).toBe(expected)
  })

  it("does not take an agent's words for Synapse Lab's own", () => {
    const input = { command: 'ls', description: 'Running a command' }
    const command = connectorTurnCommand('Bash', input)
    expect(connectorTurnActivityLine('Bash', undefined, command)).toEqual({
      text: 'Running a command'
    })
    expect(connectorTurnActivityLine('Bash', undefined, {})).toEqual({
      text: 'Running a command',
      own: { line: 'Running a command' }
    })
  })

  it('hides a long command with a path repeated as its description', () => {
    const command = `example-tool --file /Users/morgan/${'notes/'.repeat(12)}plan.md --list reports`
    expect(lineFor('Bash', { command, description: command })).toBe('Running a command')
  })

  it('clips a long description to the plan step limit', () => {
    const line = lineFor('Bash', { command: 'ls', description: 'Check the report '.repeat(40) })!
    expect(line).toMatch(/^Check the report Check .*…$/)
    expect(line.length).toBeGreaterThan(110)
    expect(line.length).toBeLessThanOrEqual(120)
  })

  it.each([
    // Agents that describe a command.
    ['run_terminal_command', { command: 'make all', description: 'Build it' }, 'Build it'],
    ['bash', { command: 'make all', description: 'Build it' }, 'Build it'],
    ['run_shell_command', { command: 'make all', description: 'Build it' }, 'Build it'],
    // Agents that title the call with its command.
    ['`make all`', { command: 'make all', description: 'Build it' }, 'Build it'],
    ['make', { command: 'make' }, 'Running a command'],
    // Codex says why it needs approval, not what a command is for.
    ['shell', { command: 'make all', justification: 'May I build?' }, 'Running a command'],
    ['exec_command', { cmd: 'make all' }, 'Running a command'],
    // Codex names a call by what its command does; only a target of its own is shown.
    ['list', { command: 'ls -la private' }, 'Running a command'],
    ['read', { command: 'cat src/a.ts', path: 'src/a.ts' }, 'Reading src/a.ts'],
    ['search', { command: 'rg example', query: 'example' }, 'Searching'],
    // Not a shell line.
    ['Monitor', { command: 'make all', description: 'Watch it' }, 'Using Monitor'],
    ['mcp__My Server__run', { command: 'make all' }, 'Using My Server (run)']
  ])('never shows the command of %s %j', (name, input, expected) => {
    expect(lineFor(name, input)).toBe(expected)
  })

  it.each([
    null,
    {},
    { cwd: '/repo' },
    { args: ['--user', 'morgan'] },
    { CommandLine: 'example-tool --user morgan' }
  ])('never shows a command used as the title, whatever the input (%j)', (input) => {
    for (const title of [
      'example-tool --user morgan',
      '`example-tool --user morgan`',
      './example-tool',
      '/opt/bin/example-tool'
    ]) {
      const line = connectorTurnActivityLine(
        title,
        describeToolInput(input) || undefined,
        connectorTurnCommand(title, input)
      )?.text
      expect(line).toBe('Using a tool')
    }
  })

  it.each([
    ['/Users/morgan/bin/my-tool', undefined, 'Using a tool'],
    ['C:\\Users\\morgan\\bin\\lint.exe', undefined, 'Using a tool'],
    ['/Users/morgan', undefined, 'Using a tool'],
    ['API_KEY=sk-1234567890abcdef', undefined, 'Using a tool'],
    ['mcp__/Users/morgan/srv__run_check', undefined, 'Using srv (run check)'],
    ['mcp__API_KEY=sk-1234567890abcdef__run', undefined, 'Using a tool'],
    ['constructor', 'demo.ts', 'Using constructor']
  ])(
    'shortens local paths and hides secrets in tool names (%s)',
    (toolName, toolInput, expected) => {
      const line = connectorTurnActivityLine(toolName, toolInput)?.text
      expect(line).toBe(expected)
      expect(line).not.toContain(INVENTED_USER)
    }
  )

  it.each([
    ['view_file', { file_path: 'src/a.ts' }, 'Reading src/a.ts'],
    ['list_dir', { directory: 'src/connectors' }, 'Listing src/connectors'],
    [
      'list_dir',
      { variant: 'ListDir', target_directory: 'src/connectors' },
      'Listing src/connectors'
    ],
    ['list_directory', { path: 'src/connectors' }, 'Listing src/connectors'],
    ['read_url_content', { url: 'https://example.com/docs' }, 'Reading https://example.com/docs'],
    ['write_to_file', { file_path: 'src/new.ts' }, 'Writing src/new.ts'],
    ['edit_file', { file_path: 'src/a.ts' }, 'Editing src/a.ts'],
    ['replace_file_content', { file_path: 'src/a.ts' }, 'Editing src/a.ts'],
    ['multi_replace_file_content', { file_path: 'src/a.ts' }, 'Editing src/a.ts'],
    ['search_replace', { file_path: 'src/a.ts' }, 'Editing src/a.ts']
  ])('formats %s %j with a plain reader verb', (name, input, expected) => {
    expect(lineFor(name, input)).toBe(expected)
  })

  it.each([
    ['write_to_file', { content: 'private notes' }, 'Using write_to_file'],
    ['edit_file', [{ content: 'private notes' }], 'Using edit_file'],
    ['Read', { file_path: '[id].tsx' }, 'Reading [id].tsx']
  ])('never shows the raw input of %s %j', (name, input, expected) => {
    expect(connectorTurnActivityLine(name, describeToolInput(input))?.text).toBe(expected)
  })
})

describe('connectorTurnActivityStepTitle', () => {
  it('still hides steps that look like secrets', () => {
    expect(connectorTurnActivityStepTitle('Set API_KEY=sk-1234567890abcdef')).toBe(
      ACTIVITY_STEP_LEFT_OUT
    )
  })
})
