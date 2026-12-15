export type SfxName =
	| 'click'
	| 'hover'
	| 'ratchet'
	| 'mirror'
	| 'lever'
	| 'locked'
	| 'chime'
	| 'solved'
	| 'door'
	| 'whoosh'
	| 'page'
	| 'shatter'
	| 'stone'
	| 'gears'
	| 'pickup'
	| 'star'
	| 'water'
	| 'slide'

const MASTER_VOLUME = 0.7
const AMBIENT_VOLUME = 0.05

/**
 * All sounds are synthesised with the Web Audio API, so the game ships no
 * audio files. Browsers only allow audio after a user gesture, which is why
 * the context is created lazily in `unlock()`.
 */
export class AudioEngine {
	private context: AudioContext | null = null
	private master: GainNode | null = null
	private noise: AudioBuffer | null = null
	private ambientStarted = false
	private mutedValue: boolean

	constructor(muted: boolean) {
		this.mutedValue = muted
	}

	get muted(): boolean {
		return this.mutedValue
	}

	set muted(value: boolean) {
		this.mutedValue = value
		if (this.context && this.master) {
			this.master.gain.setTargetAtTime(value ? 0 : MASTER_VOLUME, this.context.currentTime, 0.05)
		}
	}

	unlock(): void {
		if (!this.context) {
			try {
				this.context = new AudioContext()
			} catch {
				return
			}
			this.master = this.context.createGain()
			this.master.gain.value = this.mutedValue ? 0 : MASTER_VOLUME
			this.master.connect(this.context.destination)
			this.noise = this.createNoiseBuffer(this.context)
		}

		if (this.context.state === 'suspended') void this.context.resume()
		this.startAmbient()
	}

	/** Silences the drone while the tab is hidden; browsers keep audio running otherwise. */
	setSuspended(suspended: boolean): void {
		if (!this.context) return
		if (suspended) void this.context.suspend()
		else void this.context.resume()
	}

