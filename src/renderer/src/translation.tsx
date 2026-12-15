import './assets/main.css'

import { StrictMode } from 'react'
import { TranslationResultRoot } from './components/markdown-translate/TranslationResultRoot'
import { getOrCreateRendererRoot } from './app-shell/startup/react-renderer-root'

// Follow the OS appearance; this window has no settings store to read the app theme from.
const colorScheme = window.matchMedia('(prefers-color-scheme: dark)')
const applyScheme = (): void => {
  document.documentElement.classList.toggle('dark', colorScheme.matches)
}
applyScheme()
colorScheme.addEventListener('change', applyScheme)

const rootElement = document.getElementById('root')
if (!rootElement) {
  throw new Error('Translation result root element not found.')
}
getOrCreateRendererRoot(rootElement).render(
  <StrictMode>
    <TranslationResultRoot />
  </StrictMode>
)
