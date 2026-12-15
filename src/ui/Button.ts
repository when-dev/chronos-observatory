import { Container, Graphics, Rectangle, type Text } from 'pixi.js'
import type { AudioEngine } from '../audio/AudioEngine'
import { PALETTE } from '../config'
import { createGlow } from '../fx/textures'
import { createText } from './text'

export interface ButtonOptions {
	label: string
	audio: AudioEngine
	onClick: () => void
	width?: number
	height?: number
	fontSize?: number
}

/** Brass-framed text button. Its origin is the centre, which makes layout simpler. */
export class Button extends Container {
	private readonly frame = new Graphics()
	private readonly hoverFrame = new Graphics()
	private readonly glow
	private readonly text: Text
	private enabledValue = true

	constructor(private readonly options: ButtonOptions) {
		super()

		const width = options.width ?? 300
		const height = options.height ?? 64
		const left = -width / 2
		const top = -height / 2

		this.glow = createGlow(PALETTE.amber, width * 0.65, 0)
		this.glow.height = height * 2.4

		this.frame
			.roundRect(left, top, width, height, 10)
			.fill({ color: PALETTE.stoneDark, alpha: 0.88 })
			.stroke({ width: 2, color: PALETTE.gold, alpha: 0.9 })
			.roundRect(left + 6, top + 6, width - 12, height - 12, 6)
			.stroke({ width: 1, color: PALETTE.goldDark, alpha: 0.9 })

		this.hoverFrame
			.roundRect(left, top, width, height, 10)
			.stroke({ width: 3, color: PALETTE.goldLight })
		this.hoverFrame.alpha = 0

		this.text = createText(options.label, 'label', { fontSize: options.fontSize ?? 22 })
		this.text.anchor.set(0.5)

		this.addChild(this.glow, this.frame, this.hoverFrame, this.text)

		this.eventMode = 'static'
		this.cursor = 'pointer'
		this.hitArea = new Rectangle(left, top, width, height)

		this.on('pointerover', this.handleOver, this)
		this.on('pointerout', this.handleOut, this)
		this.on('pointertap', this.handleTap, this)
	}

	set label(value: string) {
		this.text.text = value
	}

	set enabled(value: boolean) {
		this.enabledValue = value
		this.eventMode = value ? 'static' : 'none'
		this.alpha = value ? 1 : 0.4
		if (!value) this.handleOut()
	}

	private handleOver(): void {
		if (!this.enabledValue) return
		this.hoverFrame.alpha = 1
		this.glow.alpha = 0.22
		this.text.style.fill = PALETTE.ivory
		this.options.audio.play('hover')
	}

	private handleOut(): void {
		this.hoverFrame.alpha = 0
		this.glow.alpha = 0
		this.text.style.fill = PALETTE.goldLight
	}

	private handleTap(): void {
		if (!this.enabledValue) return
		this.options.audio.play('click')
		this.options.onClick()
	}
}
