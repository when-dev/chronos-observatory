import { Container, Sprite, Texture, type Ticker } from 'pixi.js'
import type { Scene } from '../scenes/Scene'
import { easeInOutSine } from './easing'
import type { GameContext, SceneId } from './GameContext'
import { Tweener } from './Tweener'

export type SceneFactory = (context: GameContext) => Scene

const FADE_OUT_MS = 450
const FADE_IN_MS = 650

/**
 * Owns the active scene and swaps scenes behind a full-screen fade.
 * The fade overlay also swallows input, so the player cannot click into a
 * scene that is being destroyed.
 */
export class SceneManager {
	private current: Scene | null = null
	private currentIdValue: SceneId | null = null
	private transitioning = false
	private readonly tweens = new Tweener()
	private readonly overlay = new Sprite(Texture.WHITE)

	constructor(
		private readonly layer: Container,
		overlayLayer: Container,
		private readonly factories: Record<SceneId, SceneFactory>,
		private readonly context: GameContext,
	) {
		this.overlay.tint = 0x000000
		this.overlay.alpha = 0
		this.overlay.eventMode = 'none'
		overlayLayer.addChild(this.overlay)
	}

	get currentId(): SceneId | null {
		return this.currentIdValue
	}

	resize(width: number, height: number): void {
		this.overlay.width = width
		this.overlay.height = height
	}

	async goTo(id: SceneId): Promise<void> {
		if (this.transitioning) return
		this.transitioning = true
		this.overlay.eventMode = 'static'

		if (this.current) {
			this.context.audio.play('whoosh')
			await this.tweens.to(
				this.overlay,
				{ alpha: 1 },
				{ duration: FADE_OUT_MS, ease: easeInOutSine },
			)
			this.current.destroy()
			this.current = null
		} else {
			this.overlay.alpha = 1
		}

		this.current = this.factories[id](this.context)
		this.currentIdValue = id
		this.layer.addChild(this.current.view)

		await this.tweens.to(this.overlay, { alpha: 0 }, { duration: FADE_IN_MS, ease: easeInOutSine })
		this.overlay.eventMode = 'none'
		this.transitioning = false
	}

	update(ticker: Ticker): void {
		this.tweens.update(ticker.deltaMS)
		this.current?.update(ticker)
	}
}
