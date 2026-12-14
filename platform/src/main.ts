import {mountGame} from '../../game/src'
const root = document.querySelector<HTMLElement>('main')!
mountGame(root, {
  mode: 'mock',
  settings: {textScale: 1, reducedMotion: false, highContrast: false, muted: true, untimed: true},
  missions: [],
  async getCheckpoint() { throw new Error('MOCK scaffold has no missions') },
  onFinish() {},
  onExit() {},
})
