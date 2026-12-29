import type { CommandSpec } from '../discovery/command-spec'
import { CLI_GLOBAL_FLAGS as GLOBAL_FLAGS } from '../../shared/cli/cli-argument-boundary'

export const SECRET_COMMAND_SPECS: CommandSpec[] = [
  {
    path: ['secret', 'run'],
    argumentMode: 'passthrough',
    summary: 'Run one command with keys the user stored for this chat',
    usage: 'orca secret run --name <NAME> [--name <NAME>...] -- <command> [args...]',
    allowedFlags: [...GLOBAL_FLAGS],
    notes: [
      'Each key is an environment variable of that name, inside this command only.',
      'Never print a value or place it in a command argument; pass it through stdin or curl --variable.',
      'The first use of a key asks the user to allow it in the chat.'
    ],
    examples: [
      'orca secret run --name API_KEY -- sh -c \'printf "Authorization: Bearer %s" "$API_KEY" | curl -H @- <url>\''
    ],
    // Orca's guidance names it to the agent when a key is stored; nothing to browse.
    hidden: true
  }
]
