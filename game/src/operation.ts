import type {Mission} from '../../shared/types'

export const transmission = [
  'Access Driver, do you copy? This is Iona at Nova Dispatch.',
  'The network is down. Our signs are trapped in images. Riders need text their devices can read aloud.',
  'AI can draft the words. One wrong digit can send a family to the wrong gate.',
  'Check each sign and type what you see. Let’s get everyone home.',
]
export const lineDuration = 4500

const messages = new Map([
  ['metro', {
    task: 'The last train is boarding. Riders using audio directions need the right gate.',
    restored: 'Metro access restored. Riders can hear which gate to use.',
  }],
  ['bend', {
    task: 'The night bus is coming up on the bend. Its driver needs the lane instruction.',
    restored: 'Waterfront access restored. The night bus has its lane instruction.',
  }],
  ['bridge', {
    task: 'A driver on the far side of the bridge needs the road name and number to get home.',
    restored: 'Bridge access restored. The road is back on the map.',
  }],
])

export function assignment(id: string) {
  return messages.get(id)?.task ?? 'Check the source before passing the information on.'
}

export function confirmation(id: string) {
  return messages.get(id)?.restored ?? 'Information verified. Access restored.'
}

export function fullyRestored(total: number, verified: number, unscored: boolean) {
  return total > 0 && verified === total && !unscored
}

// Index by position, not count. Skipping an unknown scan must leave a gap.
export function missionStrip(missions: Mission[], verified: ReadonlySet<number>, current: number) {
  const strip = document.createElement('ol')
  strip.className = 'nova-route'
  strip.setAttribute('aria-label', `Nova access · ${verified.size} of ${missions.length} verified`)
  missions.forEach((mission, index) => {
    const stop = document.createElement('li')
    const done = verified.has(index)
    const marker = document.createElement('b')
    marker.textContent = done ? '✓' : String(index + 1).padStart(2, '0')
    marker.setAttribute('aria-hidden', 'true')
    stop.append(marker, mission.title)
    stop.dataset.done = String(done)
    if (index === current) stop.setAttribute('aria-current', 'step')
    stop.setAttribute('aria-label', mission.title + (done ? ', verified' : ', unverified'))
    strip.append(stop)
  })
  return strip
}

// Optional, gesture-initiated tones. No audio asset, playback service or game dependency.
export function createSignal() {
  let context: AudioContext | undefined
  function close() {
    void context?.close().catch(() => {})
    context = undefined
  }
  function play(tones: number[]) {
    try {
      context ??= new AudioContext()
      if (context.state === 'suspended') void context.resume().catch(() => {})
      const audio = context
      tones.forEach((frequency, index) => {
        const start = audio.currentTime + index * .105
        const oscillator = audio.createOscillator()
        const envelope = audio.createGain()
        oscillator.frequency.value = frequency
        envelope.gain.setValueAtTime(0, start)
        envelope.gain.linearRampToValueAtTime(.045, start + .012)
        envelope.gain.exponentialRampToValueAtTime(.0001, start + .36)
        oscillator.connect(envelope).connect(audio.destination)
        oscillator.start(start)
        oscillator.stop(start + .38)
      })
    } catch { close() }
  }
  return {play, close}
}
