import { Container, Graphics, type Sprite } from 'pixi.js'
import { DESIGN_HEIGHT, DESIGN_WIDTH, PALETTE } from '../config'
import { createGlow } from '../fx/textures'
import { createRandom } from './Backdrop'
import { verticalGradient } from './ornaments'

interface Twinkle {
	sprite: Sprite
	phase: number
	speed: number
}

/** Full-screen night sky: gradient, static star dust, nebula haze and twinkling bright stars. */
export class Starfield extends Container {
	private readonly twinkles: Twinkle[] = []
	private time = 0

	constructor(seed: number, accent: number = PALETTE.turquoise) {
		super({ eventMode: 'none' })
		const random = createRandom(seed)

		const sky = new Graphics()
			.rect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT)
			.fill(verticalGradient(0x081a2c, PALETTE.night))
		this.addChild(sky)

		for (const [x, y, r, color] of [
			[520, 300, 520, accent],
			[1460, 680, 460, PALETTE.azure],
			[1180, 180, 300, PALETTE.coral],
		]) {
			const haze = createGlow(color, r, 0.09)
			haze.position.set(x, y)
			this.addChild(haze)
		}

		const dust = new Graphics()
		for (let i = 0; i < 420; i++) {
			dust
				.circle(random() * DESIGN_WIDTH, random() * DESIGN_HEIGHT, 0.6 + random() * 1.5)
				.fill({ color: PALETTE.ivory, alpha: 0.2 + random() * 0.6 })
		}
		this.addChild(dust)

		for (let i = 0; i < 40; i++) {
			const sprite = createGlow(i % 4 === 0 ? accent : PALETTE.ivory, 8 + random() * 12)
			sprite.position.set(random() * DESIGN_WIDTH, random() * DESIGN_HEIGHT)
			this.addChild(sprite)
			this.twinkles.push({ sprite, phase: random() * 6, speed: 0.5 + random() * 1.8 })
		}
	}

	update(deltaMS: number): void {
		this.time += deltaMS / 1000
		for (const star of this.twinkles) {
			star.sprite.alpha = 0.35 + 0.65 * Math.sin(this.time * star.speed + star.phase) ** 2
		}
	}
}
