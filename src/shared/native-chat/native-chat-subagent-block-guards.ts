import type {
  NativeChatBackgroundTaskBlock,
  NativeChatBlock,
  NativeChatSubagentBlock,
  NativeChatSubagentGroupBlock
} from './native-chat-types'

export function isSubagentGroupBlock(
  block: NativeChatBlock
): block is NativeChatSubagentGroupBlock {
  return block.type === 'subagent-group'
}

export function isSubagentBlock(block: NativeChatBlock): block is NativeChatSubagentBlock {
  return block.type === 'subagent'
}

export function isBackgroundTaskBlock(
  block: NativeChatBlock
): block is NativeChatBackgroundTaskBlock {
  return block.type === 'background-task'
}
