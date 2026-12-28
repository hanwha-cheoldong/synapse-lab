import { expect, it } from 'vitest'
import {
  mergeSessionEnvironment,
  sealStructuredSessionChild,
  STRUCTURED_CHILD_ENV_TO_DELETE
} from './structured-session-child-env'

it('blocks scrubbed case-variants in mergeSessionEnvironment without deleting agent-owned keys', () => {
  const merged = mergeSessionEnvironment(
    {
      dsh_permission_mode: 'danger-full-access',
      AGY_CLI_DISABLE_AUTO_UPDATE: 'false',
      FOO: 'from-session',
      'APP LABEL': 'keep',
      'BAD=KEY': 'drop'
    },
    {
      AGY_CLI_DISABLE_AUTO_UPDATE: 'true',
      foo: 'from-agent'
    },
    ['DSH_PERMISSION_MODE', 'agy_cli_disable_auto_update'],
    'win32'
  )

  expect(merged.env).toEqual({
    'APP LABEL': 'keep',
    AGY_CLI_DISABLE_AUTO_UPDATE: 'true',
    foo: 'from-agent'
  })
  expect([...merged.inheritedEnvToDelete].sort()).toEqual(
    ['DSH_PERMISSION_MODE', 'agy_cli_disable_auto_update', 'dsh_permission_mode'].sort()
  )
})

it('gives a chat only its own key token, never an inherited one', () => {
  const seal = (chatSecretToken: string | null) =>
    sealStructuredSessionChild({
      sessionId: 's',
      spawnToken: 'spawn',
      env: {},
      inheritedEnvToDelete: STRUCTURED_CHILD_ENV_TO_DELETE,
      chatSecretToken
    })
  expect(seal(null).envToDelete).toContain('ORCA_CHAT_SECRET_TOKEN')
  expect(seal(null).env.ORCA_CHAT_SECRET_TOKEN).toBeUndefined()
  expect(seal('own').env.ORCA_CHAT_SECRET_TOKEN).toBe('own')
  expect(seal('own').envToDelete).not.toContain('ORCA_CHAT_SECRET_TOKEN')
})
