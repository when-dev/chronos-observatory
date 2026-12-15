import { Container, Graphics, Sprite, Texture, type Ticker } from 'pixi.js'
import { Backdrop } from '../art/Backdrop'
import { DESIGN_HEIGHT, DESIGN_WIDTH, PALETTE } from '../config'
import { easeInOutCubic, easeOutCubic } from '../core/easing'
import type { GameContext } from '../core/GameContext'
import type { RoomId } from '../core/SaveSystem'
import { Tweener } from '../core/Tweener'
import { Inspectable, type InspectableKind } from '../entities/Inspectable'
import { DustMotes } from '../fx/DustMotes'
import { SparkBurst } from '../fx/SparkBurst'
import { getVignetteTexture } from '../fx/textures'
import { ITEMS, createItemIcon } from '../story/items'
import { Button } from '../ui/Button'
import { Caption } from '../ui/Caption'
import { Hud } from '../ui/Hud'
import { InventoryBar, describeItem } from '../ui/InventoryBar'
import { JournalOverlay } from '../ui/JournalOverlay'
import type { Scene } from './Scene'

export interface RoomInfo {
	id: RoomId
	title: string
	objective: string
	accent: number
	hints: string[]
	intro: string
	seed: number
	/** Which shell niches hold a brazier; a room may use a niche for its own props. */
	niches?: [boolean, boolean]
	/** Journal page hidden in the mechanism, revealed when the room is restored. */
	rewardPage?: string
	/** Where the "return" button appears once solved, so it never covers the mechanism. */
	continueAt?: { x: number; y: number }
}

interface CameraState {
	/** Design-space point shown at the centre of the screen. */
	x: number
	y: number
	scale: number
}

const CENTER_X = DESIGN_WIDTH / 2
const CENTER_Y = DESIGN_HEIGHT / 2

/**
 * Shared shell for the puzzle rooms.
 *
 * World layers live inside `camera`, so a room can lean in on a mechanism
 * (zoom) or shake when something heavy moves. Screen-space layers (vignette,
 * flash, HUD, inventory, captions, journal) stay fixed on top.
 *
 *   view
 *   ├── camera: backdrop → stage → fx → dust
 *   ├── vignette, flash
 *   └── ui: hud, inventory, caption, step-back, journal
 */
export abstract class RoomScene implements Scene {
	readonly view = new Container()
	protected readonly tweens = new Tweener()
	protected readonly camera = new Container()
	protected readonly stage = new Container()
	protected readonly fx = new SparkBurst()
	protected readonly caption: Caption
	protected readonly ui = new Container()
	protected readonly inventory: InventoryBar
	protected readonly journal: JournalOverlay

	private readonly backdrop: Backdrop
	private readonly dust: DustMotes
	private readonly hud: Hud
	private readonly flash = new Sprite(Texture.WHITE)
	private readonly stepBack: Button
	private readonly inspectables: Inspectable[] = []
	private readonly cameraState: CameraState = { x: CENTER_X, y: CENTER_Y, scale: 1 }
	private shakeTime = 0
	private shakeStrength = 0
	private hintIndex = 0

	protected constructor(
		protected readonly context: GameContext,
		protected readonly info: RoomInfo,
	) {
		this.backdrop = new Backdrop({ accent: info.accent, seed: info.seed, niches: info.niches })
		this.dust = new DustMotes(46, { x: 0, y: 120, width: DESIGN_WIDTH, height: 900 }, PALETTE.amber)
		this.camera.addChild(this.backdrop, this.stage, this.fx, this.dust)
		// When zoomed, the world must not spill into the letterbox bars around the design area
		const frame = new Graphics().rect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT).fill(0xffffff)
		this.camera.mask = frame
		this.view.addChild(frame)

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

		this.journal = new JournalOverlay(context, this.tweens)
		this.hud = new Hud(context, {
			title: info.title,
			objective: info.objective,
			onHint: () => this.showNextHint(),
			onJournal: () => this.journal.open(),
		})
		this.caption = new Caption(this.tweens, 995)

		this.inventory = new InventoryBar(context, itemId => {
			if (itemId) this.caption.show(describeItem(itemId), 6000)
		})
		this.inventory.position.set(78, 1000)

		this.stepBack = new Button({
			label: 'STEP BACK',
			audio: context.audio,
			width: 200,
			height: 56,
			fontSize: 18,
			onClick: () => this.resetCamera(),
		})
		this.stepBack.position.set(DESIGN_WIDTH - 150, 1000)
		this.stepBack.visible = false

