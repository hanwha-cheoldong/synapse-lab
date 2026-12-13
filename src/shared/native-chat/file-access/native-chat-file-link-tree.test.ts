import { expect, it } from 'vitest'
import { linkNativeChatFilePaths } from './native-chat-file-link-tree'
import { createNativeChatFileHref } from './native-chat-href-routing'

it('links literal inline-code paths with an unmatched closing parenthesis when host-confirmed', () => {
  const tree = {
    type: 'paragraph',
    children: [
      { type: 'inlineCode', value: 'src/foo)bar.ts' },
      { type: 'inlineCode', value: 'src/missing)bar.ts' }
    ]
  }
  linkNativeChatFilePaths(tree, (link) => link.pathText === 'src/foo)bar.ts')
  expect(tree.children).toEqual([
    {
      type: 'link',
      url: '#orca-native-chat-file=src%2Ffoo)bar.ts',
      data: { nativeChatDetectedPath: true },
      children: [{ type: 'inlineCode', value: 'src/foo)bar.ts' }]
    },
    { type: 'inlineCode', value: 'src/missing)bar.ts' }
  ])
})

it('lets a #L<n>C<n> fragment replace the line in a Markdown link path', () => {
  const link = { type: 'link', url: 'src/a.ts:10#L20C5', children: [{ type: 'text', value: 'a' }] }
  linkNativeChatFilePaths({ type: 'paragraph', children: [link] }, () => true)
  expect(link.url).toBe(createNativeChatFileHref('src/a.ts:20:5'))
})

it('unwraps explicit Markdown file links whose target does not exist on disk', () => {
  const tree = {
    type: 'paragraph',
    children: [
      {
        type: 'link',
        url: 'file:///tmp/sl-issue-body.md',
        children: [{ type: 'text', value: 'sl-issue-body.md' }]
      },
      {
        type: 'link',
        url: '/tmp/deleted-note.md',
        children: [{ type: 'inlineCode', value: '/tmp/deleted-note.md' }]
      },
      {
        type: 'link',
        url: 'src/existing.md',
        children: [{ type: 'text', value: 'existing.md' }]
      },
      {
        type: 'link',
        url: 'https://example.com/guide',
        children: [{ type: 'text', value: 'guide' }]
      }
    ]
  }
  linkNativeChatFilePaths(tree, (link) => link.pathText === 'src/existing.md')
  expect(tree.children).toEqual([
    { type: 'text', value: 'sl-issue-body.md' },
    { type: 'inlineCode', value: '/tmp/deleted-note.md' },
    {
      type: 'link',
      url: createNativeChatFileHref('src/existing.md'),
      data: {
        nativeChatAuthoredUrl: 'src/existing.md'
      },
      children: [{ type: 'text', value: 'existing.md' }]
    },
    {
      type: 'link',
      url: 'https://example.com/guide',
      children: [{ type: 'text', value: 'guide' }]
    }
  ])
})
