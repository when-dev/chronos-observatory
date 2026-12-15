import { Container, Graphics, Rectangle, Sprite, type Ticker } from 'pixi.js'
import { Backdrop, FLOOR_Y } from '../art/Backdrop'
import { archPath, createGear } from '../art/ornaments'
import { DESIGN_HEIGHT, DESIGN_WIDTH, PALETTE } from '../config'
import { easeOutCubic } from '../core/easing'
import type { GameContext } from '../core/GameContext'
import type { RoomId } from '../core/SaveSystem'
import { Tweener } from '../core/Tweener'
import { Inspectable } from '../entities/Inspectable'
import { Beam } from '../fx/Beam'
import { DustMotes } from '../fx/DustMotes'
import { SparkBurst } from '../fx/SparkBurst'
import { createGlow, getVignetteTexture } from '../fx/textures'
import { Button } from '../ui/Button'
import { Caption } from '../ui/Caption'
import { JournalOverlay } from '../ui/JournalOverlay'
import { createText } from '../ui/text'
import type { Scene } from './Scene'

interface DoorInfo {
	id: RoomId
	name: string
	accent: number
	x: number
	lockedText: string
}

const DOORS: DoorInfo[] = [
	{
		id: 'astrolabe',
		name: 'The Sphaira',
		accent: PALETTE.turquoise,
		x: 660,
		lockedText: '',
	},
	{
		id: 'gallery',
		name: 'Mirror Gallery',
		accent: PALETTE.azure,
		x: 960,
		lockedText:
			'The gallery doors are sealed by a dark lens. Perhaps the astrolabe could light it.',
	},
	{
		id: 'orrery',
		name: 'Orrery Dome',
		accent: PALETTE.amber,
		x: 1260,
		lockedText:
			'Heavy gears hold this door shut. They turn only when light flows through the gallery.',
	},
]

const DOOR_HALF_WIDTH = 120
const ROSE = { x: DESIGN_WIDTH / 2, y: 272, radius: 78 }
const DOOR_SPRING_Y = 520

interface DoorView {
	info: DoorInfo
	glow: Sprite
	baseGlow: number
	hovered: boolean
}

export class AtriumScene implements Scene {
	readonly view = new Container()
	private readonly tweens = new Tweener()
	private readonly backdrop = new Backdrop({ accent: PALETTE.turquoise, window: false, seed: 3 })
	private readonly dust: DustMotes
	private readonly fx = new SparkBurst()
	private readonly caption: Caption
	private readonly journal: JournalOverlay
	private readonly doors: DoorView[] = []
	private readonly gears: Graphics[] = []
	private readonly inspectable: Inspectable
	private readonly telescopeBeam = new Beam(PALETTE.amber, false)
	private readonly soundButton: Button
	private shownMuted: boolean
	private time = 0

