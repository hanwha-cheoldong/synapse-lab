// Shared wording rules for upstream merges: user-facing "Orca" becomes "Synapse Lab" and "bot" becomes "CoBot".
const KOREAN_PARTICLES = { 가: '이', 는: '은', 를: '을', 와: '과' }

/** English copy: keeps "Orca Cloud", @Orca handles and names glued to paths or identifiers. */
export function brandEnglish(text) {
  return text
    .replace(/\b([Aa])n Orca\b(?! Cloud)/g, '$1 Synapse Lab')
    .replace(/(?<![@\w/.-])Orca\b(?! Cloud)(?![.-]\w)/g, 'Synapse Lab')
}

/** Korean copy: also swaps the particle after the name, since "Lab" ends in a consonant. */
export function brandKorean(text) {
  return text
    .replace(
      /Orca(?! Cloud)(가|는|를|와)(?![가-힣])/g,
      (_, p) => `Synapse Lab${KOREAN_PARTICLES[p]}`
    )
    .replace(/Orca로(?![가-힣])/g, 'Synapse Lab으로')
    .replace(/Orca(?! Cloud)/g, 'Synapse Lab')
}

export function cobotEnglish(text) {
  const edge = (word) => new RegExp(`(?<![.\\w:/-])${word}\\b(?![\\w:/-])(?!\\.\\w)`, 'g')
  return text
    .replace(edge('bots'), 'CoBots')
    .replace(edge('bot'), 'CoBot')
    .replace(edge('Bots'), 'CoBots')
    .replace(edge('Bot'), 'CoBot')
}

export function cobotKorean(text) {
  return text.replace(/(?<!코)봇/g, '코봇')
}

export const hasHangul = (text) => /[\uac00-\ud7a3]/.test(text)
export const countOrca = (text) =>
  typeof text === 'string' ? (text.match(/\bOrca\b/g)?.length ?? 0) : 0
