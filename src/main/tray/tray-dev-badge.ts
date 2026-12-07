import { nativeImage, type NativeImage } from 'electron'

// Bottom-right DEV badge keeps the left glyph intact and leaves room for the top-right attention dot.
const DEV_BADGE_1X = {
  rows: ['##..###.#.#', '#.#.#...#.#', '#.#.##..#.#', '#.#.#...#.#', '##..###..#.'],
  offsetX: 11,
  offsetY: 8,
  clearMargin: 1
}

// Native @2x pixel art provides diagonal V strokes and a 2px transparent cutout against the right circle.
const DEV_BADGE_2X = {
  rows: [
    '####...#####.##...##',
    '#####..#####.##...##',
    '##..##.##....##...##',
    '##..##.##....##...##',
    '##..##.####..##...##',
    '##..##.####...##.##.',
    '##..##.##.....##.##.',
    '##..##.##......###..',
    '#####..#####...###..',
    '####...#####....#...'
  ],
  offsetX: 23,
  offsetY: 17,
  clearMargin: 2
}

/** Stamp template-black/alpha pixels so macOS and attention tint preserve the dev badge across themes; empty images stay unchanged. */
export function stampTrayDevBadge(base: NativeImage, scaleFactor = 1): NativeImage {
  const { width, height } = base.getSize()
  if (width <= 0 || height <= 0) {
    return base
  }

  const bitmap = Buffer.from(base.toBitmap({ scaleFactor }))
  const pixelWidth = width * scaleFactor
  const pixelHeight = height * scaleFactor
  const spec = scaleFactor >= 2 ? DEV_BADGE_2X : DEV_BADGE_1X
  const unitScale = scaleFactor >= 2 ? Math.max(1, Math.round(scaleFactor / 2)) : 1
  const clearMargin = spec.clearMargin * unitScale

  // Clear a transparent cutout around each glyph pixel so DEV stays legible over the right circle.
  for (let row = 0; row < spec.rows.length; row++) {
    const pattern = spec.rows[row]
    for (let col = 0; col < pattern.length; col++) {
      if (pattern[col] !== '#') {
        continue
      }
      const baseX = spec.offsetX * unitScale + col * unitScale
      const baseY = spec.offsetY * unitScale + row * unitScale
      for (let dy = -clearMargin; dy < unitScale + clearMargin; dy++) {
        for (let dx = -clearMargin; dx < unitScale + clearMargin; dx++) {
          const x = baseX + dx
          const y = baseY + dy
          if (x < 0 || x >= pixelWidth || y < 0 || y >= pixelHeight) {
            continue
          }
          const offset = (y * pixelWidth + x) * 4
          bitmap.fill(0x00, offset, offset + 4)
        }
      }
    }
  }

  for (let row = 0; row < spec.rows.length; row++) {
    const pattern = spec.rows[row]
    for (let col = 0; col < pattern.length; col++) {
      if (pattern[col] !== '#') {
        continue
      }
      for (let dy = 0; dy < unitScale; dy++) {
        for (let dx = 0; dx < unitScale; dx++) {
          const x = spec.offsetX * unitScale + col * unitScale + dx
          const y = spec.offsetY * unitScale + row * unitScale + dy
          if (x < 0 || x >= pixelWidth || y < 0 || y >= pixelHeight) {
            continue
          }
          const offset = (y * pixelWidth + x) * 4
          bitmap[offset] = 0x00
          bitmap[offset + 1] = 0x00
          bitmap[offset + 2] = 0x00
          bitmap[offset + 3] = 0xff
        }
      }
    }
  }

  return nativeImage.createFromBitmap(bitmap, { width: pixelWidth, height: pixelHeight })
}
