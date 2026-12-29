import { reportCliError } from '../output/cli-error'
import { dispatch } from './dispatch'

/** A command whose trailing arguments are forwarded verbatim, always to this computer's Orca. */
export async function runVerbatimCommand(
  commandPath: string[],
  argv: string[],
  cwd: string
): Promise<void> {
  try {
    const { RuntimeClient } = await import('../runtime/client.js')
    const client = new RuntimeClient(undefined, undefined, null, null)
    await dispatch(commandPath, { flags: new Map(), client, cwd, json: false, rawArgs: argv })
  } catch (error) {
    reportCliError(error, false, { commandPath })
    process.exitCode = 1
  }
}
