let ctx: AudioContext | null = null

function audio(): AudioContext | null {
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  if (!ctx) ctx = new Ctor()
  return ctx
}

function beep(freq: number, duration: number, gain = 0.04, type: OscillatorType = 'sine') {
  const ac = audio()
  if (!ac) return
  if (ac.state === 'suspended') void ac.resume()
  const osc = ac.createOscillator()
  const amp = ac.createGain()
  osc.type = type
  osc.frequency.value = freq
  amp.gain.value = gain
  osc.connect(amp)
  amp.connect(ac.destination)
  const now = ac.currentTime
  amp.gain.setValueAtTime(gain, now)
  amp.gain.exponentialRampToValueAtTime(0.0001, now + duration)
  osc.start(now)
  osc.stop(now + duration)
}

export function playTap(enabled: boolean) {
  if (!enabled) return
  beep(420, 0.05, 0.03, 'triangle')
}

export function playHold(enabled: boolean) {
  if (!enabled) return
  beep(260, 0.08, 0.04, 'square')
}

export function playHeckle(enabled: boolean) {
  if (!enabled) return
  beep(520, 0.07, 0.035, 'triangle')
  window.setTimeout(() => beep(680, 0.08, 0.03, 'triangle'), 70)
}

export function playDice(enabled: boolean) {
  if (!enabled) return
  beep(180, 0.06, 0.04, 'square')
  window.setTimeout(() => beep(240, 0.08, 0.035, 'square'), 60)
}
