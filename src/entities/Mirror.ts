import { Circle, Container, Graphics } from 'pixi.js'
import type { AudioEngine } from '../audio/AudioEngine'
import { PALETTE } from '../config'
import { easeOutBack } from '../core/easing'
import type { Tweener } from '../core/Tweener'

export interface MirrorOptions {
	size: number
	/** 0 is '/', 1 is '\'. */
	orientation: number
	audio: AudioEngine
	tweens: Tweener
	onToggle: () => void
	/** An empty turntable: clicks go to `onEmptyClick` until a mirror is mounted. */
	mounted?: boolean
	onEmptyClick?: () => void
}

const SLASH_ANGLE = -Math.PI / 4

/** Rotatable mirror on a brass turntable, seen from above. */
export class Mirror extends Container {
	private readonly plate = new Container()
	private readonly ring = new Graphics()
	private turns: number
	private enabledValue = true
	private mountedValue: boolean

	constructor(private readonly options: MirrorOptions) {
		super()
		const { size } = options
		const half = size / 2

		const turntable = new Graphics()
			.circle(0, 0, half * 0.82)
			.fill({ color: PALETTE.stoneDark, alpha: 0.9 })
			.circle(0, 0, half * 0.82)
			.stroke({ width: 3, color: PALETTE.goldDark })
		for (let i = 0; i < 8; i++) {
			const angle = (i / 8) * Math.PI * 2
			turntable
				.circle(Math.cos(angle) * half * 0.7, Math.sin(angle) * half * 0.7, 2.5)
				.fill(PALETTE.gold)
		}

		this.ring.circle(0, 0, half * 0.86).stroke({ width: 3, color: PALETTE.turquoise, alpha: 0.9 })
		this.ring.alpha = 0

		const length = size * 0.84
		const plateArt = new Graphics()
			.roundRect(-length / 2, -9, length, 18, 9)
			.fill(PALETTE.goldDark)
			.roundRect(-length / 2 + 5, -5, length - 10, 10, 5)
			.fill(0xbfe6f2)
			.moveTo(-length / 2 + 12, -1)
			.lineTo(length / 2 - 12, -1)
			.stroke({ width: 2, color: PALETTE.ivory, alpha: 0.9 })
			.circle(0, 0, 7)
			.fill(PALETTE.gold)
		this.plate.addChild(plateArt)

		this.turns = options.orientation
		this.plate.rotation = SLASH_ANGLE + (this.turns * Math.PI) / 2

		this.mountedValue = options.mounted ?? true
		this.plate.visible = this.mountedValue
		this.addChild(turntable, this.ring, this.plate)

		this.eventMode = 'static'
		this.cursor = 'pointer'
		this.hitArea = new Circle(0, 0, half * 0.9)
		this.on('pointerover', () => {
			if (!this.enabledValue) return
			this.ring.alpha = 1
			options.audio.play('hover')
		})
		this.on('pointerout', () => (this.ring.alpha = 0))
		this.on('pointertap', this.toggle, this)
	}

	set enabled(value: boolean) {
		this.enabledValue = value
		this.eventMode = value ? 'static' : 'none'
		if (!value) this.ring.alpha = 0
	}

	get mounted(): boolean {
		return this.mountedValue
	}

	/** Seats a mirror on the empty turntable, dropping it in with a small bounce. */
	async mount(): Promise<void> {
		this.mountedValue = true
		this.plate.visible = true
		this.plate.alpha = 0
		this.plate.scale.set(1.8)
		const { tweens, audio } = this.options
		audio.play('mirror')
		await Promise.all([
			tweens.to(this.plate, { alpha: 1 }, { duration: 250 }),
			tweens.to(this.plate.scale, { x: 1, y: 1 }, { duration: 500, ease: easeOutBack }),
		])
	}

	private toggle(): void {
		if (!this.enabledValue) return
		if (!this.mountedValue) {
			this.options.onEmptyClick?.()
			return
		}
		this.turns++
		const { tweens, audio, onToggle } = this.options
		tweens.killTweensOf(this.plate)
		void tweens.to(
			this.plate,
			{ rotation: SLASH_ANGLE + (this.turns * Math.PI) / 2 },
			{ duration: 380, ease: easeOutBack },
		)
		audio.play('mirror')
		onToggle()
	}
}
