/** Proves a request's process came from the chat's own agent, by the parents of its socket peer. */
import { runProcess } from '@orca/process-host'
import {
  darwinSocketOwnerHelperAvailable,
  darwinSocketOwnerHelperPath
} from '../browser/network/tunnels/darwin-socket-owner-helper'

export type CallerStamp = { pid: number; startSec: number }
export type AgentProcess = { pid: number; processStartTimeMs: number | null }
/** The request connection's descriptor; null once closed, or where it isn't a local socket. */
export type CallerSocket = () => number | null

export type ChatSecretCallerProof = {
  available: () => Promise<boolean>
  /** One parent chain per process holding the other end of `fd`; empty when unknown. */
  chains: (fd: number) => Promise<CallerStamp[][]>
}

const LOOKUP_TIMEOUT_MS = 5_000
// The record's start time and the helper's differ by at most their rounding.
const START_TIME_SLACK_MS = 2_000

export function parseCallerChains(stdout: string): CallerStamp[][] {
  return stdout
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) =>
      line
        .trim()
        .split(' ')
        .map((stamp) => {
          const [pid, startSec] = stamp.split(':').map(Number)
          return { pid, startSec }
        })
    )
}

/** Every holder of the connection must descend from one of the agents; unknown is never yes. */
export function isFromAgentProcess(
  chains: readonly (readonly CallerStamp[])[],
  agents: readonly AgentProcess[]
): boolean {
  const isAgent = ({ pid, startSec }: CallerStamp): boolean =>
    agents.some(
      (agent) =>
        agent.pid === pid &&
        // Without a start time a reused pid would pass.
        agent.processStartTimeMs !== null &&
        Math.abs(agent.processStartTimeMs - startSec * 1000) < START_TIME_SLACK_MS
    )
  return chains.length > 0 && chains.every((chain) => chain.some(isAgent))
}

export const darwinCallerProof: ChatSecretCallerProof = {
  available: darwinSocketOwnerHelperAvailable,
  chains: async (fd) => {
    const result = await runProcess({
      program: darwinSocketOwnerHelperPath(),
      args: ['--unix-peer', String(process.pid), String(fd)],
      timeoutMs: LOOKUP_TIMEOUT_MS
    })
    return result.timedOut || result.code !== 0 ? [] : parseCallerChains(result.stdout)
  }
}
