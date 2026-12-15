import { Container, Sprite, type Ticker } from 'pixi.js'
import { Starfield } from '../art/Starfield'
import { DESIGN_HEIGHT, DESIGN_WIDTH, PALETTE } from '../config'
import { easeOutCubic } from '../core/easing'
import type { GameContext } from '../core/GameContext'
import { Tweener } from '../core/Tweener'
import { AstralRing } from '../entities/AstralRing'
import { DustMotes } from '../fx/DustMotes'
import { createGlow, getVignetteTexture } from '../fx/textures'
import { Button } from '../ui/Button'
import { createText } from '../ui/text'
import type { Scene } from './Scene'

const CENTER = { x: 960, y: 430 }

export class TitleScene implements Scene {
	readonly view = new Container()
	private readonly tweens = new Tweener()
	private readonly sky = new Starfield(101)
	private readonly dust: DustMotes
	private readonly rings: { ring: AstralRing; speed: number }[] = []
	private readonly coreGlow: Sprite
	private time = 0

	constructor(private readonly context: GameContext) {
		this.dust = new DustMotes(
			60,
			{ x: 0, y: 0, width: DESIGN_WIDTH, height: DESIGN_HEIGHT },
			PALETTE.turquoise,
		)

		const armillary = new Container()
		armillary.alpha = 0.32
		;[
			{ radius: 150, speed: 0.12 },
			{ radius: 225, speed: -0.07 },
			{ radius: 300, speed: 0.04 },
		].forEach(({ radius, speed }, index) => {
			const ring = new AstralRing({
				radius,
				thickness: 30,
				gapAngle: 0.3,
				accent: PALETTE.turquoise,
			})
			ring.position.set(CENTER.x, CENTER.y)
			ring.rotation = index * 1.7
			this.rings.push({ ring, speed })
			armillary.addChild(ring)
		})

		this.coreGlow = createGlow(PALETTE.turquoise, 260, 0.35)
		this.coreGlow.position.set(CENTER.x, CENTER.y)

		const title = createText('CHRONOS', 'display')
		title.anchor.set(0.5)
		title.position.set(CENTER.x + 13, CENTER.y - 10)

		const subtitle = createText('THE LOST OBSERVATORY', 'heading', {
			fontSize: 30,
			letterSpacing: 16,
			fill: PALETTE.ivory,
		})
		subtitle.anchor.set(0.5)
		subtitle.position.set(CENTER.x + 8, CENTER.y + 92)

		const menu = new Container()
		const buttons = this.createButtons()
		buttons.forEach((button, index) => {
			button.position.set(CENTER.x, 790 + index * 86)
			menu.addChild(button)
		})

		const footer = createText(
			'Drag and click the mechanisms  ·  M toggles sound  ·  Esc returns to the Atrium',
			'italic',
			{
				fontSize: 22,
			},
		)
		footer.anchor.set(0.5)
		footer.alpha = 0.6
		footer.position.set(CENTER.x, 1030)

		const vignette = new Sprite(getVignetteTexture())
		vignette.width = DESIGN_WIDTH
		vignette.height = DESIGN_HEIGHT

		this.view.addChild(
			this.sky,
			this.coreGlow,
			armillary,
			this.dust,
			vignette,
			title,
			subtitle,
			menu,
			footer,
		)

		// Gentle entrance
		for (const [item, delay] of [
			[title, 200],
			[subtitle, 500],
			[menu, 800],
			[footer, 1100],
		] as const) {
			const finalAlpha = item.alpha
			item.alpha = 0
			item.y += 18
			void this.tweens.to(
				item,
				{ alpha: finalAlpha, y: item.y - 18 },
				{ duration: 1000, delay, ease: easeOutCubic },
			)
		}
	}

	update(ticker: Ticker): void {
		const dt = ticker.deltaMS
		this.time += dt / 1000
		this.tweens.update(dt)
		this.sky.update(dt)
		this.dust.update(dt)
		for (const { ring, speed } of this.rings) ring.rotation += speed * (dt / 1000)
		this.coreGlow.alpha = 0.3 + 0.1 * Math.sin(this.time * 1.2)
	}

	destroy(): void {
		this.tweens.clear()
		this.view.destroy({ children: true, context: true })
	}

	private createButtons(): Button[] {
		const { state, audio } = this.context
		const make = (label: string, onClick: () => void): Button =>
			new Button({ label, audio, width: 360, height: 66, onClick })

		if (!state.hasProgress) {
			return [make('BEGIN THE JOURNEY', () => this.context.goTo('atrium'))]
		}

		return [
			make('CONTINUE', () => this.context.goTo('atrium')),
			make('NEW JOURNEY', () => {
				state.reset()
				this.context.goTo('atrium')
			}),
		]
	}
}
