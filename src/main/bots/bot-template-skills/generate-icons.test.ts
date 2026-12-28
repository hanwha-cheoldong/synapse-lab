import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { botTemplateSkillFiles } from '../bot-template-skill-text'

// sha256 of each file at https://github.com/sergiobanhos/generate-icons commit e407e6d28d8a6f4c4a81f31da6c7bc18380e7712.
const UPSTREAM_SHA256: Record<string, string> = {
  'SKILL.md': 'ca1d15cda7f909351578e717520771333bc0dd07ee54b952544d6a6d379f154b',
  LICENSE: 'fe42d2eab57af308a886b5b9bba994953caef96a8a36dd0c64d31049816703a7',
  'assets/style-gallery.html': 'cf3d897802016eaea7cf3fdbcc44c18a4548d9236cd4764f737c047aafe9032b',
  'assets/style-starters/app-icon-glossy.json':
    '0d89274de9ba9fba4d48cfd3077409b8b999c5e0ced32ebda90f6d21b3837c64',
  'assets/style-starters/duotone-filled.json':
    '04d1a3d75a778cb12d4829ef5d85a7255cab068b3dea549dfc8ce22375e3e0b7',
  'assets/style-starters/flat-color.json':
    '8d8daf54636714696b6e6b7ff0a6abef2c92f9d8fe3c141a4b3aabf2ca41a277',
  'assets/style-starters/hand-drawn.json':
    '9be99372a258a199460bee79d4008bf1d60a7b7b5a7b08a85e6e7512b8aa742d',
  'assets/style-starters/outline.json':
    'aa451c7b73458a4ae2e20588173589b73516f9e1c3b456297cb029e32011d712',
  'assets/style-starters/pixel.json':
    '5d008830d9a1948d2c140550604ae2e78e4791046c921d92723a60da06cbe7eb',
  'assets/style-starters/soft-3d-gradient.json':
    '46c493db579c491208772c9fa00503dba612985787ba9934b1d6759f8081b485',
  'assets/style-starters/solid.json':
    'bf6734e9355c3bb6b2787b1b103e56eb0e7ec2e5eb0a07cff9b6625d512df3a0',
  'references/accessibility.md': '5bc742d1c6026a324d3732cdaa3192ffa0055a9ccfd8e4b5ba8c5f314b675d31',
  'references/combining-styles.md':
    '7ede2de8aa334c3e0e63c5fd9c2ea5926eb8488226789b4d6c5a21e9b9276482',
  'references/drawing-guide.md': 'd251527cfe954e13c44621f406b84e906e1652283e134b56ce5914af035ad73d',
  'references/integration.md': '62ac5518c24283c14858045b32789f7f6365a6091904e35f643abfe3c6c4c2cc',
  'references/interview.md': '21fbc99f54746df6e0de1e098e95188e12ac02475e9d51b3843ec46e528b77c7',
  'references/licensing.md': '2eece2e71dc867b9d7a87e980210748f27de4767c51bb7a642771be5c7743a5c',
  'references/source-format.md': '2296a5562a7a1182aaa8e902393edd33f6386908852660b420f3df7d07764b23',
  'references/style-detection.md':
    'e35861bf1ec5fb3234da554e1b5bd56b2d8175d652d0ea1f4259ac5838dbead9',
  'references/styles/app-icon-glossy.md':
    '94300c5cb198102c8074c5cd4b234fc23e686f518621ac0f694ae3b576f83cd0',
  'references/styles/duotone-filled.md':
    'a0dfb2a689fda418c0ebe242a5b5e167a76217d17019ffc374ca82a03b8242b7',
  'references/styles/flat-color.md':
    'a443cbc31159db0172c4945034ff994f994aad38ef76d94a4bffd19ebfdb9610',
  'references/styles/hand-drawn.md':
    '9df50f8702586c51ff502c91bf4f6b533245876960d00383daf1fe0d600df429',
  'references/styles/outline.md':
    '225baddf13b143496025610b432e702e3cd559e8ab82e738de0670ac41f9c911',
  'references/styles/pixel.md': '5d276f82afe30928cb8dcc3c6a0f16ea2b3be439a177287fe6dde0504e2e7888',
  'references/styles/soft-3d-gradient.md':
    'e193078cd0bbb858199a6daa8e56c1ef22fe0e662239d3b2c0974cb03a4b7ea6',
  'references/styles/solid.md': '8758ec06871ec0fb2036e6cc5ccdfeabd3448f757295dde4c92a7a2074bc3425',
  'references/third-party-marks.md':
    '4716d66f8c6baed3164dbba6abd9495294247a8a734de5c3649e111fc5000e9d',
  'scripts/build.py': '7a536298acb8321172953cee62bcb2245d854b96ab8ae58ca49a0362a2a3e808',
  'scripts/export_reference_icons.py':
    'e90cab41f5d4db086943efe529cf0a3e397d6946023a82099220c1efe81947e7',
  'scripts/iconlib.py': 'a96615b0cf2125f4718281b48610bea30353f56d6b49308c6913acf9b610798e',
  'scripts/inventory.py': '825eeb1fae9ae969f6eaf16d1849946675fb9eebf527bbaa642bb0d85698346b',
  'scripts/scan_design_system.py':
    'fedd9bfc8184de07c5b2d15bfebd3ea4a3e5a86f05d2651757dcc4e322384383',
  'scripts/validate.py': 'ba2d5bfe72032c8a8f602f6449a97fcf58cbe0234380bb40da4d68418d8bb87d'
}

const UPSTREAM_DESCRIPTION =
  'description: Generates a complete, original icon library that matches your project\'s design system. It reads the project\'s tokens, theme, fonts and the icons already in use, derives a style sheet (grid, stroke or fill, tones, radius, states, palette), proves it with a small sample next to the real UI, then draws every icon by hand as SVG and ships framework components (React, Vue, Svelte, React Native or plain SVG), standalone SVGs, a sprite, a self-contained review catalog and a README, all validated. Use it whenever someone wants custom icons, an icon set or icon pack, icons that match their brand or design system, to replace emoji or generic placeholder icons, product-specific icons (menu, product types, statuses, empty states, landing page), or types /generate-icons, even if they never say "library". Also covers duotone, outline, solid, 3D gradient, app-icon, flat, pixel and hand-drawn styles for projects with no design system yet.'
const EXAMPLES_ROW =
  '| `examples/` | A finished 12-icon library in two styles, built for React. |\n'

describe('generate-icons skill', () => {
  it('installs upstream bytes, changing only the description, bot rules and examples row', () => {
    const installed = Object.fromEntries(
      botTemplateSkillFiles('generate-icons').map((file) => [file.path, file.text])
    )
    installed['SKILL.md'] = installed['SKILL.md']
      .replace(/## Rules for this bot\n[\s\S]*?(?=Build an icon library)/, '')
      .replace(/^description: .*$/m, () => UPSTREAM_DESCRIPTION)
      .replace(/(\| `assets\/style-gallery\.html` \|.*\n)/, (row) => row + EXAMPLES_ROW)
    const hashes = Object.fromEntries(
      Object.entries(installed).map(([path, text]) => [
        path,
        createHash('sha256').update(text).digest('hex')
      ])
    )
    expect(hashes).toEqual(UPSTREAM_SHA256)
  })
})
