import { Container, Graphics } from 'pixi.js'

interface Piece {
	shape: Graphics
	vx: number
	vy: number
	spin: number
	life: number
	floorY: number
}

export interface DebrisOptions {
	count: number
	colors: number[]
	/** The pieces bounce and slide on this line. */
	floorY: number
	size?: number
	speed?: number
}

const GRAVITY = 1700
const LIFETIME_MS = 3200
const FADE_MS = 700

/**
 * Shards with simple rigid-body motion: gravity, spin, a damped bounce on the
 * floor and friction. Pieces are destroyed after they fade out.
 */
export class Debris extends Container {
	private readonly pieces: Piece[] = []

	constructor() {
		super({ eventMode: 'none' })
	}

	burst(x: number, y: number, options: DebrisOptions): void {
		const size = options.size ?? 14
		const speed = options.speed ?? 520

		for (let i = 0; i < options.count; i++) {
			const r = size * (0.5 + Math.random())
			const corners = 3 + Math.floor(Math.random() * 3)
			const points: number[] = []
			for (let c = 0; c < corners; c++) {
				const angle = (c / corners) * Math.PI * 2 + Math.random() * 0.6
				const radius = r * (0.6 + Math.random() * 0.5)
				points.push(Math.cos(angle) * radius, Math.sin(angle) * radius)
			}
			const color = options.colors[i % options.colors.length]
			const shape = new Graphics()
				.poly(points)
				.fill(color)
				.stroke({ width: 1, color: 0x000000, alpha: 0.35 })
			shape.position.set(x + (Math.random() - 0.5) * 60, y + (Math.random() - 0.5) * 120)
			shape.rotation = Math.random() * Math.PI * 2
			this.addChild(shape)

			const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.6
			const velocity = speed * (0.3 + Math.random() * 0.7)
			this.pieces.push({
				shape,
				vx: Math.cos(angle) * velocity,
				vy: Math.sin(angle) * velocity,
				spin: (Math.random() - 0.5) * 14,
				life: LIFETIME_MS * (0.8 + Math.random() * 0.4),
				floorY: options.floorY + (Math.random() - 0.5) * 30,
			})
		}
	}

	update(deltaMS: number): void {
		const dt = Math.min(deltaMS, 50) / 1000

		for (let i = this.pieces.length - 1; i >= 0; i--) {
			const piece = this.pieces[i]
			const { shape } = piece

			piece.vy += GRAVITY * dt
			shape.x += piece.vx * dt
			shape.y += piece.vy * dt
			shape.rotation += piece.spin * dt

			if (shape.y > piece.floorY) {
				shape.y = piece.floorY
				piece.vy *= -0.28
				piece.vx *= 0.6
				piece.spin *= 0.5
				if (Math.abs(piece.vy) < 40) piece.vy = 0
			}

			piece.life -= deltaMS
			if (piece.life < FADE_MS) shape.alpha = Math.max(0, piece.life / FADE_MS)
			if (piece.life <= 0) {
				shape.destroy()
				this.pieces.splice(i, 1)
			}
		}
	}
}
