import { Circle, Container, Graphics, Rectangle, type Sprite, type Ticker } from 'pixi.js'
import {
	createLensFrame,
	drawMeander,
	horizontalGradient,
	verticalGradient,
} from '../art/ornaments'
import { SYMBOLS, drawSymbol } from '../art/symbols'
import { PALETTE } from '../config'
import { easeInOutSine, easeOutBack, easeOutCubic } from '../core/easing'
import type { GameContext } from '../core/GameContext'
import { Mirror } from '../entities/Mirror'
import { Beam } from '../fx/Beam'
import { createGlow } from '../fx/textures'
import {
	GALLERY_LEVEL,
	getGridSize,
	getRotatableMirrors,
	traceBeam,
	type BeamTrace,
} from '../puzzles/BeamPuzzle'
import { restoreSteps } from '../puzzles/math'
import { isCodeCorrect } from '../puzzles/sequences'
import { CloseUp } from '../ui/CloseUp'
import { createText } from '../ui/text'
import { RoomScene } from './RoomScene'

const CELL = 104
const GRID = getGridSize(GALLERY_LEVEL)
const ORIGIN = { x: 960 - (GRID.cols * CELL) / 2, y: 268 }
const CRYSTAL_COLORS: Record<string, number> = { A: PALETTE.amber, B: PALETTE.coral }
const SOLUTION = [0, 1, 0, 0, 0, 0]

/** The turntable in the top row has lost its mirror; it lies in the fountain. */
const MISSING_MIRROR = 1
const PYXIS = { x: 300, y: 905 }
const BRAZIER = { x: 295, y: 610 }
const FOUNTAIN = { x: 1625, rimY: 735 }
const VALVE = { x: 1625, y: 862 }
const PINAX = { x: 1625, y: 360 }
const VALVE_TURNS = 4
/** Dials on the pyxis: moon, star, sun — the order painted on the pinax. */
const PYXIS_CODE = [1, 2, 0]

const FLAG = {
	pyxisOpen: 'pyxis-open',
	taperTaken: 'taper-taken',
	lampLit: 'lamp-lit',
	mirrorTaken: 'mirror-taken',
	mirrorMounted: 'mirror-mounted',
}

function cellCenter(x: number, y: number): { x: number; y: number } {
	return { x: ORIGIN.x + (x + 0.5) * CELL, y: ORIGIN.y + (y + 0.5) * CELL }
}

interface CrystalView {
	id: string
	glow: Sprite
	gem: Graphics
	lit: boolean
}

/**
 * The second chamber. Two threads must be pulled before the mirror puzzle
 * can even be attempted:
 *   Light  — read the painted pinax, open the dial-locked pyxis, take the
 *            taper, light it at the brazier, then light the gallery lamp.
 *   Mirror — turn the fountain valve until the basin drains, take the bronze
 *            mirror from its bed of silt and seat it on the empty turntable.
 * Then the mirrors carry the light through both crystals into the floor lens,
 * and for a moment the gallery shows the harbour as it was.
 */
export class MirrorGallery extends RoomScene {
	private readonly orientations: number[]
	private readonly mirrors: Mirror[] = []
	private readonly crystals: CrystalView[] = []
	private readonly beam = new Beam(PALETTE.azure)
	private readonly targetGlow: Sprite
	private readonly lampGlow: Sprite
	private readonly lampFlame = new Graphics()
	private readonly water = new Graphics()
	private readonly stream = new Graphics()
	private readonly basinMirror = new Container()
	private readonly valve = new Container()
	private readonly vision = new Container()
	private readonly pyxisLid = new Container()
	private readonly pyxisTaper = new Container()
	private readonly pyxisCloseUp: CloseUp
	private readonly pinaxCloseUp: CloseUp
	private readonly dials: number[] = [0, 0, 0]
	private readonly dialFaces: Container[] = []
	private valveTurns: number
	private trace: BeamTrace
	private busy = false
	private time = 0

