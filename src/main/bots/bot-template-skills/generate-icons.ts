// sergiobanhos/generate-icons (MIT, LICENSE inside the JSON) at e407e6d2: upstream bytes except SKILL.md.
// A JSON module because both the Vite and the orcad esbuild bundles inline it without a loader.
import files from './generate-icons-files.json'

const { 'SKILL.md': skill, ...extras } = files

export const SKILL = skill
export const SKILL_FILES: Readonly<Record<string, string>> = extras
