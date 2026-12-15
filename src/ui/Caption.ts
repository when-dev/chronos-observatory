import { Container, Graphics } from 'pixi.js'
import { DESIGN_WIDTH, PALETTE } from '../config'
import { easeOutCubic } from '../core/easing'
import type { Tweener } from '../core/Tweener'
import { createText } from './text'

const MAX_WIDTH = 1180
const PADDING_X = 56
const PADDING_Y = 28

/** Parchment-like message panel at the bottom of the screen for lore and hints. */
export class Caption extends Container {
	private readonly panel = new Graphics()
	private readonly body = createText('', 'body', {
		align: 'center',
		wordWrap: true,
		wordWrapWidth: MAX_WIDTH - PADDING_X * 2,
	})
	private hideTimer = 0
	private showToken = 0

	constructor(
		private readonly tweens: Tweener,
		private readonly baseY: number,
	) {
		super({ eventMode: 'static', cursor: 'pointer' })
		this.body.anchor.set(0.5)
		this.addChild(this.panel, this.body)
		this.position.set(DESIGN_WIDTH / 2, baseY)
		this.alpha = 0
		this.visible = false
		this.on('pointertap', () => this.hide())
	}

	/** Shows text; `durationMs` of 0 keeps it until clicked or replaced. */
	show(text: string, durationMs = 7000): void {
		this.body.text = text
		this.redrawPanel()

		this.showToken++
		this.hideTimer = durationMs === 0 ? Number.POSITIVE_INFINITY : durationMs
		this.visible = true
		this.tweens.killTweensOf(this)
		this.y = this.baseY + 16
		void this.tweens.to<Container>(
			this,
			{ alpha: 1, y: this.baseY },
			{ duration: 420, ease: easeOutCubic },
		)
	}

	hide(): void {
		if (!this.visible) return
		const token = this.showToken
		this.tweens.killTweensOf(this)
		void this.tweens.to<Container>(this, { alpha: 0 }, { duration: 300 }).then(() => {
			// A newer show() may have started while we were fading out
			if (token === this.showToken) this.visible = false
		})
	}

	update(deltaMS: number): void {
		if (!this.visible || this.hideTimer === Number.POSITIVE_INFINITY) return
		this.hideTimer -= deltaMS
		if (this.hideTimer <= 0) {
			this.hideTimer = Number.POSITIVE_INFINITY
			this.hide()
		}
	}

	private redrawPanel(): void {
		const width = Math.min(MAX_WIDTH, this.body.width + PADDING_X * 2)
		const height = this.body.height + PADDING_Y * 2

		this.panel
			.clear()
			.roundRect(-width / 2, -height / 2, width, height, 14)
			.fill({ color: PALETTE.night, alpha: 0.86 })
			.stroke({ width: 2, color: PALETTE.gold, alpha: 0.8 })
			.moveTo(-width / 2 + 40, -height / 2 + 10)
			.lineTo(width / 2 - 40, -height / 2 + 10)
			.stroke({ width: 1, color: PALETTE.goldDark })
			.moveTo(-width / 2 + 40, height / 2 - 10)
			.lineTo(width / 2 - 40, height / 2 - 10)
			.stroke({ width: 1, color: PALETTE.goldDark })
	}
}