	constructor(context: GameContext) {
		super(context, {
			id: 'gallery',
			title: 'The Mirror Gallery',
			objective: 'Light the gallery lamp and guide its light into the floor lens.',
			accent: PALETTE.azure,
			seed: 23,
			niches: [true, false],
			rewardPage: 'mirrors',
			continueAt: { x: 1225, y: 905 },
			intro:
				'Mirrors stand on bronze turntables, waiting for light. But the gallery lamp is cold, and one turntable stands empty.',
			hints: [],
		})

		const { state } = context
		this.orientations = this.solved
			? [...SOLUTION]
			: restoreSteps(state.getRoomState('gallery'), GALLERY_LEVEL.initial, 2)
		this.valveTurns = this.solved
			? VALVE_TURNS
			: Math.min(VALVE_TURNS, state.getRoomState('gallery-valve')?.[0] ?? 0)

		this.stage.addChild(this.createFloorGrid())

		const target = cellCenter(GALLERY_LEVEL.target.col, GALLERY_LEVEL.target.row)
		const lens = createLensFrame(34)
		lens.position.set(target.x, target.y)
		this.targetGlow = createGlow(PALETTE.amber, 160, 0)
		this.targetGlow.position.copyFrom(lens.position)
		this.stage.addChild(lens, this.targetGlow)

		this.createPillarsAndCrystals()
		this.stage.addChild(this.beam)

		getRotatableMirrors(GALLERY_LEVEL).forEach((cell, index) => {
			const isMissing = index === MISSING_MIRROR
			const mirror = new Mirror({
				size: CELL,
				orientation: this.orientations[index],
				audio: context.audio,
				tweens: this.tweens,
				mounted: !isMissing || this.hasFlag(FLAG.mirrorMounted) || this.solved,
				onToggle: () => this.toggleMirror(index),
				onEmptyClick: () => void this.useTurntable(index),
			})
			const center = cellCenter(cell.col, cell.row)
			mirror.position.set(center.x, center.y)
			mirror.enabled = !this.solved
			this.mirrors.push(mirror)
			this.stage.addChild(mirror)
		})

		this.lampGlow = createGlow(PALETTE.azure, 120, 0)
		this.stage.addChild(this.createLamp())
		this.createBrazierHotspot()
		this.stage.addChild(this.createFountain(), this.createPinax(), this.createPyxis())
		this.stage.addChild(this.vision)

		this.pyxisCloseUp = this.createPyxisCloseUp()
		this.pinaxCloseUp = this.createPinaxCloseUp()
		this.ui.addChildAt(this.pyxisCloseUp, this.ui.getChildIndex(this.journal))
		this.ui.addChildAt(this.pinaxCloseUp, this.ui.getChildIndex(this.journal))

		this.trace = this.computeTrace()
		this.restoreProgress()
		this.start()

		// A visit that ended during the vision picks up where it stopped
		if (!this.solved && this.trace.solved && this.hasFlag(FLAG.lampLit)) {
			void this.tweens.wait(800).then(() => this.onSolved())
		}
	}

	protected override getHints(): string[] {
		const { state } = this.context
		if (!this.hasFlag(FLAG.lampLit)) {
			if (state.hasItem('lit-taper'))
				return ['Use the burning taper on the cold lamp at the left end of the gallery.']
			if (state.hasItem('taper')) {
				return ['A cold taper will not light the lamp. The brazier in the left niche is burning.']
			}
			return [
				'The lamp at the left end of the gallery is cold. Something nearby must hold a flame.',
				'The small bronze box on the floor is locked by three dials. The painted tablet on the right wall shows three symbols.',
				'Set the dials to moon, star and sun — the order in which the tablet paints them.',
			]
		}
		if (!this.hasFlag(FLAG.mirrorMounted)) {
			if (state.hasItem('speculum')) {
				return ['Select the bronze mirror and place it on the empty turntable in the top row.']
			}
			if (this.valveTurns >= VALVE_TURNS)
				return ['The basin is empty now. Take what lies at the bottom.']
			return [
				'One turntable stands empty. Something bronze glints at the bottom of the fountain on the right.',
				'Turn the bronze valve beneath the fountain until the basin drains.',
			]
		}
		return [
			'Click a mirror to turn it a quarter turn. Pillars swallow the light; crystals let it pass and begin to sing.',
			'The lens lies below the lower-left mirror. The light must arrive there last, after visiting both crystals.',
			'Send the light up first, across the top row through the amber crystal, then down the far side and back along the bottom row.',
		]
	}

	protected onUpdate(ticker: Ticker): void {
		const dt = ticker.deltaMS
		this.time += dt / 1000
		this.beam.update(dt)

		const lit = this.hasFlag(FLAG.lampLit)
		this.lampGlow.alpha = lit
			? 0.75 + 0.15 * Math.sin(this.time * 7) * Math.sin(this.time * 3.1)
			: 0
		this.lampFlame.scale.y = 1 + 0.12 * Math.sin(this.time * 11)

		for (const crystal of this.crystals) {
			const target = crystal.lit
				? 0.85 + 0.15 * Math.sin(this.time * 4 + crystal.id.charCodeAt(0))
				: 0.12
			crystal.glow.alpha += (target - crystal.glow.alpha) * 0.12
		}

		// Running water: the stream wavers and rings spread on the surface
		if (this.stream.visible) this.stream.scale.x = 1 + 0.15 * Math.sin(this.time * 18)
		this.water.scale.x = 1 + 0.01 * Math.sin(this.time * 2.3)
	}

	private hasFlag(flag: string): boolean {
		return this.context.state.hasFlag('gallery', flag)
	}

	private setFlag(flag: string): void {
		this.context.state.setFlag('gallery', flag)
	}

	private restoreProgress(): void {
		const { state } = this.context
		if (this.solved) {
			for (const flag of Object.values(FLAG)) this.setFlag(flag)
			this.targetGlow.alpha = 0.9
		}

		const pyxisOpen = this.hasFlag(FLAG.pyxisOpen)
		this.pyxisLid.y = pyxisOpen ? -60 : 0
		this.pyxisLid.alpha = pyxisOpen ? 0 : 1
		this.pyxisTaper.visible = pyxisOpen && !this.hasFlag(FLAG.taperTaken)
		if (pyxisOpen) PYXIS_CODE.forEach((value, i) => this.setDial(i, value, false))

		this.lampFlame.visible = this.hasFlag(FLAG.lampLit)

		this.applyWaterLevel(false)
		this.stream.visible = this.valveTurns === 0
		this.valve.rotation = this.valveTurns * (Math.PI / 2)
		this.basinMirror.visible = !this.hasFlag(FLAG.mirrorTaken) && !state.hasItem('speculum')

		this.refreshBeam()
	}

