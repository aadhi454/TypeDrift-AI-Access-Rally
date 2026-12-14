export type Mode = 'native' | 'curated' | 'mock'
export interface Region {
  box: [number, number, number, number]
  text: string
  detectionScore: number | null
}
export interface Metrics {
  device: string
  models: string[]
  detectionMs: number
  recognitionMs: number
  totalMs: number
}
export type ErrorCode = 'BAD_IMAGE' | 'TOO_LARGE' | 'BUSY' | 'TIMEOUT' | 'MODEL_UNAVAILABLE' | 'UNSUPPORTED' | 'INTERNAL'
export interface ScanResult {
  version: 1
  requestId: string
  source: 'openvino' | 'curated' | 'mock'
  status: 'ok' | 'no_text' | 'error'
  image: {width: number, height: number} | null
  regions: Region[]
  text: string
  metrics: Metrics | null
  error: {code: ErrorCode, message: string} | null
}
export interface Mission {
  id: string
  title: string
  imageUrl: string
  reference: string
  cue: 'normal' | 'drift' | 'junction'
}
export interface Checkpoint { mission: Mission, scan: ScanResult }
export interface Settings {
  textScale: 1 | 1.25 | 1.5
  reducedMotion: boolean
  highContrast: boolean
  muted: boolean
  untimed: boolean
}
export interface RaceSummary {
  version: 1
  mode: Mode
  missionIds: string[]
  elapsedMs: number
  acceptedChars: number
  attemptedChars: number
  correctAttempts: number
  verifiedText: string[]
  nitroCount: number
  perfectDrifts: number
  rank: number | null
  completed: boolean
}
export interface GameDeps {
  mode: Mode
  settings: Settings
  missions: Mission[]
  getCheckpoint: (id: string, signal: AbortSignal) => Promise<Checkpoint>
  onFinish: (summary: RaceSummary) => void
  onExit: () => void
}
