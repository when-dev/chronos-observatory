import { Container, Graphics, type Sprite } from 'pixi.js'
import { PALETTE } from '../config'
import { SparkBurst } from './SparkBurst'
import { createGlow } from './textures'

interface Tongue {
	shape: Graphics
	phase: number
	speed: number
}

function createTongue(width: number, height: number, color: number, alpha: number): Graphics {
	return new Graphics()
		.moveTo(0, 0)
		.bezierCurveTo(-width, -height * 0.25, -width * 0.45, -height * 0.7, 0, -height)
		.bezierCurveTo(width * 0.45, -height * 0.7, width, -height * 0.25, 0, 0)
		.fill({ color, alpha })
}

/**
 * Brazier fire: layered flame tongues that stretch and sway independently,
 * a breathing glow and embers drifting upwards. Origin is the base of the flame.
 */
export class Fire extends Container {
	private readonly tongues: Tongue[] = []
	private readonly glow: Sprite
	private readonly embers = new SparkBurst()
	private time = Math.random() * 10
	private emberTimer = 0

	constructor(private readonly size = 1) {
		super({ eventMode: 'none' })
		this.blendMode = 'add'

		this.glow = createGlow(PALETTE.amber, 190 * size, 0.45)
		this.glow.y = -30 * size
		this.addChild(this.glow, this.embers)

		const layers: [number, number, number, number][] = [
			[30, 92, PALETTE.coral, 0.55],
			[24, 76, PALETTE.terracotta, 0.6],
			[18, 62, PALETTE.amber, 0.8],
			[10, 40, PALETTE.ivory, 0.85],
		]
		layers.forEach(([w, h, color, alpha], i) => {
			const shape = createTongue(w * size, h * size, color, alpha)
			this.addChild(shape)
			this.tongues.push({ shape, phase: i * 1.7 + Math.random(), speed: 7 + i * 1.3 })
		})
	}

	update(deltaMS: number): void {
		this.time += deltaMS / 1000
		const t = this.time

		for (const tongue of this.tongues) {
			const flicker =
				Math.sin(t * tongue.speed + tongue.phase) * 0.12 + Math.sin(t * 17 + tongue.phase) * 0.05
			tongue.shape.scale.set(1 - flicker * 0.4, 1 + flicker)
			tongue.shape.skew.x = Math.sin(t * 2.3 + tongue.phase) * 0.14
		}
		this.glow.alpha = 0.38 + Math.sin(t * 6.1) * 0.05 + Math.sin(t * 13.7) * 0.03

		this.emberTimer -= deltaMS
		if (this.emberTimer <= 0) {
			this.emberTimer = 120 + Math.random() * 160
			this.embers.burst((Math.random() - 0.5) * 20 * this.size, -50 * this.size, {
				count: 1,
				color: Math.random() > 0.5 ? PALETTE.amber : PALETTE.coral,
				speed: 70 * this.size,
				angle: -Math.PI / 2,
				spread: 0.9,
				size: 7 * this.size,
				life: 1600,
				gravity: -30,
			})
		}
		this.embers.update(deltaMS)
	}
}