	// --- The light thread ----------------------------------------------------

	private createPinax(): Container {
		const view = new Container()
		const w = 190
		const h = 130
		const art = new Graphics()
			.roundRect(-w / 2 - 10, -h / 2 - 10, w + 20, h + 20, 6)
			.fill(PALETTE.bronzeDark)
			.roundRect(-w / 2, -h / 2, w, h, 4)
			.fill(verticalGradient(0x23365e, 0x111a30))
		art
			.moveTo(-55, 8)
			.lineTo(0, -10)
			.lineTo(55, 8)
			.stroke({ width: 2, color: PALETTE.goldLight, alpha: 0.6 })
		const symbols: [number, (typeof SYMBOLS)[number]][] = [
			[-55, 'moon'],
			[0, 'star'],
			[55, 'sun'],
		]
		for (const [x, name] of symbols) {
			const symbol = drawSymbol(new Graphics(), name, 34, PALETTE.goldLight)
			symbol.position.set(x, x === 0 ? -10 : 8)
			view.addChild(symbol)
		}
		view.addChildAt(art, 0)
		view.position.set(PINAX.x, PINAX.y)
		view.eventMode = 'static'
		view.cursor = 'zoom-in'
		view.hitArea = new Rectangle(-w / 2 - 10, -h / 2 - 10, w + 20, h + 20)
		view.on('pointertap', () => void this.pinaxCloseUp.open())
		return view
	}

	private createPinaxCloseUp(): CloseUp {
		const closeUp = new CloseUp(this.context, this.tweens, {
			title: 'A Painted Pinax',
			width: 820,
			height: 560,
		})
		const art = new Graphics()
			.roundRect(-330, -170, 660, 330, 8)
			.fill(PALETTE.bronzeDark)
			.roundRect(-310, -150, 620, 290, 6)
			.fill(verticalGradient(0x23365e, 0x0f1729))
		art
			.moveTo(-190, 30)
			.lineTo(0, -40)
			.lineTo(190, 30)
			.stroke({ width: 3, color: PALETTE.goldLight, alpha: 0.7 })
		for (let i = 0; i < 40; i++) {
			art
				.circle(-300 + ((i * 97) % 600), -140 + ((i * 53) % 270), 1.5)
				.fill({ color: PALETTE.ivory, alpha: 0.5 })
		}
		closeUp.content.addChild(art)
		for (const [x, y, name] of [
			[-190, 30, 'moon'],
			[0, -40, 'star'],
			[190, 30, 'sun'],
		] as const) {
			const symbol = drawSymbol(new Graphics(), name, 90, PALETTE.goldLight)
			symbol.position.set(x, y)
			closeUp.content.addChild(symbol)
		}
		const caption = createText(
			'Night, then the star of dawn, then day: the road of light.',
			'italic',
			{
				fontSize: 26,
			},
		)
		caption.anchor.set(0.5)
		caption.position.set(0, 200)
		closeUp.content.addChild(caption)
		return closeUp
	}

	private createPyxis(): Container {
		const view = new Container()
		const body = new Graphics()
			.ellipse(0, -8, 62, 14)
			.fill(PALETTE.bronzeDark)
			.rect(-62, -70, 124, 62)
			.fill(
				horizontalGradient([
					PALETTE.bronzeDark,
					PALETTE.bronzeLight,
					PALETTE.bronze,
					PALETTE.bronzeDark,
				]),
			)
			.ellipse(0, -70, 62, 14)
			.fill(0x2a170b)
		drawMeander(body, -54, -52, 108, 14, PALETTE.bronzeDark, 0.9)
		for (let i = 0; i < 3; i++)
			body
				.circle(-30 + i * 30, -24, 8)
				.fill(PALETTE.night)
				.stroke({ width: 2, color: PALETTE.goldLight })

		// The taper inside, visible once the lid is off
		const taper = new Graphics()
			.roundRect(-6, -96, 12, 40, 3)
			.fill(0xe8c66a)
			.stroke({ width: 1.5, color: 0x9a7a30 })
		this.pyxisTaper.addChild(createGlow(PALETTE.goldLight, 40, 0.4), taper)
		this.pyxisTaper.eventMode = 'static'
		this.pyxisTaper.cursor = 'pointer'
		this.pyxisTaper.hitArea = new Rectangle(-30, -110, 60, 60)
		this.pyxisTaper.on('pointertap', () => void this.takeTaper(this.pyxisTaper))

		const lid = new Graphics()
			.ellipse(0, -70, 66, 16)
			.fill(PALETTE.bronze)
			.stroke({ width: 2, color: PALETTE.bronzeDark })
			.ellipse(0, -76, 18, 8)
			.fill(PALETTE.bronzeLight)
		this.pyxisLid.addChild(lid)

		view.addChild(body, this.pyxisTaper, this.pyxisLid)
		view.position.set(PYXIS.x, PYXIS.y)
		view.eventMode = 'static'
		view.cursor = 'zoom-in'
		view.hitArea = new Rectangle(-70, -100, 140, 100)
		view.on('pointertap', () => {
			if (this.hasFlag(FLAG.pyxisOpen)) return
			void this.pyxisCloseUp.open()
		})
		return view
	}

