// Multi-AI answers over RPC: the agents the owner may pick, each group's answers, and start, stop,
// retry and pick. The host holds the answers to reads; clients only ask and show.
import {
  BotMultiAnswerAct,
  BotMultiAnswerCancel,
  BotMultiAnswerStart,
  BotMultiAnswerState
} from '../../../../shared/rpc-contract/bots-multi-answer-params'
import {
  multiAnswerAgentSupported,
  type MultiAnswerState
} from '../../../../shared/bots/bot-multi-answer'
import type { OrcaRuntimeService } from '../../orca-runtime'
import { BotMultiAnswerRunner, MultiAnswerRefusal } from '../../../bots/bot-multi-answer-runner'
import {
  createMultiAnswerStore,
  type BotMultiAnswerStore
} from '../../../bots/bot-multi-answer-store'
import { getProfileUserDataPath } from '../../../orca-profiles/profile-storage-paths'
import { hostBotAgentChoices } from './bots/roster/agent-choices'
import { defineMethod, InvalidArgumentError, type RpcContext } from '../core'

const stores = new WeakMap<object, BotMultiAnswerStore>()
const runners = new WeakMap<object, BotMultiAnswerRunner>()

function storeOf(runtime: OrcaRuntimeService): BotMultiAnswerStore {
  let store = stores.get(runtime)
  if (!store) {
    store = createMultiAnswerStore(runtime.lookAround, getProfileUserDataPath)
    stores.set(runtime, store)
  }
  return store
}

async function readyRunnerOf(runtime: OrcaRuntimeService): Promise<BotMultiAnswerRunner> {
  await storeOf(runtime).ready
  return runnerOf(runtime)
}

function runnerOf(runtime: OrcaRuntimeService): BotMultiAnswerRunner {
  let runner = runners.get(runtime)
  if (!runner) {
    runner = new BotMultiAnswerRunner(runtime, storeOf(runtime))
    runners.set(runtime, runner)
  }
  return runner
}

function ownBot(context: RpcContext, botId: string): void {
  context.runtime.bots.assertEnabled()
  if (!context.runtime.bots.list().some((bot) => bot.id === botId)) {
    throw new InvalidArgumentError('bot_not_found')
  }
}

async function guarded<T>(work: () => Promise<T> | T): Promise<T> {
  try {
    return await work()
  } catch (error) {
    if (error instanceof MultiAnswerRefusal) {
      throw new InvalidArgumentError(error.message)
    }
    throw error
  }
}

async function readState(botId: string, context: RpcContext): Promise<MultiAnswerState> {
  ownBot(context, botId)
  const { runtime } = context
  await storeOf(runtime).ready
  runnerOf(runtime).settleOrphans(botId)
  const choices = await hostBotAgentChoices(runtime)
  return {
    eligible: true,
    agents: choices.newChatAgents.map((entry) =>
      !multiAnswerAgentSupported(entry.agent)
        ? { agent: entry.agent, selectable: false, reason: 'unsupported' as const }
        : entry.unavailable
          ? { agent: entry.agent, selectable: false, reason: 'unavailable' as const }
          : { agent: entry.agent, selectable: true }
    ),
    lastAgents: storeOf(runtime).lastAgentsOf(botId),
    groups: storeOf(runtime).list(botId)
  }
}

export const BOT_MULTI_ANSWER_METHODS = [
  defineMethod({
    name: 'bots.multiAnswer.state',
    permission: 'workspace',
    share: 'not-shared',
    callers: { phone: 'refused', teammate: 'refused' },
    params: BotMultiAnswerState,
    handler: (params, context) => readState(params.botId, context)
  }),
  defineMethod({
    name: 'bots.multiAnswer.start',
    permission: 'workspace',
    share: 'not-shared',
    callers: { phone: 'refused', teammate: 'refused' },
    params: BotMultiAnswerStart,
    handler: (params, context) =>
      guarded(async () => {
        ownBot(context, params.botId)
        const group = await (
          await readyRunnerOf(context.runtime)
        ).start({
          botId: params.botId,
          chatSessionId: params.chatSessionId,
          question: params.question,
          history: params.history ?? '',
          agents: params.agents
        })
        return { group }
      })
  }),
  defineMethod({
    name: 'bots.multiAnswer.stop',
    permission: 'workspace',
    share: 'not-shared',
    callers: { phone: 'refused', teammate: 'refused' },
    params: BotMultiAnswerAct,
    handler: async (params, context) => {
      ownBot(context, params.botId)
      ;(await readyRunnerOf(context.runtime)).stop(params.groupId, params.agent)
      return { stopped: true }
    }
  }),
  defineMethod({
    name: 'bots.multiAnswer.retry',
    permission: 'workspace',
    share: 'not-shared',
    callers: { phone: 'refused', teammate: 'refused' },
    params: BotMultiAnswerAct,
    handler: (params, context) =>
      guarded(async () => {
        ownBot(context, params.botId)
        await (
          await readyRunnerOf(context.runtime)
        ).retry(params.groupId, params.agent, params.history ?? '')
        return { retried: true }
      })
  }),
  defineMethod({
    name: 'bots.multiAnswer.pick',
    permission: 'workspace',
    share: 'not-shared',
    callers: { phone: 'refused', teammate: 'refused' },
    params: BotMultiAnswerAct,
    handler: (params, context) =>
      guarded(async () => {
        ownBot(context, params.botId)
        return {
          group: await (await readyRunnerOf(context.runtime)).pick(params.groupId, params.agent)
        }
      })
  }),
  defineMethod({
    name: 'bots.multiAnswer.cancel',
    permission: 'workspace',
    share: 'not-shared',
    callers: { phone: 'refused', teammate: 'refused' },
    params: BotMultiAnswerCancel,
    handler: async (params, context) => {
      ownBot(context, params.botId)
      ;(await readyRunnerOf(context.runtime)).cancel(params.groupId)
      return { cancelled: true }
    }
  })
] as const