	constructor(private readonly context: GameContext) {
		const { state } = context
		this.dust = new DustMotes(40, { x: 0, y: 120, width: DESIGN_WIDTH, height: 900 }, PALETTE.amber)
		this.caption = new Caption(this.tweens, 995)
		this.journal = new JournalOverlay(context, this.tweens)

		const stage = new Container()
		stage.addChild(this.createRoseWindow())

		for (const door of DOORS) stage.addChild(this.createDoor(door))

		// Once every chamber is restored, the rose window becomes the Great Telescope's eye
		this.telescopeBeam.visible = state.allSolved
		this.telescopeBeam.setPath([
			{ x: ROSE.x, y: ROSE.y },
			{ x: ROSE.x, y: -40 },
		])
		stage.addChildAt(this.telescopeBeam, 0)

		this.inspectable = new Inspectable({
			kind: 'plaque',
			audio: context.audio,
			onInspect: () =>
				this.caption.show(
					'Villa Varenna, raised in 1571 upon the ruins of a sanctuary of Chronos. Three chambers below feed light to the Great Telescope: the Sphaira, the Mirrors and the Orrery. Lucia Varenna restored them all, and then she vanished.',
					0,
				),
		})
		this.inspectable.position.set(300, 834)
		stage.addChild(this.inspectable)

		const ui = new Container()
		const strip = new Graphics()
			.rect(0, 0, DESIGN_WIDTH, 104)
			.fill({ color: PALETTE.night, alpha: 0.82 })
			.moveTo(0, 104)
			.lineTo(DESIGN_WIDTH, 104)
			.stroke({ width: 2, color: PALETTE.bronze, alpha: 0.7 })
		const title = createText('THE ATRIUM', 'heading', { fontSize: 32 })
		title.position.set(48, 14)
		const solvedCount = DOORS.filter(door => state.isSolved(door.id)).length
		const objective = createText(
			state.allSolved
				? 'Every chamber is restored. The Great Telescope awaits.'
				: `Chambers restored: ${solvedCount} of ${DOORS.length}. Choose a door.`,
			'italic',
			{ fontSize: 24 },
		)
		objective.alpha = 0.9
		objective.position.set(50, 60)

		this.shownMuted = context.audio.muted
		this.soundButton = new Button({
			label: this.soundLabel(),
			audio: context.audio,
			width: 170,
			height: 54,
			fontSize: 18,
			onClick: () => context.toggleMute(),
		})
		this.soundButton.position.set(DESIGN_WIDTH - 280, 52)
		const menu = new Button({
			label: 'TITLE',
			audio: context.audio,
			width: 150,
			height: 54,
			fontSize: 18,
			onClick: () => context.goTo('title'),
		})
		menu.position.set(DESIGN_WIDTH - 110, 52)
		const journalButton = new Button({
			label: 'JOURNAL',
			audio: context.audio,
			width: 180,
			height: 54,
			fontSize: 18,
			onClick: () => this.journal.open(),
		})
		journalButton.position.set(DESIGN_WIDTH - 465, 52)
		ui.addChild(strip, title, objective, journalButton, this.soundButton, menu)

		if (state.allSolved) {
			const ascend = new Button({
				label: 'ASCEND TO THE TELESCOPE',
				audio: context.audio,
				width: 460,
				height: 68,
				onClick: () => context.goTo('finale'),
			})
			ascend.position.set(DESIGN_WIDTH / 2, 990)
			ui.addChild(ascend)
		}
		ui.addChild(this.caption, this.journal)

		const vignette = new Sprite(getVignetteTexture())
		vignette.width = DESIGN_WIDTH
		vignette.height = DESIGN_HEIGHT

		this.view.addChild(this.backdrop, stage, this.fx, this.dust, vignette, ui)

		// The journey begins with Lucia's letter
		if (!state.hasPage('letter')) {
			void this.tweens.wait(900).then(() => {
				state.addPage('letter')
				this.journal.open('letter')
				this.caption.show(
					'Lucia’s letter has been added to your journal. Begin with the Hall of the Sphaira.',
					8000,
				)
			})
		}
	}

	update(ticker: Ticker): void {
		const dt = ticker.deltaMS
		this.time += dt / 1000
		this.tweens.update(dt)
		this.backdrop.update(dt)
		this.dust.update(dt)
		this.fx.update(dt)
		this.caption.update(dt)
		this.inspectable.update(dt)
		this.telescopeBeam.update(dt)

		const spin = this.context.state.allSolved ? 0.6 : 0.08
		this.gears.forEach(
			(gear, i) => (gear.rotation += (i % 2 === 0 ? 1 : -1.6) * spin * (dt / 1000)),
		)

		for (const door of this.doors) {
			const pulse = 0.85 + 0.15 * Math.sin(this.time * 2 + door.info.x)
			const target = door.baseGlow * pulse * (door.hovered ? 1.6 : 1)
			door.glow.alpha += (target - door.glow.alpha) * 0.15
		}

		if (this.shownMuted !== this.context.audio.muted) {
			this.shownMuted = this.context.audio.muted
			this.soundButton.label = this.soundLabel()
		}
	}

	destroy(): void {
		this.tweens.clear()
		this.view.destroy({ children: true, context: true })
	}