	private createPyxisCloseUp(): CloseUp {
		const closeUp = new CloseUp(this.context, this.tweens, {
			title: 'A Bronze Pyxis',
			width: 860,
			height: 600,
		})
		const body = new Graphics()
			.roundRect(-300, -150, 600, 320, 18)
			.fill(
				horizontalGradient([
					PALETTE.bronzeDark,
					PALETTE.bronzeLight,
					PALETTE.bronze,
					PALETTE.bronzeDark,
				]),
			)
			.stroke({ width: 3, color: PALETTE.bronzeDark })
		drawMeander(body, -280, -130, 560, 26, PALETTE.bronzeDark, 0.85)
		closeUp.content.addChild(body)

		for (let i = 0; i < 3; i++) {
			const x = -170 + i * 170
			const socket = new Graphics()
				.roundRect(x - 62, -62, 124, 150, 12)
				.fill(PALETTE.night)
				.stroke({ width: 4, color: PALETTE.goldLight })
			closeUp.content.addChild(socket)

			const dialWindow = new Container()
			dialWindow.position.set(x, 13)
			const mask = new Graphics().roundRect(x - 58, -58, 116, 142, 10).fill(0xffffff)
			dialWindow.mask = mask
			closeUp.content.addChild(dialWindow, mask)
			this.dialFaces.push(dialWindow)
			this.setDial(i, 0, false)

			const hit = new Container()
			hit.position.set(x, 13)
			hit.eventMode = 'static'
			hit.cursor = 'pointer'
			hit.hitArea = new Rectangle(-62, -75, 124, 150)
			hit.on('pointertap', () => this.turnDial(i))
			closeUp.content.addChild(hit)

			const arrow = new Graphics().poly([x - 14, 108, x + 14, 108, x, 126]).fill(PALETTE.goldLight)
			closeUp.content.addChild(arrow)
		}

		const note = createText('Click a dial to turn it.', 'italic', { fontSize: 24 })
		note.anchor.set(0.5)
		note.position.set(0, 220)
		closeUp.content.addChild(note)
		return closeUp
	}

	private setDial(index: number, value: number, animate: boolean): void {
		this.dials[index] = value
		const dialWindow = this.dialFaces[index]
		if (!dialWindow) return
		// Fast clicks can leave symbols mid-roll: only the newest one may roll out,
		// everything older is removed at once so faces never pile up
		const existing = [...dialWindow.children]
		const previous = existing.pop()
		for (const old of existing) {
			this.tweens.killTweensOf(old)
			old.destroy()
		}
		if (previous) this.tweens.killTweensOf(previous)

		const symbol = drawSymbol(new Graphics(), SYMBOLS[value], 84, PALETTE.goldLight)
		dialWindow.addChild(symbol)

		if (!animate || !previous) {
			previous?.destroy()
			return
		}
		// The old symbol rolls up out of the window while the new one rolls in
		symbol.y = 140
		void this.tweens.to(symbol, { y: 0 }, { duration: 260, ease: easeOutCubic })
		void this.tweens
			.to(previous, { y: -140 }, { duration: 260, ease: easeOutCubic })
			.then(() => previous.destroy())
	}

	private turnDial(index: number): void {
		if (this.hasFlag(FLAG.pyxisOpen) || this.busy) return
		this.context.audio.play('ratchet')
		this.setDial(index, (this.dials[index] + 1) % SYMBOLS.length, true)
		if (isCodeCorrect(this.dials, PYXIS_CODE)) void this.openPyxis()
	}

	private async openPyxis(): Promise<void> {
		this.busy = true
		this.setFlag(FLAG.pyxisOpen)
		await this.tweens.wait(350)
		this.context.audio.play('chime')
		for (const dialWindow of this.dialFaces) {
			const glow = createGlow(PALETTE.amber, 80, 0)
			dialWindow.addChild(glow)
			void this.tweens.to(glow, { alpha: 0.6 }, { duration: 400 })
		}
		await this.tweens.wait(700)
		this.pyxisCloseUp.close()
		await this.tweens.wait(300)

		// Back in the room: the lid lifts and slides off
		await this.zoomTo(PYXIS.x + 200, PYXIS.y - 160, 1.6, 700)
		this.context.audio.play('slide')
		await this.tweens.to(
			this.pyxisLid,
			{ y: -60, alpha: 0 },
			{ duration: 700, ease: easeInOutSine },
		)
		this.pyxisTaper.visible = true
		this.caption.show('The lid lifts away. Inside lies a single beeswax taper.', 6000)
		this.busy = false
	}

	private async takeTaper(source: Container): Promise<void> {
		if (this.busy) return
		this.setFlag(FLAG.taperTaken)
		await this.pickUp('taper', source)
		if (this.isZoomed) void this.resetCamera()
	}

