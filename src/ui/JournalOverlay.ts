import { Container, Graphics, Rectangle } from 'pixi.js'
import { DESIGN_HEIGHT, DESIGN_WIDTH, PALETTE } from '../config'
import { easeOutCubic } from '../core/easing'
import type { GameContext } from '../core/GameContext'
import type { Tweener } from '../core/Tweener'
import { JOURNAL_PAGES } from '../story/journal'
import { Button } from './Button'
import { createText } from './text'

const PAGE_WIDTH = 920
const PAGE_HEIGHT = 900

/**
 * Lucia Varenna's journal, read as a single parchment leaf. Pages appear in
 * story order no matter in which order the player found them.
 */
export class JournalOverlay extends Container {
	private readonly page = new Container()
	private readonly title = createText('', 'heading', {
		fill: PALETTE.ink,
		fontSize: 38,
		dropShadow: false,
	})
	private readonly date = createText('', 'italic', { fill: 0x6b4f33, fontSize: 24 })
	private readonly body = createText('', 'body', {
		fill: PALETTE.ink,
		fontSize: 28,
		lineHeight: 38,
		wordWrap: true,
		wordWrapWidth: PAGE_WIDTH - 160,
	})
	private readonly counter = createText('', 'label', { fill: 0x6b4f33, fontSize: 18 })
	private readonly previous: Button
	private readonly next: Button
	private index = 0
	private closeWaiters: (() => void)[] = []

	constructor(
		private readonly context: GameContext,
		private readonly tweens: Tweener,
	) {
		super()
		this.visible = false

		const dim = new Graphics()
			.rect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT)
			.fill({ color: 0x000000, alpha: 0.72 })
		dim.eventMode = 'static'
		dim.on('pointertap', () => this.close())

		const left = -PAGE_WIDTH / 2
		const top = -PAGE_HEIGHT / 2
		const parchment = new Graphics()
			.roundRect(left + 10, top + 14, PAGE_WIDTH, PAGE_HEIGHT, 6)
			.fill({ color: 0x000000, alpha: 0.4 })
			.roundRect(left, top, PAGE_WIDTH, PAGE_HEIGHT, 6)
			.fill(PALETTE.parchment)
			.roundRect(left + 18, top + 18, PAGE_WIDTH - 36, PAGE_HEIGHT - 36, 4)
			.stroke({ width: 2, color: 0xb59a6a, alpha: 0.7 })
		// Foxing and stains along the edges of old paper
		for (const [x, y, r, a] of [
			[left + 70, top + 60, 60, 0.08],
			[left + PAGE_WIDTH - 90, top + PAGE_HEIGHT - 80, 80, 0.07],
			[left + PAGE_WIDTH - 140, top + 90, 40, 0.06],
		]) {
			parchment.circle(x, y, r).fill({ color: 0x8a6a3a, alpha: a * 0.45 })
		}
		parchment.eventMode = 'static'
		parchment.hitArea = new Rectangle(left, top, PAGE_WIDTH, PAGE_HEIGHT)

		this.title.position.set(left + 80, top + 70)
		this.date.position.set(left + 82, top + 124)
		this.body.position.set(left + 80, top + 180)
		this.counter.anchor.set(0.5)
		this.counter.position.set(0, top + PAGE_HEIGHT - 56)

		const buttonOptions = { audio: context.audio, width: 150, height: 52, fontSize: 18 }
		this.previous = new Button({ ...buttonOptions, label: '‹ PREV', onClick: () => this.turn(-1) })
		this.previous.position.set(left + 130, top + PAGE_HEIGHT - 56)
		this.next = new Button({ ...buttonOptions, label: 'NEXT ›', onClick: () => this.turn(1) })
		this.next.position.set(left + PAGE_WIDTH - 130, top + PAGE_HEIGHT - 56)
		const close = new Button({ ...buttonOptions, label: 'CLOSE', onClick: () => this.close() })
		close.position.set(left + PAGE_WIDTH - 110, top + 60)

		this.page.addChild(
			parchment,
			this.title,
			this.date,
			this.body,
			this.counter,
			this.previous,
			this.next,
			close,
		)
		this.page.position.set(DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2)
		this.addChild(dim, this.page)
	}

	get isOpen(): boolean {
		return this.visible
	}

	open(pageId?: string): void {
		const pages = this.collectedPages()
		if (pages.length === 0) return
		const found = pageId ? pages.findIndex(page => page.id === pageId) : -1
		this.index = found >= 0 ? found : pages.length - 1
		this.render()

		this.visible = true
		this.alpha = 0
		this.page.scale.set(0.96)
		this.tweens.killTweensOf(this)
		void this.tweens.to<Container>(this, { alpha: 1 }, { duration: 320 })
		void this.tweens.to(this.page.scale, { x: 1, y: 1 }, { duration: 420, ease: easeOutCubic })
		this.context.audio.play('page')
	}

	/** Resolves once the player has closed the journal (immediately if it is not open). */
	waitForClose(): Promise<void> {
		if (!this.visible) return Promise.resolve()
		return new Promise(resolve => this.closeWaiters.push(resolve))
	}

	close(): void {
		if (!this.visible) return
		const waiters = this.closeWaiters
		this.closeWaiters = []
		for (const resolve of waiters) resolve()
		this.tweens.killTweensOf(this)
		void this.tweens
			.to<Container>(this, { alpha: 0 }, { duration: 220 })
			.then(() => (this.visible = false))
	}

	private collectedPages() {
		return JOURNAL_PAGES.filter(page => this.context.state.hasPage(page.id))
	}

	private turn(direction: number): void {
		const pages = this.collectedPages()
		this.index = Math.min(pages.length - 1, Math.max(0, this.index + direction))
		this.context.audio.play('page')
		this.render()
	}

	private render(): void {
		const pages = this.collectedPages()
		const page = pages[this.index]
		this.title.text = page.title
		this.date.text = page.date
		this.body.text = page.text
		this.counter.text = `${this.index + 1} / ${pages.length}`
		this.previous.enabled = this.index > 0
		this.next.enabled = this.index < pages.length - 1
	}
}