	play(name: SfxName): void {
		const ctx = this.context
		const out = this.master
		if (!ctx || !out || this.mutedValue) return

		const t = ctx.currentTime
		switch (name) {
			case 'hover':
				this.tone(ctx, out, {
					freq: 1760,
					type: 'sine',
					gain: 0.025,
					attack: 0.005,
					decay: 0.08,
					t,
				})
				break
			case 'click':
				this.tone(ctx, out, {
					freq: 880,
					type: 'triangle',
					gain: 0.08,
					attack: 0.002,
					decay: 0.09,
					t,
				})
				this.tone(ctx, out, { freq: 1320, type: 'sine', gain: 0.04, attack: 0.002, decay: 0.12, t })
				break
			case 'ratchet':
				this.noiseBurst(ctx, out, { freq: 2400, q: 6, gain: 0.12, decay: 0.05, t })
				this.tone(ctx, out, {
					freq: 220,
					type: 'triangle',
					gain: 0.06,
					attack: 0.002,
					decay: 0.08,
					t,
				})
				break
			case 'mirror':
				this.tone(ctx, out, { freq: 2093, type: 'sine', gain: 0.05, attack: 0.002, decay: 0.5, t })
				this.tone(ctx, out, {
					freq: 3136,
					type: 'sine',
					gain: 0.025,
					attack: 0.002,
					decay: 0.35,
					t,
				})
				this.noiseBurst(ctx, out, { freq: 5000, q: 2, gain: 0.04, decay: 0.06, t })
				break
			case 'lever':
				this.noiseBurst(ctx, out, { freq: 600, q: 1.5, gain: 0.2, decay: 0.18, t })
				this.tone(ctx, out, {
					freq: 98,
					type: 'triangle',
					gain: 0.18,
					attack: 0.005,
					decay: 0.3,
					t,
				})
				break
			case 'locked':
				this.tone(ctx, out, {
					freq: 110,
					type: 'square',
					gain: 0.05,
					attack: 0.005,
					decay: 0.15,
					t,
				})
				this.tone(ctx, out, {
					freq: 104,
					type: 'square',
					gain: 0.05,
					attack: 0.005,
					decay: 0.15,
					t: t + 0.12,
				})
				break
			case 'chime':
				// Soft, low bell: a confirmation, never a fanfare
				this.tone(ctx, out, {
					freq: 523.25,
					type: 'sine',
					gain: 0.045,
					attack: 0.01,
					decay: 0.9,
					t,
				})
				this.tone(ctx, out, { freq: 784, type: 'sine', gain: 0.015, attack: 0.01, decay: 0.6, t })
				break
			case 'solved':
				// A warm open fifth that swells and fades, felt more than heard
				for (const freq of [110, 164.81, 220]) {
					this.tone(ctx, out, { freq, type: 'sine', gain: 0.06, attack: 0.7, decay: 2.6, t })
				}
				this.noiseSweep(ctx, out, t, 2.4)
				break
			case 'star':
				this.tone(ctx, out, { freq: 392, type: 'sine', gain: 0.025, attack: 0.02, decay: 0.45, t })
				break
			case 'water':
				for (let i = 0; i < 6; i++) {
					const at = t + i * 0.11 + Math.random() * 0.05
					this.noiseBurst(ctx, out, {
						freq: 380 + Math.random() * 300,
						q: 4,
						gain: 0.08,
						decay: 0.12,
						t: at,
					})
				}
				break
			case 'slide':
				this.noiseBurst(ctx, out, { freq: 900, q: 1.2, gain: 0.07, decay: 0.12, t })
				this.tone(ctx, out, {
					freq: 196,
					type: 'triangle',
					gain: 0.04,
					attack: 0.005,
					decay: 0.08,
					t,
				})
				break
			case 'door':
				this.noiseSweep(ctx, out, t)
				this.tone(ctx, out, { freq: 55, type: 'sine', gain: 0.25, attack: 0.3, decay: 2.2, t })
				break
			case 'whoosh':
				this.noiseSweep(ctx, out, t, 0.6)
				break
			case 'page':
				this.noiseBurst(ctx, out, { freq: 3200, q: 0.7, gain: 0.09, decay: 0.16, t })
				this.noiseBurst(ctx, out, { freq: 2200, q: 0.8, gain: 0.06, decay: 0.12, t: t + 0.09 })
				break
			case 'shatter':
				this.noiseBurst(ctx, out, { freq: 1800, q: 0.9, gain: 0.35, decay: 0.35, t })
				this.tone(ctx, out, {
					freq: 140,
					type: 'triangle',
					gain: 0.25,
					attack: 0.002,
					decay: 0.25,
					t,
				})
				for (let i = 0; i < 7; i++) {
					const at = t + 0.12 + Math.random() * 0.7
					this.noiseBurst(ctx, out, {
						freq: 2500 + Math.random() * 2500,
						q: 8,
						gain: 0.08,
						decay: 0.05,
						t: at,
					})
				}
				break
			case 'stone':
				this.noiseSweep(ctx, out, t, 1.9)
				this.tone(ctx, out, { freq: 46, type: 'sine', gain: 0.3, attack: 0.15, decay: 1.8, t })
				break
			case 'gears':
				for (let i = 0; i < 14; i++) {
					this.noiseBurst(ctx, out, { freq: 2600, q: 6, gain: 0.1, decay: 0.04, t: t + i * 0.085 })
				}
				this.tone(ctx, out, { freq: 82, type: 'triangle', gain: 0.12, attack: 0.05, decay: 1.3, t })
				break
			case 'pickup':
				this.bell(ctx, out, 1318.5, t, 0.05)
				this.bell(ctx, out, 1760, t + 0.09, 0.04)
				break
		}
	}