	private createBrazierHotspot(): void {
		const hotspot = new Container()
		hotspot.position.set(BRAZIER.x, BRAZIER.y)
		hotspot.eventMode = 'static'
		hotspot.cursor = 'pointer'
		hotspot.hitArea = new Circle(0, 0, 70)
		hotspot.on('pointertap', () => void this.useBrazier())
		this.stage.addChild(hotspot)
	}

	private async useBrazier(): Promise<void> {
		if (this.busy) return
		if (!this.consumeSelected('taper')) {
			this.caption.show(
				'The brazier burns hot and steady. Its flame could light almost anything.',
				5000,
			)
			return
		}
		this.busy = true
		this.context.audio.play('whoosh')
		this.fx.burst(BRAZIER.x, BRAZIER.y - 30, {
			count: 26,
			color: PALETTE.amber,
			speed: 180,
			size: 16,
		})
		await this.tweens.wait(300)
		this.context.state.addItem('lit-taper')
		this.inventory.refresh()
		this.caption.show('The wick catches. The taper burns with a small, steady flame.', 5000)
		this.busy = false
	}

	private createLamp(): Container {
		const { x, y } = cellCenter(GALLERY_LEVEL.emitter.col, GALLERY_LEVEL.emitter.row)
		const lamp = new Container()
		const art = new Graphics()
			.roundRect(x - 64, y - 34, 70, 68, 10)
			.fill(PALETTE.bronze)
			.stroke({ width: 3, color: PALETTE.bronzeDark })
			.poly([x + 6, y - 22, x + 30, y - 14, x + 30, y + 14, x + 6, y + 22])
			.fill(PALETTE.bronzeLight)
			.stroke({ width: 2, color: PALETTE.bronzeDark })
			.circle(x - 30, y, 18)
			.fill(0x101820)
			.stroke({ width: 3, color: PALETTE.goldLight })
		this.lampFlame
			.moveTo(0, 8)
			.bezierCurveTo(-9, 2, -5, -10, 0, -16)
			.bezierCurveTo(5, -10, 9, 2, 0, 8)
			.fill(PALETTE.azure)
			.circle(0, 2, 4)
			.fill(PALETTE.ivory)
		this.lampFlame.position.set(x - 30, y + 2)
		this.lampGlow.position.set(x - 30, y)
		lamp.addChild(this.lampGlow, art, this.lampFlame)

		lamp.eventMode = 'static'
		lamp.cursor = 'pointer'
		lamp.hitArea = new Rectangle(x - 70, y - 45, 110, 90)
		lamp.on('pointertap', () => void this.useLamp())
		return lamp
	}

	private async useLamp(): Promise<void> {
		if (this.busy || this.hasFlag(FLAG.lampLit)) return
		if (!this.consumeSelected('lit-taper')) {
			const message = this.context.state.hasItem('taper')
				? 'The taper is cold. It needs a flame of its own first.'
				: 'A bronze lamp aimed down the gallery. Its wick is dry and cold.'
			this.caption.show(message, 5000)
			return
		}
		this.busy = true
		this.setFlag(FLAG.lampLit)
		const { x, y } = cellCenter(GALLERY_LEVEL.emitter.col, GALLERY_LEVEL.emitter.row)
		this.lampFlame.visible = true
		this.lampFlame.scale.set(0.1)
		this.context.audio.play('whoosh')
		this.fx.burst(x - 30, y, { count: 30, color: PALETTE.azure, speed: 200, size: 16 })
		await this.tweens.to(this.lampFlame.scale, { x: 1, y: 1 }, { duration: 500, ease: easeOutBack })

		this.refreshBeam()
		this.beam.alpha = 0
		await this.tweens.to(this.beam, { alpha: 1 }, { duration: 700 })
		this.caption.show('Blue light leaps down the gallery and breaks on the first mirror.', 6000)
		this.busy = false
		if (this.trace.solved) void this.onSolved()
	}

	// --- The mirror thread -------------------------------------------------

