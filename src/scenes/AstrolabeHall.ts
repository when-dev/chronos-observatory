import { Container, Graphics, type Ticker } from 'pixi.js'
import { DESIGN_WIDTH, DESIGN_HEIGHT } from '../config'
import type { Scene } from './Scene'

const RING_RADIUS = 300
const RING_SPEED = 0.02

export class AstrolabeHall implements Scene {
	readonly view = new Container()
	private readonly ring: Graphics


	constructor() {
		const background = new Graphics()
			.rect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT)
			.fill(0x0b1a24)
			.stroke({ width: 4, color: 0x2a5a6a })

		this.ring = new Graphics()
			.circle(0, 0, RING_RADIUS)
			.stroke({ width: 8, color: 0xc9a24a })
			.circle(0, -RING_RADIUS, 18)
			.fill(0x3df0c9)
		this.ring.position.set(DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2)

		this.view.addChild(background, this.ring)
	}

	update(ticker: Ticker): void {	
		this.ring.rotation += RING_SPEED * ticker.deltaTime
	}

	destroy(): void {
		this.view.destroy({ children: true, context: true })
	}
}