import { Container, Graphics } from 'pixi.js'
import { DESIGN_WIDTH, PALETTE } from '../config'
import type { GameContext } from '../core/GameContext'
import { Button } from './Button'
import { createText } from './text'

export interface HudOptions {
	title: string
	objective: string
	onHint: () => void
	onJournal: () => void
}

/** Room header (title + objective) and the top-right control buttons. */
export class Hud extends Container {
	private readonly soundButton: Button
	private readonly journalButton: Button
	private shownMuted: boolean
	private shownPages: number

	constructor(
		private readonly context: GameContext,
		options: HudOptions,
	) {
		super()

		// A dark strip over the coffered ceiling keeps the header readable on any room
		const strip = new Graphics()
			.rect(0, 0, DESIGN_WIDTH, 104)
			.fill({ color: PALETTE.night, alpha: 0.82 })
			.moveTo(0, 104)
			.lineTo(DESIGN_WIDTH, 104)
			.stroke({ width: 2, color: PALETTE.bronze, alpha: 0.7 })

		const title = createText(options.title.toUpperCase(), 'heading', { fontSize: 32 })
		title.position.set(48, 14)

		const objective = createText(options.objective, 'italic', { fontSize: 24 })
		objective.alpha = 0.9
		objective.position.set(50, 60)

		const buttonY = 52
		const small = { audio: context.audio, height: 54, fontSize: 18 }

		const hint = new Button({ ...small, label: 'HINT', width: 130, onClick: options.onHint })
		hint.position.set(DESIGN_WIDTH - 650, buttonY)

		this.shownPages = context.state.journal.length
		this.journalButton = new Button({
			...small,
			label: this.journalLabel(),
			width: 200,
			onClick: options.onJournal,
		})
		this.journalButton.position.set(DESIGN_WIDTH - 475, buttonY)

		this.shownMuted = context.audio.muted
		this.soundButton = new Button({
			...small,
			label: this.soundLabel(),
			width: 170,
			onClick: () => context.toggleMute(),
		})
		this.soundButton.position.set(DESIGN_WIDTH - 280, buttonY)

		const back = new Button({
			...small,
			label: 'ATRIUM',
			width: 150,
			onClick: () => context.goTo('atrium'),
		})
		back.position.set(DESIGN_WIDTH - 110, buttonY)

		this.addChild(strip, title, objective, hint, this.journalButton, this.soundButton, back)
	}

	/** Mute and journal size can change from elsewhere, so the labels are synced every frame. */
	update(): void {
		if (this.shownMuted !== this.context.audio.muted) {
			this.shownMuted = this.context.audio.muted
			this.soundButton.label = this.soundLabel()
		}
		if (this.shownPages !== this.context.state.journal.length) {
			this.shownPages = this.context.state.journal.length
			this.journalButton.label = this.journalLabel()
		}
	}

	private journalLabel(): string {
		return `JOURNAL · ${this.context.state.journal.length}`
	}

	private soundLabel(): string {
		return this.context.audio.muted ? 'SOUND OFF' : 'SOUND ON'
	}
}
