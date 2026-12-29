import { z } from 'zod'
import { lazyZodSchema } from '../../schema/lazy-zod-schema'
import {
  OptionalFiniteNumber,
  OptionalPlainString,
  OptionalString,
  requiredString
} from '../rpc-param-primitives'

export const ConfluenceConnectParams = lazyZodSchema(() => {
  const baseUrl = requiredString('Confluence server URL is required').pipe(z.string().max(4_096))
  const caFile = OptionalPlainString
  return z.discriminatedUnion('authMode', [
    z.object({
      baseUrl,
      authMode: z.literal('token'),
      accessToken: requiredString('Personal access token is required').pipe(z.string().max(4_096)),
      caFile
    }),
    z.object({
      baseUrl,
      authMode: z.literal('basic'),
      username: requiredString('Username is required').pipe(z.string().max(512)),
      password: requiredString('Password is required').pipe(z.string().max(4_096)),
      caFile
    })
  ])
})

export const ConfluenceSpacesParams = lazyZodSchema(() =>
  z
    .object({
      limit: OptionalFiniteNumber,
      start: OptionalFiniteNumber,
      type: z.enum(['global', 'personal']).optional()
    })
    .optional()
)

export const ConfluenceSearchParams = lazyZodSchema(() =>
  z.object({
    cql: OptionalString,
    query: OptionalString,
    spaceKey: OptionalString,
    limit: OptionalFiniteNumber,
    start: OptionalFiniteNumber
  })
)

export const ConfluenceReadParams = lazyZodSchema(() =>
  z.object({
    pageId: requiredString('Page ID is required'),
    maxChars: OptionalFiniteNumber,
    includeStorage: z.boolean().optional()
  })
)

export const ConfluenceCreateParams = lazyZodSchema(() =>
  z.object({
    spaceKey: requiredString('Space key is required'),
    title: requiredString('Title is required'),
    body: z.string(),
    representation: z.enum(['text', 'storage']).optional(),
    parentPageId: OptionalString,
    confirm: z.boolean().optional()
  })
)

export const ConfluenceUpdateParams = lazyZodSchema(() =>
  z.object({
    pageId: requiredString('Page ID is required'),
    title: OptionalString,
    body: z.string(),
    representation: z.enum(['text', 'storage']).optional(),
    expectedVersion: OptionalFiniteNumber,
    minorEdit: z.boolean().optional(),
    confirm: z.boolean().optional()
  })
)
