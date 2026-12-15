import { Container, Graphics, Sprite, type Ticker } from 'pixi.js'
import { Starfield } from '../art/Starfield'
import { DESIGN_HEIGHT, DESIGN_WIDTH, PALETTE } from '../config'
import { easeInOutSine, easeOutCubic } from '../core/easing'
import type { GameContext } from '../core/GameContext'
import { Tweener } from '../core/Tweener'
import { Beam } from '../fx/Beam'
import { SparkBurst } from '../fx/SparkBurst'
import { createGlow, getVignetteTexture } from '../fx/textures'
import { Button } from '../ui/Button'
import { createText } from '../ui/text'
import type { Scene } from './Scene'

/** The Hourglass constellation that the restored telescope reveals. */
const CONSTELLATION = [
	{ x: 760, y: 140 },
	{ x: 1160, y: 140 },
	{ x: 1010, y: 300 },
	{ x: 960, y: 360 },
	{ x: 910, y: 300 },
	{ x: 760, y: 140 },
	{ x: 910, y: 420 },
	{ x: 760, y: 580 },
	{ x: 1160, y: 580 },
	{ x: 1010, y: 420 },
	{ x: 1160, y: 140 },
]
const EYEPIECE = { x: 960, y: 900 }

export class FinaleScene implements Scene {
	readonly view = new Container()
	private readonly tweens = new Tweener()
	private readonly sky = new Starfield(907, PALETTE.amber)
	private readonly beam = new Beam(PALETTE.amber, false)
	private readonly sparks = new SparkBurst()
	private readonly lines = new Graphics()
	private readonly starGlows: Sprite[] = []
	private time = 0
	private sparkTimer = 0

	constructor(private readonly context: GameContext) {
		context.state.markFinished()
		context.state.addPage('last-page')
		context.audio.play('solved')

		const vignette = new Sprite(getVignetteTexture())
		vignette.width = DESIGN_WIDTH
		vignette.height = DESIGN_HEIGHT

		this.beam.setPath([EYEPIECE, { x: EYEPIECE.x, y: -40 }])
		this.beam.alpha = 0
		this.lines.blendMode = 'add'

		for (const point of CONSTELLATION.slice(0, -1)) {
			const glow = createGlow(PALETTE.goldLight, 26, 0)
			glow.position.set(point.x, point.y)
			this.starGlows.push(glow)
		}

		const heading = createText('THE SKY REMEMBERS', 'heading', { fontSize: 56, letterSpacing: 14 })
		heading.anchor.set(0.5)
		heading.position.set(DESIGN_WIDTH / 2, 668)

		const body = createText(
			'The Sphaira shows the sky exactly as it was on the night it was made.\n' +
				'Somewhere beneath it, Lucia Varenna is asking an old man what he is drawing.',
			'body',
			{ align: 'center', fontSize: 30 },
		)
		body.anchor.set(0.5, 0)
		body.position.set(DESIGN_WIDTH / 2, 718)

		const note = createText('Her last page has been added to your journal.', 'italic', {
			fontSize: 24,
			fill: PALETTE.goldLight,
		})
		note.anchor.set(0.5, 0)
		note.alpha = 0.85
		note.position.set(DESIGN_WIDTH / 2, 830)

		const toAtrium = new Button({
			label: 'RETURN TO THE ATRIUM',
			audio: context.audio,
			width: 400,
			height: 64,
			onClick: () => context.goTo('atrium'),
		})
		toAtrium.position.set(DESIGN_WIDTH / 2 - 220, 944)
		const toTitle = new Button({
			label: 'TITLE',
			audio: context.audio,
			width: 240,
			height: 64,
			onClick: () => context.goTo('title'),
		})
		toTitle.position.set(DESIGN_WIDTH / 2 + 200, 944)

		const credits = createText(
			'CHRONOS — The Lost Observatory  ·  built with PixiJS 8 and TypeScript',
			'italic',
			{
				fontSize: 20,
			},
		)
		credits.anchor.set(0.5)
		credits.alpha = 0.5
		credits.position.set(DESIGN_WIDTH / 2, 1046)

		const text = new Container()
		text.addChild(heading, body, note, toAtrium, toTitle, credits)
		text.alpha = 0

		this.view.addChild(
			this.sky,
			this.beam,
			this.lines,
			...this.starGlows,
			this.sparks,
			vignette,
			text,
		)

		void this.play(text)
	}

	update(ticker: Ticker): void {
		const dt = ticker.deltaMS
		this.time += dt / 1000
		this.tweens.update(dt)
		this.sky.update(dt)
		this.beam.update(dt)
		this.sparks.update(dt)

		// A slow fountain of sparks rising from the eyepiece
		this.sparkTimer -= dt
		if (this.sparkTimer <= 0 && this.beam.alpha > 0.5) {
			this.sparkTimer = 140
			this.sparks.burst(EYEPIECE.x, EYEPIECE.y, {
				count: 3,
				color: PALETTE.amber,
				speed: 260,
				angle: -Math.PI / 2,
				spread: 0.5,
				life: 1600,
			})
		}
	}

	destroy(): void {
		this.tweens.clear()
		this.view.destroy({ children: true, context: true })
	}

	private async play(text: Container): Promise<void> {
		await this.tweens.wait(600)
		this.context.audio.play('door')
		await this.tweens.to(this.beam, { alpha: 1 }, { duration: 1400, ease: easeInOutSine })

		// Trace the constellation star by star
		for (let i = 1; i < CONSTELLATION.length; i++) {
			const from = CONSTELLATION[i - 1]
			const to = CONSTELLATION[i]
			const glow = this.starGlows[(i - 1) % this.starGlows.length]
			void this.tweens.to(glow, { alpha: 1 }, { duration: 400 })
			await this.tweens.tween({
				duration: 260,
				onUpdate: t => {
					this.drawConstellation(i - 1, {
						x: from.x + (to.x - from.x) * t,
						y: from.y + (to.y - from.y) * t,
					})
				},
			})
			this.context.audio.play('star')
		}

		// The beam has done its work; fade it so it never cuts through the closing text
		await this.tweens.to(this.beam, { alpha: 0 }, { duration: 900 })
		this.beam.visible = false
		await this.tweens.to(text, { alpha: 1 }, { duration: 1200, ease: easeOutCubic })
	}

	private drawConstellation(completed: number, head: { x: number; y: number }): void {
		const g = this.lines.clear()
		g.moveTo(CONSTELLATION[0].x, CONSTELLATION[0].y)
		for (let i = 1; i <= completed; i++) g.lineTo(CONSTELLATION[i].x, CONSTELLATION[i].y)
		g.lineTo(head.x, head.y)
		g.stroke({ width: 8, color: PALETTE.amber, alpha: 0.2, cap: 'round', join: 'round' })
		g.moveTo(CONSTELLATION[0].x, CONSTELLATION[0].y)
		for (let i = 1; i <= completed; i++) g.lineTo(CONSTELLATION[i].x, CONSTELLATION[i].y)
		g.lineTo(head.x, head.y)
		g.stroke({ width: 2, color: PALETTE.goldLight, alpha: 0.9, cap: 'round', join: 'round' })
	}
}
