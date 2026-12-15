import { Container, Graphics, type Sprite } from 'pixi.js'
import { PALETTE } from '../config'
import { createGlow } from './textures'

export interface Point {
	x: number
	y: number
}

const PULSE_COUNT = 4
const PULSE_SPEED = 520

/**
 * Energy beam along a polyline: a wide soft halo, a bright core and light
 * pulses travelling from source to end. Additive blending makes overlapping
 * layers bloom without any filter.
 */
export class Beam extends Container {
	private readonly halo = new Graphics()
	private readonly core = new Graphics()
	private readonly impact: Sprite
	private readonly pulses: Sprite[] = []
	private points: Point[] = []
	private segmentLengths: number[] = []
	private totalLength = 0
	private time = 0
	private colorValue: number
	private readonly impactBaseScale: number

	constructor(
		color: number,
		private readonly showImpact = true,
	) {
		super({ eventMode: 'none' })
		this.colorValue = color
		this.blendMode = 'add'

		this.impact = createGlow(color, 60, 0.9)
		this.impactBaseScale = this.impact.scale.x
		this.impact.visible = false
		this.addChild(this.halo, this.core, this.impact)

		for (let i = 0; i < PULSE_COUNT; i++) {
			const pulse = createGlow(PALETTE.ivory, 18, 0.9)
			this.pulses.push(pulse)
			this.addChild(pulse)
		}
	}

	get color(): number {
		return this.colorValue
	}

	set color(value: number) {
		this.colorValue = value
		this.impact.tint = value
		this.redraw()
	}

	setPath(points: Point[]): void {
		this.points = points
		this.segmentLengths = []
		this.totalLength = 0
		for (let i = 1; i < points.length; i++) {
			const length = Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y)
			this.segmentLengths.push(length)
			this.totalLength += length
		}
		this.redraw()
	}

	update(deltaMS: number): void {
		this.time += deltaMS / 1000
		const flicker = 0.85 + 0.15 * Math.sin(this.time * 9) * Math.sin(this.time * 3.7)
		this.halo.alpha = 0.55 * flicker
		this.impact.scale.set(this.impactBaseScale * (0.9 + 0.1 * Math.sin(this.time * 6)))

		for (let i = 0; i < this.pulses.length; i++) {
			const pulse = this.pulses[i]
			if (this.totalLength < 1) {
				pulse.visible = false
				continue
			}
			pulse.visible = true
			const distance =
				(this.time * PULSE_SPEED + (i * this.totalLength) / PULSE_COUNT) % this.totalLength
			const point = this.pointAt(distance)
			pulse.position.set(point.x, point.y)
			pulse.alpha = 0.6 + 0.4 * Math.sin(this.time * 5 + i)
		}
	}

	private pointAt(distance: number): Point {
		let remaining = distance
		for (let i = 0; i < this.segmentLengths.length; i++) {
			const length = this.segmentLengths[i]
			if (remaining <= length) {
				const t = length === 0 ? 0 : remaining / length
				const a = this.points[i]
				const b = this.points[i + 1]
				return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
			}
			remaining -= length
		}
		return this.points[this.points.length - 1]
	}

	private redraw(): void {
		this.halo.clear()
		this.core.clear()
		if (this.points.length < 2) {
			this.impact.visible = false
			return
		}

		const trace = (g: Graphics): Graphics => {
			g.moveTo(this.points[0].x, this.points[0].y)
			for (let i = 1; i < this.points.length; i++) g.lineTo(this.points[i].x, this.points[i].y)
			return g
		}
		const line = { cap: 'round', join: 'round' } as const

		trace(this.halo).stroke({ ...line, width: 34, color: this.colorValue, alpha: 0.16 })
		trace(this.halo).stroke({ ...line, width: 14, color: this.colorValue, alpha: 0.4 })
		trace(this.core).stroke({ ...line, width: 4, color: PALETTE.ivory, alpha: 0.95 })

		const end = this.points[this.points.length - 1]
		this.impact.visible = this.showImpact
		this.impact.position.set(end.x, end.y)
	}
}