	private tone(
		ctx: AudioContext,
		out: AudioNode,
		o: {
			freq: number
			type: OscillatorType
			gain: number
			attack: number
			decay: number
			t: number
		},
	): void {
		const osc = ctx.createOscillator()
		const gain = ctx.createGain()
		osc.type = o.type
		osc.frequency.value = o.freq
		gain.gain.setValueAtTime(0, o.t)
		gain.gain.linearRampToValueAtTime(o.gain, o.t + o.attack)
		gain.gain.exponentialRampToValueAtTime(0.0001, o.t + o.attack + o.decay)
		osc.connect(gain).connect(out)
		osc.start(o.t)
		osc.stop(o.t + o.attack + o.decay + 0.05)
	}

	/** Inharmonic partials give the brass-bell character used for success sounds. */
	private bell(ctx: AudioContext, out: AudioNode, freq: number, t: number, gain: number): void {
		const partials = [1, 2.76, 5.4]
		partials.forEach((ratio, i) => {
			this.tone(ctx, out, {
				freq: freq * ratio,
				type: 'sine',
				gain: gain / (i + 1),
				attack: 0.004,
				decay: 1.6 / (i + 1),
				t,
			})
		})
	}

	private noiseBurst(
		ctx: AudioContext,
		out: AudioNode,
		o: { freq: number; q: number; gain: number; decay: number; t: number },
	): void {
		if (!this.noise) return
		const source = ctx.createBufferSource()
		source.buffer = this.noise
		const filter = ctx.createBiquadFilter()
		filter.type = 'bandpass'
		filter.frequency.value = o.freq
		filter.Q.value = o.q
		const gain = ctx.createGain()
		gain.gain.setValueAtTime(o.gain, o.t)
		gain.gain.exponentialRampToValueAtTime(0.0001, o.t + o.decay)
		source.connect(filter).connect(gain).connect(out)
		source.start(o.t)
		source.stop(o.t + o.decay + 0.05)
	}

	private noiseSweep(ctx: AudioContext, out: AudioNode, t: number, duration = 1.8): void {
		if (!this.noise) return
		const source = ctx.createBufferSource()
		source.buffer = this.noise
		source.loop = true
		const filter = ctx.createBiquadFilter()
		filter.type = 'lowpass'
		filter.frequency.setValueAtTime(200, t)
		filter.frequency.exponentialRampToValueAtTime(1800, t + duration * 0.4)
		filter.frequency.exponentialRampToValueAtTime(150, t + duration)
		const gain = ctx.createGain()
		gain.gain.setValueAtTime(0.0001, t)
		gain.gain.exponentialRampToValueAtTime(0.12, t + duration * 0.3)
		gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
		source.connect(filter).connect(gain).connect(out)
		source.start(t)
		source.stop(t + duration + 0.05)
	}

	/** A quiet, slowly breathing drone: two detuned voices through a modulated low-pass filter. */
	private startAmbient(): void {
		const ctx = this.context
		const out = this.master
		if (!ctx || !out || this.ambientStarted) return
		this.ambientStarted = true

		const filter = ctx.createBiquadFilter()
		filter.type = 'lowpass'
		filter.frequency.value = 500
		filter.Q.value = 2

		const lfo = ctx.createOscillator()
		const lfoDepth = ctx.createGain()
		lfo.frequency.value = 0.07
		lfoDepth.gain.value = 260
		lfo.connect(lfoDepth).connect(filter.frequency)

		const gain = ctx.createGain()
		gain.gain.setValueAtTime(0, ctx.currentTime)
		gain.gain.linearRampToValueAtTime(AMBIENT_VOLUME, ctx.currentTime + 4)
		filter.connect(gain).connect(out)

		for (const freq of [73.42, 110.0, 110.6, 164.8]) {
			const osc = ctx.createOscillator()
			osc.type = 'sawtooth'
			osc.frequency.value = freq
			osc.connect(filter)
			osc.start()
		}
		lfo.start()
	}

	private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
		const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
		const data = buffer.getChannelData(0)
		for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
		return buffer
	}
}
