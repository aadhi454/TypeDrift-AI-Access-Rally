import {createFrameLoop} from './race'
import {lineDuration, transmission} from './operation'
import type {GameScene} from './scene'

// Only advance while the briefing is visible. Stop rendering once the radio signs off.
export function runBriefing(
  scene: GameScene | null,
  reduced: () => boolean,
  line: HTMLElement,
  skip: HTMLButtonElement,
  start: HTMLButtonElement,
  card: HTMLElement,
) {
  let elapsed = 0
  let previous: number | undefined
  let current = -1
  let ended = false
  const duration = transmission.length * lineDuration
  const loop = createFrameLoop(
    callback => requestAnimationFrame(callback),
    handle => cancelAnimationFrame(handle),
    time => {
      if (reduced()) return finish()
      if (previous !== undefined) elapsed += time - previous
      previous = time
      if (elapsed >= duration) return finish()
      const index = Math.floor(elapsed / lineDuration)
      if (current !== index) {
        current = index
        line.textContent = transmission[index]
      }
      card.style.setProperty('--transmission', String(elapsed / duration))
      scene?.briefing(elapsed / duration)
    },
  )
  function visibility() {
    previous = undefined
    if (document.hidden) loop.stop()
    else loop.start()
  }
  function escape(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.preventDefault()
      finish()
    }
  }
  function stop() {
    loop.stop()
    document.removeEventListener('visibilitychange', visibility)
    card.removeEventListener('keydown', escape)
    skip.removeEventListener('click', finish)
  }
  function finish() {
    if (ended) return
    ended = true
    stop()
    scene?.briefing(1)
    card.dataset.playing = 'false'
    line.textContent = 'Nova’s signs are offline. Compare each image with the draft, then type the text you can verify.'
    if (document.activeElement === skip) start.focus({preventScroll: true})
    skip.hidden = true
  }
  if (reduced()) finish()
  else {
    card.dataset.playing = 'true'
    line.textContent = transmission[0]
    document.addEventListener('visibilitychange', visibility)
    card.addEventListener('keydown', escape)
    skip.addEventListener('click', finish)
    visibility()
  }
  return {finish, stop}
}
