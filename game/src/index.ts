import type {GameDeps, Settings} from '../../shared/types'

export function mountGame(root: HTMLElement, deps: GameDeps) {
  const label = document.createElement('p')
  label.textContent = 'MOCK game scaffold'
  root.append(label)
  function updateSettings(settings: Settings) {
    label.style.fontSize = settings.textScale + 'rem'
    label.style.color = settings.highContrast ? 'white' : ''
    label.style.backgroundColor = settings.highContrast ? 'black' : ''
  }
  updateSettings(deps.settings)
  return { destroy: () => label.remove(), updateSettings }
}