	private createFountain(): Container {
		const view = new Container()
		const { x, rimY } = FOUNTAIN

		// Lion-head spout on the wall
		const lion = new Graphics()
			.circle(x, 560, 40)
			.fill(PALETTE.bronze)
			.stroke({ width: 3, color: PALETTE.bronzeDark })
		for (let i = 0; i < 14; i++) {
			const angle = (i / 14) * Math.PI * 2
			lion.circle(x + Math.cos(angle) * 40, 560 + Math.sin(angle) * 40, 9).fill(PALETTE.bronzeDark)
		}
		lion
			.circle(x, 556, 28)
			.fill(PALETTE.bronzeLight)
			.circle(x - 10, 548, 4)
			.fill(PALETTE.bronzeDark)
			.circle(x + 10, 548, 4)
			.fill(PALETTE.bronzeDark)
			.ellipse(x, 572, 10, 6)
			.fill(0x1a0f08)

		this.stream.rect(-3, 0, 6, rimY - 578).fill({ color: 0x9fc6d8, alpha: 0.7 })
		this.stream.position.set(x, 578)

		// Marble labrum: back of the bowl, its contents, then the front lip
		const back = new Graphics().ellipse(x, rimY, 124, 26).fill(PALETTE.marbleShade)
		const interior = new Graphics().ellipse(x, rimY + 2, 112, 20).fill(0x2c2a26)

		const mirrorArt = new Graphics()
			.ellipse(0, 0, 26, 10)
			.fill(PALETTE.bronzeDark)
			.ellipse(0, -1, 21, 7)
			.fill(0xc9d8dc)
		this.basinMirror.addChild(createGlow(PALETTE.goldLight, 40, 0.35), mirrorArt)
		this.basinMirror.position.set(x + 10, rimY + 6)
		this.basinMirror.eventMode = 'static'
		this.basinMirror.cursor = 'pointer'
		this.basinMirror.hitArea = new Circle(0, 0, 40)
		this.basinMirror.on('pointertap', () => void this.takeMirror())

		this.water.position.set(x, rimY + 2)

		const front = new Graphics()
			.moveTo(x - 124, rimY)
			.bezierCurveTo(x - 118, rimY + 70, x + 118, rimY + 70, x + 124, rimY)
			.bezierCurveTo(x + 100, rimY + 26, x - 100, rimY + 26, x - 124, rimY)
			.fill(verticalGradient(PALETTE.marble, PALETTE.marbleShade))
			.stroke({ width: 2, color: PALETTE.marbleDark })
		const pedestal = new Graphics()
			.rect(x - 34, rimY + 50, 68, 120)
			.fill(horizontalGradient([PALETTE.marbleShade, PALETTE.marble, PALETTE.marbleShade]))
			.rect(x - 60, 890, 120, 16)
			.fill(PALETTE.marbleDark)

		const wheel = new Graphics()
			.circle(0, 0, 30)
			.stroke({ width: 6, color: PALETTE.bronze })
			.circle(0, 0, 7)
			.fill(PALETTE.bronzeLight)
		for (let i = 0; i < 4; i++) {
			const angle = (i / 4) * Math.PI * 2
			wheel.moveTo(0, 0).lineTo(Math.cos(angle) * 30, Math.sin(angle) * 30)
			wheel.circle(Math.cos(angle) * 36, Math.sin(angle) * 36, 6).fill(PALETTE.bronzeLight)
		}
		wheel.stroke({ width: 5, color: PALETTE.bronze })
		this.valve.addChild(wheel)
		this.valve.position.set(VALVE.x, VALVE.y)
		this.valve.eventMode = 'static'
		this.valve.cursor = 'pointer'
		this.valve.hitArea = new Circle(0, 0, 46)
		this.valve.on('pointertap', () => void this.turnValve())

		view.addChild(
			lion,
			back,
			interior,
			this.basinMirror,
			this.water,
			front,
			this.stream,
			pedestal,
			this.valve,
		)
		return view
	}

	/** Water fills the bowl opening; each valve turn lowers and clears it. */
	private applyWaterLevel(animate: boolean): void {
		const level = 1 - this.valveTurns / VALVE_TURNS
		const draw = (): void => {
			this.water.clear()
			if (level <= 0.01) return
			this.water
				.ellipse(0, 0, 112 * (0.55 + 0.45 * level), 20 * (0.55 + 0.45 * level))
				.fill({ color: 0x1f4a5e, alpha: 0.35 + 0.55 * level })
				.ellipse(0, -2, 70 * level, 8 * level)
				.stroke({ width: 1.5, color: PALETTE.ivory, alpha: 0.25 })
		}
		if (!animate) {
			draw()
			return
		}
		this.water.alpha = 0.6
		draw()
		void this.tweens.to(this.water, { alpha: 1 }, { duration: 500 })
	}

	private async turnValve(): Promise<void> {
		if (this.busy || this.valveTurns >= VALVE_TURNS) return
		this.busy = true
		this.valveTurns++
		this.context.state.setRoomState('gallery-valve', [this.valveTurns])
		this.context.audio.play('ratchet')
		await this.tweens.to(
			this.valve,
			{ rotation: this.valveTurns * (Math.PI / 2) },
			{ duration: 450, ease: easeOutBack },
		)
		this.context.audio.play('water')
		if (this.valveTurns === 1) {
			this.stream.visible = false
			this.caption.show(
				'The lion falls silent. Somewhere below, water begins to gurgle away.',
				5000,
			)
		}
		this.applyWaterLevel(true)
		this.fx.burst(FOUNTAIN.x, FOUNTAIN.rimY, { count: 8, color: 0x9fc6d8, speed: 80, size: 10 })
		if (this.valveTurns === VALVE_TURNS) {
			this.caption.show(
				'The basin is empty. In the silt at the bottom lies an oval of bronze.',
				6000,
			)
		}
		this.busy = false
	}

	private async takeMirror(): Promise<void> {
		if (this.busy || this.hasFlag(FLAG.mirrorTaken)) return
		if (this.valveTurns < VALVE_TURNS) {
			this.caption.show('Something bronze glints far below the dark water, out of reach.', 5000)
			return
		}
		this.setFlag(FLAG.mirrorTaken)
		await this.pickUp('speculum', this.basinMirror)
	}