		this.ui.addChild(this.hud, this.inventory, this.caption, this.stepBack, this.journal)
		this.view.addChild(this.camera, vignette, this.flash, this.ui)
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
		this.applyCamera(dt)
	}

	destroy(): void {
		// Stop tweens first: none of them may touch objects destroyed below
		this.tweens.clear()
		this.view.destroy({ children: true, context: true })
	}

	protected abstract onUpdate(ticker: Ticker): void

	/** Hints can depend on how far the player has got; rooms override this. */
	protected getHints(): string[] {
		return this.info.hints
	}

	/** Call at the end of the subclass constructor, once the mechanism is built. */
	protected start(): void {
		if (!this.solved) this.caption.show(this.info.intro, 9000)
		else this.showContinueButton(false)
	}

	// --- Camera -------------------------------------------------------------

	/** Leans in so that design point (x, y) sits in the centre of the screen. */
	protected zoomTo(x: number, y: number, scale: number, duration = 900): Promise<void> {
		this.tweens.killTweensOf(this.cameraState)
		this.stepBack.visible = scale > 1.01
		return this.tweens.to(this.cameraState, { x, y, scale }, { duration, ease: easeInOutCubic })
	}

	protected resetCamera(duration = 800): Promise<void> {
		return this.zoomTo(CENTER_X, CENTER_Y, 1, duration)
	}

	protected get isZoomed(): boolean {
		return this.cameraState.scale > 1.01
	}

	protected shake(strength: number, duration = 400): void {
		this.shakeStrength = strength
		this.shakeTime = duration
	}

	private applyCamera(deltaMS: number): void {
		let offsetX = 0
		let offsetY = 0
		if (this.shakeTime > 0) {
			this.shakeTime -= deltaMS
			const falloff = Math.max(0, this.shakeTime) / 400
			offsetX = (Math.random() - 0.5) * this.shakeStrength * falloff
			offsetY = (Math.random() - 0.5) * this.shakeStrength * falloff
		}

		const { x, y, scale } = this.cameraState
		// Keep the zoomed view inside the room so no void appears at the edges
		const halfW = CENTER_X / scale
		const halfH = CENTER_Y / scale
		const cx = Math.min(DESIGN_WIDTH - halfW, Math.max(halfW, x))
		const cy = Math.min(DESIGN_HEIGHT - halfH, Math.max(halfH, y))

		this.camera.scale.set(scale)
		this.camera.position.set(CENTER_X - cx * scale + offsetX, CENTER_Y - cy * scale + offsetY)
	}

	// --- Story helpers ------------------------------------------------------

	/** Adds a lore object. `action` is either caption text or a callback for story objects. */
	protected addInspectable(
		kind: InspectableKind,
		x: number,
		y: number,
		action: string | (() => void),
	): Inspectable {
		const item = new Inspectable({
			kind,
			audio: this.context.audio,
			onInspect: typeof action === 'string' ? () => this.caption.show(action, 0) : action,
		})
		item.position.set(x, y)
		this.stage.addChild(item)
		this.inspectables.push(item)
		return item
	}

	/** Adds a journal page and opens it. Returns false if it was already collected. */
	protected collectPage(pageId: string): boolean {
		const isNew = this.context.state.addPage(pageId)
		if (isNew) this.journal.open(pageId)
		return isNew
	}

	/**
	 * Flies an item from the world into its inventory slot. The source object
	 * is hidden immediately; its icon travels across screen space.
	 */
	protected async pickUp(itemId: string, source: Container): Promise<void> {
		if (this.context.state.hasItem(itemId)) return
		const start = this.ui.toLocal(source.getGlobalPosition())
		source.visible = false

		const target = this.inventory.nextSlotPosition()

		const icon = createItemIcon(itemId)
		icon.position.copyFrom(start)
		icon.scale.set(1.6)
		this.ui.addChild(icon)
		this.context.audio.play('pickup')
		this.fx.burst(source.x, source.y, { count: 18, color: PALETTE.goldLight, speed: 160 })

		await this.tweens.to(icon.scale, { x: 2, y: 2 }, { duration: 260, ease: easeOutCubic })
		await this.tweens.to(
			icon,
			{ x: target.x, y: target.y },
			{ duration: 700, ease: easeInOutCubic },
		)
		icon.destroy({ children: true, context: true })

		this.context.state.addItem(itemId)
		this.inventory.refresh()
		this.caption.show(`Found: ${ITEMS[itemId]?.name ?? itemId}.`, 4000)
	}

	/** Uses up the selected item. Returns true when it matched `itemId`. */
	protected consumeSelected(itemId: string): boolean {
		if (this.inventory.selected !== itemId) return false
		this.context.state.removeItem(itemId)
		this.inventory.deselect()
		this.inventory.refresh()
		return true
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

		if (this.info.rewardPage && !this.context.state.hasPage(this.info.rewardPage)) {
			await this.tweens.wait(1600)
			this.collectPage(this.info.rewardPage)
		}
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
		this.ui.addChildAt(button, this.ui.getChildIndex(this.journal))

		if (animate) {
			button.alpha = 0
			void this.tweens.to(button, { alpha: 1, y }, { duration: 600, ease: easeOutCubic })
		}
	}

	private showNextHint(): void {
		if (this.solved) {
			this.caption.show('This chamber is already restored. Return to the Atrium to continue.', 5000)
			return
		}
		const hints = this.getHints()
		this.caption.show(hints[this.hintIndex % hints.length], 0)
		this.hintIndex++
	}
}
