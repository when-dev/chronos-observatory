import { Container, Graphics, Rectangle } from 'pixi.js'
import type { AudioEngine } from '../audio/AudioEngine'
import { PALETTE } from '../config'
import { easeOutBack, easeOutCubic } from '../core/easing'
import type { Tweener } from '../core/Tweener'
import { createText } from '../ui/text'

export interface LeverOptions {
	name: string
	/** Colours of the planets this lever drives, shown as gem markers. */
	markers: number[]
	audio: AudioEngine
	tweens: Tweener
	onPull: () => void
}

const REST_ANGLE = -0.55
const PULLED_ANGLE = 0.55

/** Floor lever with a brass handle that swings down and springs back when pulled. */
export class Lever extends Container {
	private readonly handle = new Container()
	private busy = false
	private enabledValue = true

	constructor(private readonly options: LeverOptions) {
		super()

		const base = new Graphics()
			.roundRect(-70, -18, 140, 36, 8)
			.fill(PALETTE.stone)
			.stroke({ width: 2, color: PALETTE.gold })
			.arc(0, -18, 46, Math.PI, 0)
			.fill(PALETTE.stoneLight)
			.arc(0, -18, 46, Math.PI, 0)
			.stroke({ width: 3, color: PALETTE.gold })

		const handleArt = new Graphics()
			.rect(-5, -150, 10, 150)
			.fill(PALETTE.brass)
			.stroke({ width: 2, color: PALETTE.goldDark })
			.circle(0, -160, 20)
			.fill(PALETTE.goldLight)
			.stroke({ width: 3, color: PALETTE.goldDark })
		this.handle.addChild(handleArt)
		this.handle.position.set(0, -18)
		this.handle.rotation = REST_ANGLE

		const hub = new Graphics()
			.circle(0, -18, 14)
			.fill(PALETTE.goldDark)
			.stroke({ width: 2, color: PALETTE.gold })

		const label = createText(options.name.toUpperCase(), 'label', { fontSize: 20 })
		label.anchor.set(0.5, 0)
		label.y = 26

		const markers = new Graphics()
		const spacing = 26
		options.markers.forEach((color, i) => {
			const x = (i - (options.markers.length - 1) / 2) * spacing
			markers.circle(x, 2, 8).fill(color).stroke({ width: 2, color: PALETTE.goldLight })
		})

		this.addChild(this.handle, base, hub, label, markers)

		this.eventMode = 'static'
		this.cursor = 'pointer'
		this.hitArea = new Rectangle(-80, -200, 160, 260)
		this.on('pointerover', () => this.enabledValue && options.audio.play('hover'))
		this.on('pointertap', this.pull, this)
	}

	set enabled(value: boolean) {
		this.enabledValue = value
		this.eventMode = value ? 'static' : 'none'
		this.alpha = value ? 1 : 0.55
	}

	private async pull(): Promise<void> {
		if (this.busy || !this.enabledValue) return
		this.busy = true
		const { tweens, audio, onPull } = this.options

		audio.play('lever')
		await tweens.to(this.handle, { rotation: PULLED_ANGLE }, { duration: 220, ease: easeOutCubic })
		onPull()
		await tweens.to(this.handle, { rotation: REST_ANGLE }, { duration: 520, ease: easeOutBack })
		this.busy = false
	}
}