	private async useTurntable(index: number): Promise<void> {
		if (this.busy) return
		if (!this.consumeSelected('speculum')) {
			const message = this.context.state.hasItem('speculum')
				? 'The bronze mirror would fit this turntable. Select it in your inventory first.'
				: 'An empty turntable. Scratches show where a mirror once stood.'
			this.caption.show(message, 5000)
			return
		}
		this.busy = true
		this.setFlag(FLAG.mirrorMounted)
		await this.mirrors[index].mount()
		this.refreshBeam()
		this.caption.show('The mirror seats itself with a soft click. It turns like the others.', 5000)
		this.busy = false
		if (this.trace.solved) void this.onSolved()
	}

	// --- The mirror puzzle -------------------------------------------------

	private computeTrace(): BeamTrace {
		const absent =
			this.mirrors[MISSING_MIRROR]?.mounted === false ? new Set([MISSING_MIRROR]) : undefined
		return traceBeam(GALLERY_LEVEL, this.orientations, absent)
	}

	private toggleMirror(index: number): void {
		this.orientations[index] = (this.orientations[index] + 1) % 2
		this.context.state.setRoomState('gallery', this.orientations)

		const wasLit = new Set(this.trace.litCrystals)
		this.refreshBeam()
		if (!this.hasFlag(FLAG.lampLit)) return

		for (const id of this.trace.litCrystals) {
			if (wasLit.has(id)) continue
			this.context.audio.play('chime')
			const crystal = this.crystals.find(c => c.id === id)
			if (crystal) {
				this.fx.burst(crystal.gem.x, crystal.gem.y, {
					count: 16,
					color: CRYSTAL_COLORS[id],
					speed: 160,
				})
			}
		}
		if (this.trace.solved) void this.onSolved()
	}

	private refreshBeam(): void {
		this.trace = this.computeTrace()
		const lit = this.hasFlag(FLAG.lampLit)
		this.beam.visible = lit
		this.beam.setPath(this.trace.points.map(point => cellCenter(point.x, point.y)))
		for (const crystal of this.crystals) crystal.lit = lit && this.trace.litCrystals.has(crystal.id)
	}

	private async onSolved(): Promise<void> {
		if (this.solved || this.busy || !this.hasFlag(FLAG.lampLit)) return
		this.busy = true
		for (const mirror of this.mirrors) mirror.enabled = false
		await this.tweens.wait(420)
		this.beam.color = PALETTE.amber
		void this.tweens.to(this.targetGlow, { alpha: 0.9 }, { duration: 900, ease: easeOutCubic })
		await this.showVision()
		await this.completeRoom(
			this.targetGlow.x,
			this.targetGlow.y,
			'The vision fades. Above the Atrium, the seals of the Orrery Dome fall away.',
		)
		this.busy = false
	}

	/** For a few breaths the gallery shows the harbour of Syracuse as it was. */
	private async showVision(): Promise<void> {
		// A dark veil dims the gallery; the ghost harbour glows additively above it
		const veil = new Graphics().rect(0, 0, 1920, 1080).fill({ color: 0x050a16, alpha: 0.72 })
		const ghost = new Container()
		ghost.blendMode = 'add'

		const sea = new Graphics()
		sea.rect(0, 640, 1920, 3).fill({ color: PALETTE.azure, alpha: 0.9 })
		for (let i = 0; i < 9; i++) {
			const y = 660 + i * 24 + i * i * 2
			sea.moveTo(120 + i * 30, y).lineTo(1800 - i * 30, y)
		}
		sea.stroke({ width: 2, color: PALETTE.azure, alpha: 0.3 })
		const sun = createGlow(PALETTE.amber, 260, 0.55)
		sun.position.set(1400, 600)
		const sunDisc = new Graphics().circle(1400, 600, 46).fill({ color: PALETTE.amber, alpha: 0.6 })
		const temple = new Graphics()
		temple.poly([180, 560, 420, 560, 300, 500]).fill({ color: PALETTE.azure, alpha: 0.35 })
		for (let i = 0; i < 7; i++)
			temple.rect(190 + i * 34, 566, 10, 74).fill({ color: PALETTE.azure, alpha: 0.35 })
		ghost.addChild(sun, sunDisc, sea, temple)

		const ships = [this.createTrireme(), this.createTrireme(), this.createTrireme()]
		const routes = [
			{ from: -350, to: 1250, y: 640, scale: 1.4 },
			{ from: -900, to: 700, y: 700, scale: 1 },
			{ from: 2300, to: 1500, y: 610, scale: 0.7 },
		]
		ships.forEach((ship, i) => {
			ship.position.set(routes[i].from, routes[i].y)
			ship.scale.set(routes[i].scale * (routes[i].to < routes[i].from ? -1 : 1), routes[i].scale)
		})
		ghost.addChild(...ships)
		this.vision.addChild(veil, ghost)
		this.vision.alpha = 0

		this.context.audio.play('solved')
		this.caption.show(
			'For the length of a breath, the mirrors show a harbour full of ships with painted eyes.',
			0,
		)
		const duration = 7000
		ships.forEach((ship, i) => {
			void this.tweens.to(ship, { x: routes[i].to }, { duration, ease: easeInOutSine })
		})
		await this.tweens.to(this.vision, { alpha: 1 }, { duration: 1400 })
		await this.tweens.wait(duration - 1400 - 1600)
		await this.tweens.to(this.vision, { alpha: 0 }, { duration: 1600 })

		// Nothing may keep animating objects that are about to be destroyed
		for (const ship of ships) this.tweens.killTweensOf(ship)
		this.vision.removeChildren().forEach(child => child.destroy({ children: true, context: true }))
	}

