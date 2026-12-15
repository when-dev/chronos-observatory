import { Container, Sprite } from 'pixi.js'
import { getGlowTexture } from './textures'

interface Mote {
	sprite: Sprite
	speed: number
	sway: number
	phase: number
	baseAlpha: number
}

/** Slowly drifting specks of dust caught in the light. Purely atmospheric. */
export class DustMotes extends Container {
	private readonly motes: Mote[] = []
	private time = 0

	constructor(
		count: number,
		private readonly area: { x: number; y: number; width: number; height: number },
		color: number,
	) {
		super({ eventMode: 'none' })

		for (let i = 0; i < count; i++) {
			const sprite = new Sprite(getGlowTexture())
			sprite.anchor.set(0.5)
			sprite.tint = color
			sprite.blendMode = 'add'
			const size = 6 + Math.random() * 10
			sprite.width = size
			sprite.height = size
			sprite.position.set(area.x + Math.random() * area.width, area.y + Math.random() * area.height)
			this.addChild(sprite)

			this.motes.push({
				sprite,
				speed: 4 + Math.random() * 10,
				sway: 6 + Math.random() * 14,
				phase: Math.random() * Math.PI * 2,
				baseAlpha: 0.15 + Math.random() * 0.35,
			})
		}
	}

	update(deltaMS: number): void {
		const dt = deltaMS / 1000
		this.time += dt

		for (const mote of this.motes) {
			const { sprite } = mote
			sprite.y -= mote.speed * dt
			sprite.x += Math.sin(this.time * 0.6 + mote.phase) * mote.sway * dt
			sprite.alpha = mote.baseAlpha * (0.6 + 0.4 * Math.sin(this.time * 1.3 + mote.phase))

			if (sprite.y < this.area.y) {
				sprite.y = this.area.y + this.area.height
				sprite.x = this.area.x + Math.random() * this.area.width
			}
		}
	}
}
