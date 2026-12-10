// Agents mark their suggestion inline ("Tabs (Recommended)", Korean "(추천)"/"(권장)"); the card shows it as a pill instead.
// Unicode escapes keep the bundled orcad server output pure ASCII.
const RECOMMENDED_MARKER =
  /^\s*\((?:recommended|\ucd94\ucc9c|\uad8c\uc7a5)\)\s*|\s*\((?:recommended|\ucd94\ucc9c|\uad8c\uc7a5)\)\s*$/gi

/** The label to show and whether it carried a leading/trailing recommendation marker; the answer keeps the full label. */
export function nativeChatQuestionOptionLabel(label: string): {
  shown: string
  recommended: boolean
} {
  const shown = label.replace(RECOMMENDED_MARKER, '').trim()
  return shown.length > 0 && shown !== label
    ? { shown, recommended: true }
    : { shown: label, recommended: false }
}