	private createTrireme(): Container {
		const ship = new Container()
		const color = 0x9fd0ff
		const g = new Graphics()
		ship.alpha = 0.95
		g.moveTo(-160, -10)
			.quadraticCurveTo(0, 40, 170, -14)
			.lineTo(190, 6)
			.lineTo(160, 10)
			.quadraticCurveTo(0, 46, -150, 8)
			.closePath()
			.fill({ color, alpha: 0.55 })
		g.circle(140, -2, 6).stroke({ width: 2, color: PALETTE.ivory })
		g.circle(140, -2, 2).fill(PALETTE.ivory)
		for (let i = 0; i < 12; i++) g.moveTo(-120 + i * 22, 14).lineTo(-136 + i * 22, 44)
		g.stroke({ width: 2, color, alpha: 0.6 })
		g.moveTo(0, -14).lineTo(0, -160).stroke({ width: 4, color, alpha: 0.7 })
		g.moveTo(-70, -150)
			.lineTo(70, -150)
			.quadraticCurveTo(80, -90, 70, -40)
			.lineTo(-70, -40)
			.quadraticCurveTo(-80, -90, -70, -150)
			.fill({ color, alpha: 0.3 })
		const emblem = drawSymbol(new Graphics(), 'sun', 46, PALETTE.ivory)
		emblem.position.set(0, -95)
		emblem.alpha = 0.6
		ship.addChild(g, emblem)
		return ship
	}

	// --- Static art ----------------------------------------------------------

	private createFloorGrid(): Graphics {
		const g = new Graphics()
		const width = GRID.cols * CELL
		const height = GRID.rows * CELL

		g.roundRect(ORIGIN.x - 22, ORIGIN.y - 22, width + 44, height + 44, 16)
			.fill({ color: PALETTE.night, alpha: 0.82 })
			.stroke({ width: 4, color: PALETTE.bronzeDark })
		g.roundRect(ORIGIN.x - 12, ORIGIN.y - 12, width + 24, height + 24, 10).stroke({
			width: 1.5,
			color: PALETTE.gold,
			alpha: 0.6,
		})

		for (let row = 0; row < GRID.rows; row++) {
			for (let col = 0; col < GRID.cols; col++) {
				const x = ORIGIN.x + col * CELL
				const y = ORIGIN.y + row * CELL
				const shade = (row + col) % 2 === 0 ? PALETTE.stone : PALETTE.stoneDark
				g.rect(x + 3, y + 3, CELL - 6, CELL - 6).fill({ color: shade, alpha: 0.9 })
			}
		}
		for (let row = 0; row <= GRID.rows; row++) {
			for (let col = 0; col <= GRID.cols; col++) {
				g.circle(ORIGIN.x + col * CELL, ORIGIN.y + row * CELL, 3).fill({
					color: PALETTE.gold,
					alpha: 0.7,
				})
			}
		}
		return g
	}

	private createPillarsAndCrystals(): void {
		const pillars = new Graphics()
		GALLERY_LEVEL.rows.forEach((line, row) => {
			;[...line].forEach((cell, col) => {
				const { x, y } = cellCenter(col, row)
				if (cell === '#') {
					pillars
						.circle(x + 6, y + 8, CELL * 0.36)
						.fill({ color: 0x000000, alpha: 0.35 })
						.circle(x, y, CELL * 0.36)
						.fill(PALETTE.marbleShade)
						.stroke({ width: 4, color: PALETTE.marble })
						.circle(x, y, CELL * 0.24)
						.stroke({ width: 2, color: PALETTE.marbleDark, alpha: 0.7 })
				}
				if (CRYSTAL_COLORS[cell] !== undefined) this.createCrystal(cell, x, y)
			})
		})
		this.stage.addChild(pillars)
	}

	private createCrystal(id: string, x: number, y: number): void {
		const color = CRYSTAL_COLORS[id]
		const glow = createGlow(color, 90, 0.12)
		glow.position.set(x, y)

		const gem = new Graphics()
			.circle(0, 0, 34)
			.fill(PALETTE.bronzeDark)
			.stroke({ width: 3, color: PALETTE.bronze })
			.regularPoly(0, 0, 24, 6)
			.fill({ color, alpha: 0.85 })
			.stroke({ width: 2, color: PALETTE.ivory, alpha: 0.8 })
			.regularPoly(0, -4, 10, 6)
			.fill({ color: PALETTE.ivory, alpha: 0.7 })
		gem.position.set(x, y)
		gem.eventMode = 'none'

		this.stage.addChild(glow, gem)
		this.crystals.push({ id, glow, gem, lit: false })
	}
}
