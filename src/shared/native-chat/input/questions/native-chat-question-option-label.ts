// Agents mark their suggestion inline ("Tabs (Recommended)", "(추천) 탭"); the card shows it as a pill instead.
const RECOMMENDED_MARKER =
  /^\s*\((?:recommended|추천|권장)\)\s*|\s*\((?:recommended|추천|권장)\)\s*$/gi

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
