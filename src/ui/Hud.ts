import { Container } from 'pixi.js'
import { DESIGN_WIDTH, PALETTE } from '../config'
import type { GameContext } from '../core/GameContext'
import { Button } from './Button'
import { createText } from './text'

export interface HudOptions {
	title: string
	objective: string
	onHint: () => void
}

/** Room header (title + objective) and the top-right control buttons. */
export class Hud extends Container {
	private readonly soundButton: Button
	private shownMuted: boolean

	constructor(
		private readonly context: GameContext,
		options: HudOptions,
	) {
		super()

		const title = createText(options.title.toUpperCase(), 'heading')
		title.position.set(72, 52)

		const objective = createText(options.objective, 'italic', {
			fill: PALETTE.ivory,
			fontSize: 27,
		})
		objective.alpha = 0.85
		objective.position.set(74, 108)

		const buttonY = 78
		const hint = new Button({
			label: 'HINT',
			audio: context.audio,
			width: 150,
			height: 54,
			fontSize: 18,
			onClick: options.onHint,
		})
		hint.position.set(DESIGN_WIDTH - 470, buttonY)

		this.shownMuted = context.audio.muted
		this.soundButton = new Button({
			label: this.soundLabel(),
			audio: context.audio,
			width: 170,
			height: 54,
			fontSize: 18,
			onClick: () => context.toggleMute(),
		})
		this.soundButton.position.set(DESIGN_WIDTH - 300, buttonY)

		const back = new Button({
			label: 'ATRIUM',
			audio: context.audio,
			width: 150,
			height: 54,
			fontSize: 18,
			onClick: () => context.goTo('atrium'),
		})
		back.position.set(DESIGN_WIDTH - 130, buttonY)

		this.addChild(title, objective, hint, this.soundButton, back)
	}

	/** Mute can also change from the keyboard, so the label is synced every frame. */
	update(): void {
		if (this.shownMuted === this.context.audio.muted) return
		this.shownMuted = this.context.audio.muted
		this.soundButton.label = this.soundLabel()
	}

	private soundLabel(): string {
		return this.context.audio.muted ? 'SOUND OFF' : 'SOUND ON'
	}
}