	private soundLabel(): string {
		return this.context.audio.muted ? 'SOUND OFF' : 'SOUND ON'
	}

	private createDoor(info: DoorInfo): Container {
		const { state, audio } = this.context
		const unlocked = state.isUnlocked(info.id)
		const solved = state.isSolved(info.id)
		const door = new Container()
		const { x } = info
		const radius = DOOR_HALF_WIDTH
		const bottom = FLOOR_Y

		const opening = new Graphics()
		archPath(opening, x, DOOR_SPRING_Y, radius, bottom).fill(
			unlocked ? PALETTE.night : PALETTE.stoneDark,
		)

		const glow = createGlow(info.accent, 210, 0)
		glow.position.set(x, DOOR_SPRING_Y + 90)

		const art = new Graphics()
		if (unlocked) {
			// Open doorway: light spills from the chamber beyond
			archPath(art, x, DOOR_SPRING_Y, radius - 18, bottom).fill({ color: info.accent, alpha: 0.12 })
			for (let i = 0; i < 5; i++) {
				art.moveTo(x - 80 + i * 40, bottom).lineTo(x - 30 + i * 15, DOOR_SPRING_Y - 60)
			}
			art.stroke({ width: 10, color: info.accent, alpha: 0.06 })
		} else {
			// Two closed leaves with brass studs and a lock plate
			for (const side of [-1, 1]) {
				const left = side < 0 ? x - radius + 10 : x + 2
				art
					.rect(left, DOOR_SPRING_Y - 20, radius - 12, bottom - DOOR_SPRING_Y + 20)
					.fill(PALETTE.stone)
				for (let row = 0; row < 6; row++) {
					for (let col = 0; col < 3; col++) {
						art
							.circle(left + 18 + col * 38, DOOR_SPRING_Y + 20 + row * 56, 3.5)
							.fill(PALETTE.goldDark)
					}
				}
			}
			archPath(art, x, DOOR_SPRING_Y, radius - 10, DOOR_SPRING_Y).fill(PALETTE.stone)
			const plateY = DOOR_SPRING_Y + 120
			art
				.roundRect(x - 26, plateY, 52, 70, 8)
				.fill(PALETTE.goldDark)
				.stroke({ width: 3, color: PALETTE.gold })
			art.circle(x, plateY + 25, 8).fill(PALETTE.night)
			art
				.poly([x - 5, plateY + 28, x + 5, plateY + 28, x + 3, plateY + 50, x - 3, plateY + 50])
				.fill(PALETTE.night)
		}

		// Stone surround with gilded edge and a sigil medallion over the arch
		archPath(art, x, DOOR_SPRING_Y, radius + 12, bottom).stroke({
			width: 24,
			color: PALETTE.stoneLight,
		})
		archPath(art, x, DOOR_SPRING_Y, radius, bottom).stroke({ width: 4, color: PALETTE.gold })
		art
			.circle(x, DOOR_SPRING_Y - radius - 6, 34)
			.fill(PALETTE.goldDark)
			.stroke({ width: 3, color: PALETTE.gold })
		this.drawSigil(
			art,
			info.id,
			x,
			DOOR_SPRING_Y - radius - 6,
			unlocked ? info.accent : PALETTE.stoneEdge,
		)

		const name = createText(info.name.toUpperCase(), 'label', { fontSize: 22 })
		name.anchor.set(0.5, 0)
		name.position.set(x, bottom + 18)
		const status = createText(solved ? 'Restored' : unlocked ? 'Open' : 'Sealed', 'italic', {
			fontSize: 24,
			fill: solved ? PALETTE.emerald : unlocked ? PALETTE.ivory : PALETTE.coral,
		})
		status.anchor.set(0.5, 0)
		status.position.set(x, bottom + 50)

		door.addChild(opening, glow, art, name, status)

		const view: DoorView = {
			info,
			glow,
			baseGlow: unlocked ? (solved ? 0.35 : 0.6) : 0.05,
			hovered: false,
		}
		this.doors.push(view)

		if (solved) {
			const halo = createGlow(PALETTE.emerald, 60, 0.7)
			halo.position.set(x, DOOR_SPRING_Y - radius - 6)
			door.addChild(halo)
		}

		door.eventMode = 'static'
		door.cursor = 'pointer'
		door.hitArea = new Rectangle(
			x - radius,
			DOOR_SPRING_Y - radius - 40,
			radius * 2,
			bottom - DOOR_SPRING_Y + radius + 110,
		)
		door.on('pointerover', () => {
			view.hovered = unlocked
			if (unlocked) audio.play('hover')
		})
		door.on('pointerout', () => (view.hovered = false))
		door.on('pointertap', () => {
			if (unlocked) {
				audio.play('click')
				this.fx.burst(x, DOOR_SPRING_Y + 90, { count: 24, color: info.accent, speed: 200 })
				this.context.goTo(info.id)
			} else {
				audio.play('locked')
				door.x = 0
				void this.tweens
					.to(door, { x: 6 }, { duration: 60 })
					.then(() => this.tweens.to(door, { x: -6 }, { duration: 90 }))
					.then(() => this.tweens.to(door, { x: 0 }, { duration: 70, ease: easeOutCubic }))
				this.caption.show(info.lockedText, 6000)
			}
		})

		return door
	}

