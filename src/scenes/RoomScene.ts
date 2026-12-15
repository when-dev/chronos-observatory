import { Container, Sprite, Texture, type Ticker } from 'pixi.js'
import { Backdrop } from '../art/Backdrop'
import { DESIGN_HEIGHT, DESIGN_WIDTH, PALETTE } from '../config'
import { easeOutCubic } from '../core/easing'
import type { GameContext } from '../core/GameContext'
import type { RoomId } from '../core/SaveSystem'
import { Tweener } from '../core/Tweener'
import { Inspectable, type InspectableKind } from '../entities/Inspectable'
import { DustMotes } from '../fx/DustMotes'
import { SparkBurst } from '../fx/SparkBurst'
import { getVignetteTexture } from '../fx/textures'
import { Button } from '../ui/Button'
import { Caption } from '../ui/Caption'
import { Hud } from '../ui/Hud'
import type { Scene } from './Scene'

export interface RoomInfo {
	id: RoomId
	title: string
	objective: string
	accent: number
	hints: string[]
	intro: string
	seed: number
	/** Where the "return" button appears once solved, so it never covers the mechanism. */
	continueAt?: { x: number; y: number }
}

/**
 * Shared shell for the three puzzle rooms: layered scene graph, HUD, captions,
 * hints, inspectables and the "room restored" sequence. Subclasses build the
 * mechanism into `stage` and implement `onUpdate`.
 *
 * Layer order (back to front): backdrop → stage → fx → dust → vignette → ui.
 */
export abstract class RoomScene implements Scene {
	readonly view = new Container()
	protected readonly tweens = new Tweener()
	protected readonly stage = new Container()
	protected readonly fx = new SparkBurst()
	protected readonly caption: Caption
	protected readonly ui = new Container()

	private readonly backdrop: Backdrop
	private readonly dust: DustMotes
	private readonly hud: Hud
	private readonly flash = new Sprite(Texture.WHITE)
	private readonly inspectables: Inspectable[] = []
	private hintIndex = 0

	protected constructor(
		protected readonly context: GameContext,
		protected readonly info: RoomInfo,
	) {
		this.backdrop = new Backdrop({ accent: info.accent, seed: info.seed })
		this.dust = new DustMotes(46, { x: 0, y: 120, width: DESIGN_WIDTH, height: 900 }, PALETTE.amber)

		const vignette = new Sprite(getVignetteTexture())
		vignette.width = DESIGN_WIDTH
		vignette.height = DESIGN_HEIGHT
		vignette.eventMode = 'none'

		this.flash.width = DESIGN_WIDTH
		this.flash.height = DESIGN_HEIGHT
		this.flash.tint = PALETTE.ivory
		this.flash.blendMode = 'add'
		this.flash.alpha = 0
		this.flash.eventMode = 'none'

		this.hud = new Hud(context, {
			title: info.title,
			objective: info.objective,
			onHint: () => this.showNextHint(),
		})
		this.caption = new Caption(this.tweens, 995)
		this.ui.addChild(this.hud, this.caption)

		this.view.addChild(this.backdrop, this.stage, this.fx, this.dust, vignette, this.flash, this.ui)
	}

	get solved(): boolean {
		return this.context.state.isSolved(this.info.id)
	}

	update(ticker: Ticker): void {
		const dt = ticker.deltaMS
		this.tweens.update(dt)
		this.backdrop.update(dt)
		this.dust.update(dt)
		this.fx.update(dt)
		this.caption.update(dt)
		this.hud.update()
		for (const item of this.inspectables) item.update(dt)
		this.onUpdate(ticker)
	}

	destroy(): void {
		// Stop tweens first: none of them may touch objects destroyed below
		this.tweens.clear()
		this.view.destroy({ children: true, context: true })
	}

	protected abstract onUpdate(ticker: Ticker): void

	/** Call at the end of the subclass constructor, once the mechanism is built. */
	protected start(): void {
		if (!this.solved) this.caption.show(this.info.intro, 9000)
		else this.showContinueButton(false)
	}

	protected addInspectable(kind: InspectableKind, x: number, y: number, text: string): void {
		const item = new Inspectable({
			kind,
			audio: this.context.audio,
			onInspect: () => this.caption.show(text, 0),
		})
		item.position.set(x, y)
		this.stage.addChild(item)
		this.inspectables.push(item)
	}

	/** Plays the shared "room restored" sequence, then offers the way back. */
	protected async completeRoom(focusX: number, focusY: number, message: string): Promise<void> {
		this.context.state.markSolved(this.info.id)
		this.context.audio.play('solved')

		this.fx.burst(focusX, focusY, {
			count: 70,
			color: PALETTE.amber,
			speed: 520,
			size: 26,
			life: 1400,
		})
		this.fx.burst(focusX, focusY, {
			count: 40,
			color: this.info.accent,
			speed: 300,
			size: 18,
			life: 1800,
		})

		this.flash.alpha = 0.55
		await this.tweens.to(this.flash, { alpha: 0 }, { duration: 1100, ease: easeOutCubic })

		this.context.audio.play('door')
		this.caption.show(message, 0)
		await this.tweens.wait(900)
		this.showContinueButton(true)
	}

	private showContinueButton(animate: boolean): void {
		const button = new Button({
			label: 'RETURN TO THE ATRIUM',
			audio: this.context.audio,
			width: 420,
			height: 66,
			onClick: () => this.context.goTo('atrium'),
		})
		const { x, y } = this.info.continueAt ?? { x: DESIGN_WIDTH / 2, y: 870 }
		button.position.set(x, animate ? y - 20 : y)
		this.ui.addChild(button)

		if (animate) {
			button.alpha = 0
			void this.tweens.to(button, { alpha: 1, y }, { duration: 600, ease: easeOutCubic })
		}
	}

	private showNextHint(): void {
		const hints = this.info.hints
		if (this.solved) {
			this.caption.show('This chamber is already restored. Return to the Atrium to continue.', 5000)
			return
		}
		this.caption.show(hints[this.hintIndex % hints.length], 0)
		this.hintIndex++
	}
}
