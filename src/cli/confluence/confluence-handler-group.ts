import type { HandlerGroup } from '../dispatch/handler-group-manifest'

export const CONFLUENCE_HANDLER_GROUP: HandlerGroup = {
  name: 'confluence',
  keys: [
    'confluence status',
    'confluence spaces',
    'confluence search',
    'confluence read',
    'confluence create',
    'confluence update'
  ],
  load: async () => (await import('./confluence.js')).CONFLUENCE_HANDLERS
}