	private drawSigil(g: Graphics, id: RoomId, x: number, y: number, color: number): void {
		if (id === 'astrolabe') {
			g.circle(x, y, 20).stroke({ width: 3, color })
			g.circle(x, y, 11).stroke({ width: 3, color })
			g.circle(x, y, 4).fill(color)
		} else if (id === 'gallery') {
			g.poly([x, y - 20, x + 16, y, x, y + 20, x - 16, y]).stroke({ width: 3, color })
			g.moveTo(x - 10, y + 10)
				.lineTo(x + 10, y - 10)
				.stroke({ width: 3, color })
		} else {
			g.circle(x, y, 7).fill(color)
			g.circle(x, y, 18).stroke({ width: 2, color })
			g.circle(x + 18, y, 4).fill(color)
			g.circle(x - 9, y - 15, 3.5).fill(color)
		}
	}

	private createRoseWindow(): Container {
		const rose = new Container()
		const { x: cx, y: cy, radius } = ROSE
		const active = this.context.state.allSolved
		const g = new Graphics()
			.circle(cx, cy, radius)
			.fill({ color: active ? 0x3a2a10 : 0x0b2a44 })
			.circle(cx, cy, radius)
			.stroke({ width: 20, color: PALETTE.stoneLight })
			.circle(cx, cy, radius - 8)
			.stroke({ width: 4, color: PALETTE.gold })
		for (let i = 0; i < 16; i++) {
			const angle = (i / 16) * Math.PI * 2
			g.moveTo(cx + Math.cos(angle) * 24, cy + Math.sin(angle) * 24).lineTo(
				cx + Math.cos(angle) * (radius - 10),
				cy + Math.sin(angle) * (radius - 10),
			)
		}
		g.stroke({ width: 4, color: PALETTE.stoneDark })
		g.circle(cx, cy, 24)
			.fill(active ? PALETTE.amber : PALETTE.goldDark)
			.stroke({ width: 3, color: PALETTE.gold })
		const haze = createGlow(
			active ? PALETTE.amber : PALETTE.turquoise,
			active ? 220 : 130,
			active ? 0.6 : 0.25,
		)
		haze.position.set(cx, cy)
		rose.addChild(g, haze)

		// Clockwork visible through the masonry: the atrium's heartbeat
		for (const [x, y, r, teeth] of [
			[cx - 180, 262, 50, 14],
			[cx - 112, 318, 28, 10],
			[cx + 180, 262, 50, 14],
			[cx + 112, 318, 28, 10],
		]) {
			const gear = createGear(r, teeth)
			gear.position.set(x, y)
			gear.alpha = 0.85
			this.gears.push(gear)
			rose.addChild(gear)
		}
		return rose
	}
}
