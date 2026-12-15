import { Container, Graphics, Rectangle } from 'pixi.js'
import { DESIGN_HEIGHT, DESIGN_WIDTH, PALETTE } from '../config'
import { easeOutCubic } from '../core/easing'
import type { GameContext } from '../core/GameContext'
import type { Tweener } from '../core/Tweener'
import { verticalGradient } from '../art/ornaments'
import { Button } from './Button'
import { createText } from './text'

export interface CloseUpOptions {
	title: string
	width: number
	height: number
}

/**
 * "Pick it up and look closer": a framed panel over the dimmed room in which
 * a small object (a lock, a tablet, a mosaic) is shown large enough to handle.
 * Rooms build the object into `content`, whose origin is the panel centre.
 */
export class CloseUp extends Container {
	readonly content = new Container()
	private closeWaiters: (() => void)[] = []

	constructor(
		private readonly context: GameContext,
		private readonly tweens: Tweener,
		options: CloseUpOptions,
	) {
		super()
		this.visible = false
		const { width, height } = options
		const left = -width / 2
		const top = -height / 2

		const dim = new Graphics()
			.rect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT)
			.fill({ color: 0x000000, alpha: 0.7 })
		dim.eventMode = 'static'
		dim.on('pointertap', () => this.close())

		const panel = new Container()
		const frame = new Graphics()
			.roundRect(left + 12, top + 16, width, height, 12)
			.fill({ color: 0x000000, alpha: 0.45 })
			.roundRect(left, top, width, height, 12)
			.fill(verticalGradient(0x2a211a, 0x15100c))
			.roundRect(left, top, width, height, 12)
			.stroke({ width: 4, color: PALETTE.bronze })
			.roundRect(left + 12, top + 12, width - 24, height - 24, 8)
			.stroke({ width: 1.5, color: PALETTE.bronzeDark })
		frame.eventMode = 'static'
		frame.hitArea = new Rectangle(left, top, width, height)

		const title = createText(options.title.toUpperCase(), 'heading', { fontSize: 28 })
		title.anchor.set(0.5, 0)
		title.position.set(0, top + 26)

		const close = new Button({
			label: 'CLOSE',
			audio: context.audio,
			width: 130,
			height: 48,
			fontSize: 16,
			onClick: () => this.close(),
		})
		close.position.set(width / 2 - 90, top + 44)

		panel.addChild(frame, title, this.content, close)
		panel.position.set(DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2 + 20)
		this.addChild(dim, panel)
	}

	get isOpen(): boolean {
		return this.visible
	}

	/** Opens the panel; resolves when the player closes it. */
	open(): Promise<void> {
		if (!this.visible) {
			this.visible = true
			this.alpha = 0
			this.tweens.killTweensOf(this)
			void this.tweens.to<Container>(this, { alpha: 1 }, { duration: 280, ease: easeOutCubic })
			this.context.audio.play('slide')
		}
		return new Promise(resolve => this.closeWaiters.push(resolve))
	}

	close(): void {
		if (!this.visible) return
		const waiters = this.closeWaiters
		this.closeWaiters = []
		this.tweens.killTweensOf(this)
		void this.tweens.to<Container>(this, { alpha: 0 }, { duration: 220 }).then(() => {
			this.visible = false
			for (const resolve of waiters) resolve()
		})
	}
}
