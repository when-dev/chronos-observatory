import { Circle, Container, Graphics, type Sprite } from 'pixi.js'
import type { AudioEngine } from '../audio/AudioEngine'
import { PALETTE } from '../config'
import { createGlow } from '../fx/textures'

export type InspectableKind = 'journal' | 'chart' | 'plaque'

export interface InspectableOptions {
	kind: InspectableKind
	audio: AudioEngine
	onInspect: () => void
}

/**
 * A lore object the player can examine. A slow shimmer above it signals that
 * it is interactive without needing any UI marker.
 */
export class Inspectable extends Container {
	private readonly shimmer: Sprite
	private readonly art: Graphics
	private time = Math.random() * 10

	constructor(options: InspectableOptions) {
		super()
		this.art = this.drawArt(options.kind)
		this.shimmer = createGlow(PALETTE.turquoise, 40, 0.6)
		this.shimmer.y = -96
		this.addChild(this.art, this.shimmer)

		this.eventMode = 'static'
		this.cursor = 'pointer'
		this.hitArea = new Circle(0, -50, 80)
		this.on('pointerover', () => {
			this.art.tint = 0xffffff
			this.scale.set(1.04)
			options.audio.play('hover')
		})
		this.on('pointerout', () => {
			this.art.tint = 0xd8d0c0
			this.scale.set(1)
		})
		this.on('pointertap', () => {
			options.audio.play('chime')
			options.onInspect()
		})
		this.art.tint = 0xd8d0c0
	}

	update(deltaMS: number): void {
		this.time += deltaMS / 1000
		this.shimmer.alpha = 0.3 + 0.3 * Math.sin(this.time * 2.2) ** 2
		this.shimmer.y = -96 + Math.sin(this.time * 1.4) * 5
	}

	private drawArt(kind: InspectableKind): Graphics {
		const g = new Graphics()

		if (kind === 'journal') {
			// Lectern with an open book
			g.poly([-16, 0, 16, 0, 10, -60, -10, -60])
				.fill(PALETTE.stone)
				.stroke({ width: 2, color: PALETTE.goldDark })
			g.rect(-40, 0, 80, 10).fill(PALETTE.stoneLight)
			g.poly([-58, -58, 58, -58, 48, -82, -48, -82]).fill(PALETTE.goldDark)
			g.poly([-52, -62, -2, -60, -2, -88, -50, -92]).fill(PALETTE.ivory)
			g.poly([52, -62, 2, -60, 2, -88, 50, -92]).fill(PALETTE.ivory)
			for (let i = 0; i < 4; i++) {
				g.moveTo(-44, -68 - i * 5).lineTo(-10, -67 - i * 5)
				g.moveTo(10, -67 - i * 5).lineTo(44, -68 - i * 5)
			}
			g.stroke({ width: 1, color: PALETTE.goldDark, alpha: 0.7 })
		} else if (kind === 'chart') {
			// Framed star chart on an easel
			g.moveTo(-40, 0)
				.lineTo(-20, -150)
				.moveTo(40, 0)
				.lineTo(20, -150)
				.stroke({ width: 6, color: PALETTE.goldDark })
			g.rect(-58, -150, 116, 96).fill(PALETTE.deep).stroke({ width: 4, color: PALETTE.gold })
			g.circle(0, -102, 34).stroke({ width: 1.5, color: PALETTE.goldLight, alpha: 0.6 })
			const stars = [
				[-30, -130],
				[-12, -116],
				[6, -124],
				[20, -100],
				[34, -84],
				[-24, -80],
				[-6, -92],
			]
			for (const [x, y] of stars) g.circle(x, y, 2.4).fill(PALETTE.ivory)
			g.moveTo(-30, -130).lineTo(-12, -116).lineTo(6, -124).lineTo(20, -100).lineTo(34, -84)
			g.stroke({ width: 1, color: PALETTE.turquoise, alpha: 0.7 })
		} else {
			// Bronze plaque on a short pedestal
			g.rect(-14, -40, 28, 40).fill(PALETTE.stone)
			g.roundRect(-62, -112, 124, 76, 8)
				.fill(PALETTE.goldDark)
				.stroke({ width: 3, color: PALETTE.gold })
			for (let i = 0; i < 4; i++) g.moveTo(-44, -96 + i * 14).lineTo(44, -96 + i * 14)
			g.stroke({ width: 2, color: PALETTE.gold, alpha: 0.6 })
		}

		return g
	}
}
