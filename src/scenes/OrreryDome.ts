import { Circle, Container, Graphics, Rectangle, type Sprite, type Ticker } from 'pixi.js'
import { createLensFrame, horizontalGradient, verticalGradient } from '../art/ornaments'
import { PALETTE } from '../config'
import { easeInOutCubic, easeInOutSine, easeOutCubic } from '../core/easing'
import type { GameContext } from '../core/GameContext'
import { Lever } from '../entities/Lever'
import { Beam } from '../fx/Beam'
import { createGlow } from '../fx/textures'
import { restoreSteps } from '../puzzles/math'
import { ORBIT_STEPS, ORRERY_INITIAL, ORRERY_LEVERS, OrreryPuzzle } from '../puzzles/OrreryPuzzle'
import { checkPath } from '../puzzles/sequences'
import { EMPTY, SLIDE_SIZE, SlidingPuzzle } from '../puzzles/SlidingPuzzle'
import { Button } from '../ui/Button'
import { CloseUp } from '../ui/CloseUp'
import { createText } from '../ui/text'
import { RoomScene } from './RoomScene'

const SUN = { x: 960, y: 440 }
const ORBIT_RADII = [95, 165, 235]
const DIAL_RADIUS = 268
const PLANET_SIZES = [15, 21, 18]
const PLANET_COLORS = [PALETTE.azure, PALETTE.emerald, PALETTE.coral]
const STEP_ANGLE = (Math.PI * 2) / ORBIT_STEPS
const TELESCOPE = { x: 960, y: 150, radius: 26 }
const LEVER_Y = 880
const BAR_Y = 792
const TABLET = { x: 1625, y: 470, width: 220, height: 280 }
const TILE = 150
const MOSAIC_SEED = 7

/**
 * The constellation on the star tablet is the one carved on the relief in the
 * Hall of the Sphaira (same shape, scaled up). Decoy stars surround it.
 */
const STARS = [
	{ x: -280, y: -40 },
	{ x: -160, y: -122 }, // 1: first star of the relief
	{ x: 250, y: -170 },
	{ x: 128, y: -90 }, // 3
	{ x: -32, y: -186 }, // 4
	{ x: -230, y: 160 },
	{ x: 64, y: 70 }, // 6
	{ x: 290, y: 60 },
	{ x: -96, y: 134 }, // 8
	{ x: -20, y: -30 },
	{ x: 176, y: 198 }, // 10: last star of the relief
]
const CONSTELLATION = [1, 4, 3, 6, 8, 10]

const FLAG = {
	barReleased: 'bar-released',
	mosaicSolved: 'mosaic-solved',
}

interface PlanetView {
	arm: Container
	glow: Sprite
	visualSteps: number
}

/**
 * The third chamber, three locks on one machine:
 *   1. A bronze bar holds the levers. Its clasp opens when the star tablet is
 *      traced with the constellation carved in the Hall of the Sphaira.
 *   2. The telescope is capped by a scrambled sliding mosaic of the sun.
 *   3. The levers move the planets; all three must stand beneath the glass.
 */
export class OrreryDome extends RoomScene {
	private readonly puzzle: OrreryPuzzle
	private readonly mosaic: SlidingPuzzle
	private readonly planets: PlanetView[] = []
	private readonly levers: Lever[] = []
	private readonly rewind: Button
	private readonly beam = new Beam(PALETTE.amber)
	private readonly sunGlow: Sprite
	private readonly lensGlow: Sprite
	private readonly bar = new Container()
	private readonly cap = new Container()
	private readonly tiles = new Map<number, Container>()
	private readonly mosaicBoard = new Container()
	private readonly starLines = new Graphics()
	private readonly starViews: Container[] = []
	private readonly tabletCloseUp: CloseUp
	private readonly mosaicCloseUp: CloseUp
	private drawn: number[] = []
	private busy = false
	private completing = false
	private time = 0

	constructor(context: GameContext) {
		super(context, {
			id: 'orrery',
			title: 'The Orrery Dome',
			objective: 'Free the levers, uncap the telescope and align the worlds.',
			accent: PALETTE.amber,
			seed: 37,
			niches: [true, false],
			rewardPage: 'alignment',
			continueAt: { x: 1600, y: 700 },
			intro:
				'An orrery of bronze worlds circles a captive sun. A heavy bar locks its levers, and the great telescope above is capped by a broken mosaic.',
			hints: [],
		})

		const { state } = context
		const positions = this.solved
			? [0, 0, 0]
			: restoreSteps(state.getRoomState('orrery'), ORRERY_INITIAL, ORBIT_STEPS)
		this.puzzle = new OrreryPuzzle(ORRERY_LEVERS, positions)

		const savedTiles = state.getRoomState('orrery-mosaic')
		let tiles: number[]
		if (this.solved) tiles = [...Array(SLIDE_SIZE * SLIDE_SIZE).keys()]
		else if (savedTiles && SlidingPuzzle.isValid(savedTiles)) tiles = [...savedTiles]
		else tiles = SlidingPuzzle.scrambled(MOSAIC_SEED)
		this.mosaic = new SlidingPuzzle(tiles)

		this.stage.addChild(this.createDial(), this.createTelescope())

		const lens = createLensFrame(TELESCOPE.radius)
		lens.position.set(TELESCOPE.x, TELESCOPE.y)
		this.lensGlow = createGlow(PALETTE.amber, 150, 0)
		this.lensGlow.position.copyFrom(lens.position)
		this.beam.visible = false
		this.stage.addChild(this.beam, lens, this.lensGlow, this.createCap())

		ORBIT_RADII.forEach((radius, index) => {
			const arm = new Container({ eventMode: 'none' })
			arm.position.set(SUN.x, SUN.y)
			const size = PLANET_SIZES[index]
			const glow = createGlow(PLANET_COLORS[index], size * 3, 0.35)
			glow.y = -radius
			const art = new Graphics()
				.moveTo(0, -18)
				.lineTo(0, -radius + size)
				.stroke({ width: 3, color: PALETTE.bronze })
				.circle(0, -radius, size)
				.fill(PLANET_COLORS[index])
				.stroke({ width: 3, color: PALETTE.goldLight })
				.circle(-size * 0.3, -radius - size * 0.3, size * 0.32)
				.fill({ color: PALETTE.ivory, alpha: 0.45 })
			arm.addChild(glow, art)

			const steps = this.puzzle.positions[index]
			arm.rotation = steps * STEP_ANGLE
			this.planets.push({ arm, glow, visualSteps: steps })
			this.stage.addChild(arm)
		})

		this.sunGlow = createGlow(PALETTE.amber, 140, 0.85)
		this.sunGlow.position.set(SUN.x, SUN.y)
		const sun = new Graphics()
			.star(SUN.x, SUN.y, 12, 44, 30)
			.fill({ color: PALETTE.gold, alpha: 0.9 })
			.circle(SUN.x, SUN.y, 30)
			.fill(PALETTE.amber)
			.stroke({ width: 3, color: PALETTE.goldLight })
		this.stage.addChild(this.sunGlow, sun)

		ORRERY_LEVERS.forEach((lever, index) => {
			const view = new Lever({
				name: lever.name,
				markers: lever.effect.flatMap((step, planet) => (step > 0 ? [PLANET_COLORS[planet]] : [])),
				audio: context.audio,
				tweens: this.tweens,
				onPull: () => this.pullLever(index),
			})
			view.position.set(660 + index * 300, LEVER_Y)
			this.levers.push(view)
			this.stage.addChild(view)
		})
		this.stage.addChild(this.createBar(), this.createTablet())

		this.rewind = new Button({
			label: 'REWIND',
			audio: context.audio,
			width: 170,
			height: 56,
			fontSize: 18,
			onClick: () => this.undo(),
		})
		this.rewind.position.set(1560, LEVER_Y - 10)
		this.rewind.enabled = false
		this.stage.addChild(this.rewind)

		this.addInspectable(
			'journal',
			300,
			905,
			'“Sol moves all the worlds; the Twins move the inner pair; the Scales the outer. Bring every world beneath the great glass and the dome will open to the sky.” — Lucia Varenna',
		)

		this.tabletCloseUp = this.createTabletCloseUp()
		this.mosaicCloseUp = this.createMosaicCloseUp()
		this.ui.addChildAt(this.tabletCloseUp, this.ui.getChildIndex(this.journal))
		this.ui.addChildAt(this.mosaicCloseUp, this.ui.getChildIndex(this.journal))

		this.restoreProgress()
		this.start()

		// A visit that ended during the celebration picks up where it stopped
		if (!this.solved && this.puzzle.solved) {
			void this.tweens.wait(800).then(() => this.checkCompletion())
		}
	}

	protected override getHints(): string[] {
		if (!this.hasFlag(FLAG.barReleased)) {
			return [
				'A bronze bar locks the levers. Its clasp answers to the star tablet on the right wall.',
				'You have seen these stars before: on the carved relief in the Hall of the Sphaira.',
				'Trace six stars: start at the leftmost of them, rise to the highest, fall to the right, swing back left twice and end at the lowest star on the right.',
			]
		}
		if (!this.hasFlag(FLAG.mosaicSolved)) {
			return [
				'The great telescope is capped by a scrambled mosaic. Click the cap to look closer.',
				'Slide tiles into the gap until the golden sun is whole. Solve the top row first, then the left column.',
			]
		}
		return [
			'Each lever moves the worlds shown by its gems one step around their orbits. Every world must rest at the top, beneath the telescope.',
			'Sol moves all three worlds, Gemini the inner pair, Libra the outer pair. Rewind undoes your last pull.',
			'First pull Libra until the middle world sits at the same position as the inner one. Then Sol aligns the outer world, and Gemini brings the inner pair home together.',
		]
	}

	protected onUpdate(ticker: Ticker): void {
		this.time += ticker.deltaMS / 1000
		this.sunGlow.alpha = 0.75 + 0.15 * Math.sin(this.time * 1.8)
		this.beam.update(ticker.deltaMS)
		this.starViews.forEach((star, i) => {
			const glow = star.children[0]
			if (glow && !this.drawn.includes(i)) glow.alpha = 0.35 + 0.2 * Math.sin(this.time * 2 + i)
		})
	}

	private hasFlag(flag: string): boolean {
		return this.context.state.hasFlag('orrery', flag)
	}

	private restoreProgress(): void {
		if (this.solved) {
			for (const flag of Object.values(FLAG)) this.context.state.setFlag('orrery', flag)
		}
		const released = this.hasFlag(FLAG.barReleased)
		this.bar.visible = !released
		for (const lever of this.levers) lever.enabled = released && !this.solved

		if (this.hasFlag(FLAG.mosaicSolved)) this.cap.visible = false
		this.refreshAlignment()
		if (this.solved) {
			this.rewind.visible = false
			this.showSolvedState()
		}
	}

	// --- Lock 1: the constellation clasp ------------------------------------

	private createBar(): Container {
		const g = new Graphics()
			.roundRect(560, BAR_Y - 12, 800, 24, 8)
			.fill(verticalGradient(PALETTE.bronzeLight, PALETTE.bronzeDark))
			.stroke({ width: 2, color: PALETTE.bronzeDark })
		for (const x of [600, 1320]) {
			g.roundRect(x - 20, BAR_Y - 26, 40, 52, 6)
				.fill(PALETTE.bronze)
				.stroke({ width: 2, color: PALETTE.bronzeDark })
		}
		// The clasp: a star-engraved lock plate in the middle
		g.circle(960, BAR_Y, 34).fill(PALETTE.bronzeDark).stroke({ width: 3, color: PALETTE.goldLight })
		g.star(960, BAR_Y, 5, 18, 7, -Math.PI / 2).fill(PALETTE.goldLight)
		this.bar.addChild(g)
		this.bar.eventMode = 'static'
		this.bar.cursor = 'pointer'
		this.bar.hitArea = new Rectangle(560, BAR_Y - 40, 800, 80)
		this.bar.on('pointertap', () =>
			this.caption.show(
				'A heavy bronze bar locks the levers. A star is engraved on its clasp.',
				5000,
			),
		)
		return this.bar
	}

	private createTablet(): Container {
		const { x, y, width, height } = TABLET
		const view = new Container()
		const g = new Graphics()
			.roundRect(x - width / 2 - 12, y - height / 2 - 12, width + 24, height + 24, 8)
			.fill(PALETTE.bronzeDark)
			.roundRect(x - width / 2, y - height / 2, width, height, 6)
			.fill(verticalGradient(0x23365e, 0x0f1729))
		const scale = 0.33
		for (const star of STARS) {
			g.star(x + star.x * scale, y + star.y * scale, 4, 6, 2).fill(PALETTE.goldLight)
		}
		view.addChild(g)
		view.eventMode = 'static'
		view.cursor = 'zoom-in'
		view.hitArea = new Rectangle(x - width / 2 - 12, y - height / 2 - 12, width + 24, height + 24)
		view.on('pointertap', () => {
			if (this.hasFlag(FLAG.barReleased)) {
				this.caption.show('The star tablet is quiet now; its clasp has already opened.', 4000)
				return
			}
			this.drawn = []
			this.redrawStarLines()
			void this.tabletCloseUp.open()
		})
		return view
	}

	private createTabletCloseUp(): CloseUp {
		const closeUp = new CloseUp(this.context, this.tweens, {
			title: 'The Star Tablet',
			width: 900,
			height: 640,
		})
		const plate = new Graphics()
			.roundRect(-380, -240, 760, 500, 10)
			.fill(verticalGradient(0x23365e, 0x0b1222))
			.stroke({ width: 3, color: PALETTE.bronze })
		for (let i = 0; i < 60; i++) {
			plate
				.circle(-370 + ((i * 113) % 740), -230 + ((i * 71) % 480), 1.2)
				.fill({ color: PALETTE.ivory, alpha: 0.4 })
		}
		closeUp.content.addChild(plate, this.starLines)

		STARS.forEach((star, index) => {
			const view = new Container()
			view.position.set(star.x, star.y + 10)
			const glow = createGlow(PALETTE.goldLight, 36, 0.4)
			const body = new Graphics().star(0, 0, 5, 14, 6, -Math.PI / 2).fill(PALETTE.goldLight)
			view.addChild(glow, body)
			view.eventMode = 'static'
			view.cursor = 'pointer'
			view.hitArea = new Circle(0, 0, 30)
			view.on('pointertap', () => this.touchStar(index))
			closeUp.content.addChild(view)
			this.starViews.push(view)
		})

		const note = createText('Trace the stars in the order they were carved.', 'italic', {
			fontSize: 24,
		})
		note.anchor.set(0.5)
		note.position.set(0, 288)
		closeUp.content.addChild(note)
		return closeUp
	}

	private touchStar(index: number): void {
		if (this.busy || this.drawn.includes(index)) return
		const attempt = [...this.drawn, index]
		const result = checkPath(attempt, CONSTELLATION)

		if (result === 'wrong') {
			this.drawn = attempt
			this.redrawStarLines(PALETTE.coral)
			this.context.audio.play('locked')
			this.busy = true
			void this.tweens.wait(650).then(() => {
				this.drawn = []
				this.redrawStarLines()
				this.busy = false
			})
			return
		}

		this.drawn = attempt
		this.context.audio.play('star')
		const glow = this.starViews[index].children[0]
		if (glow) glow.alpha = 1
		this.redrawStarLines()
		if (result === 'complete') void this.releaseBar()
	}

	private redrawStarLines(color: number = PALETTE.goldLight): void {
		const g = this.starLines.clear()
		if (this.drawn.length < 2) return
		const first = STARS[this.drawn[0]]
		g.moveTo(first.x, first.y + 10)
		for (const index of this.drawn.slice(1)) g.lineTo(STARS[index].x, STARS[index].y + 10)
		g.stroke({ width: 3, color, alpha: 0.9, cap: 'round', join: 'round' })
	}

	private async releaseBar(): Promise<void> {
		this.busy = true
		this.context.state.setFlag('orrery', FLAG.barReleased)
		this.context.audio.play('chime')
		this.redrawStarLines(PALETTE.amber)
		await this.tweens.wait(900)
		this.tabletCloseUp.close()
		await this.tweens.wait(400)

		await this.zoomTo(960, 760, 1.35, 700)
		this.context.audio.play('gears')
		for (const offset of [8, -8, 6, -4, 0]) {
			await this.tweens.to(this.bar, { x: offset }, { duration: 70 })
		}
		this.context.audio.play('stone')
		this.shake(10, 600)
		await this.tweens.to(this.bar, { x: 1000, alpha: 0 }, { duration: 1000, ease: easeInOutCubic })
		this.bar.visible = false
		for (const lever of this.levers) lever.enabled = true
		await this.resetCamera(700)
		this.caption.show('The clasp springs open and the bar slides away. The levers are free.', 6000)
		this.busy = false
	}

	// --- Lock 2: the mosaic cap ---------------------------------------------

	private createCap(): Container {
		const disk = new Graphics()
			.circle(0, 0, TELESCOPE.radius + 10)
			.fill(PALETTE.bronze)
			.stroke({ width: 3, color: PALETTE.bronzeDark })
		for (let i = 0; i < 9; i++) {
			const col = i % 3
			const row = Math.floor(i / 3)
			disk
				.rect(-21 + col * 14, -21 + row * 14, 12, 12)
				.fill(i % 2 === 0 ? PALETTE.ochre : PALETTE.lapis)
		}
		this.cap.addChild(disk)
		this.cap.position.set(TELESCOPE.x, TELESCOPE.y)
		this.cap.eventMode = 'static'
		this.cap.cursor = 'zoom-in'
		this.cap.hitArea = new Circle(0, 0, TELESCOPE.radius + 24)
		this.cap.on('pointertap', () => {
			if (!this.busy) void this.mosaicCloseUp.open()
		})
		return this.cap
	}

	/** The whole sun mosaic; each tile shows its own square of this picture. */
	private drawMosaicPicture(g: Graphics): Graphics {
		const size = TILE * SLIDE_SIZE
		const c = size / 2
		g.rect(0, 0, size, size).fill(verticalGradient(0x2b4a86, 0x13213f))
		for (let i = 0; i < 24; i++) {
			const angle = (i / 24) * Math.PI * 2
			const inner = 90
			const outer = i % 2 === 0 ? 210 : 165
			const spread = 0.09
			g.poly([
				c + Math.cos(angle - spread) * inner,
				c + Math.sin(angle - spread) * inner,
				c + Math.cos(angle) * outer,
				c + Math.sin(angle) * outer,
				c + Math.cos(angle + spread) * inner,
				c + Math.sin(angle + spread) * inner,
			]).fill(i % 2 === 0 ? PALETTE.gold : PALETTE.ochre)
		}
		g.circle(c, c, 95).fill(PALETTE.amber).stroke({ width: 6, color: PALETTE.goldLight })
		g.circle(c, c, 70).stroke({ width: 3, color: PALETTE.terracotta })
		// A calm face, as on Greek sun discs
		g.circle(c - 28, c - 14, 7).fill(PALETTE.terracottaDark)
		g.circle(c + 28, c - 14, 7).fill(PALETTE.terracottaDark)
		g.moveTo(c - 24, c + 28)
			.quadraticCurveTo(c, c + 42, c + 24, c + 28)
			.stroke({ width: 5, color: PALETTE.terracottaDark, cap: 'round' })
		for (const [x, y] of [
			[40, 40],
			[410, 50],
			[60, 400],
			[400, 400],
		]) {
			g.star(x, y, 5, 16, 6, -Math.PI / 2).fill(PALETTE.goldLight)
		}
		return g
	}

	private cellPosition(cell: number): { x: number; y: number } {
		const offset = (TILE * SLIDE_SIZE) / 2
		return {
			x: (cell % SLIDE_SIZE) * TILE - offset,
			y: Math.floor(cell / SLIDE_SIZE) * TILE - offset,
		}
	}

	private createMosaicCloseUp(): CloseUp {
		const closeUp = new CloseUp(this.context, this.tweens, {
			title: 'The Mosaic Cap',
			width: 700,
			height: 680,
		})
		const size = TILE * SLIDE_SIZE
		const frame = new Graphics()
			.rect(-size / 2 - 14, -size / 2 - 14, size + 28, size + 28)
			.fill(PALETTE.bronzeDark)
			.stroke({ width: 3, color: PALETTE.goldLight })
			.rect(-size / 2, -size / 2, size, size)
			.fill(0x0b0806)
		this.mosaicBoard.position.set(0, 30)
		this.mosaicBoard.addChild(frame)

		for (let tile = 0; tile < SLIDE_SIZE * SLIDE_SIZE; tile++) {
			const view = new Container()
			const picture = this.drawMosaicPicture(new Graphics())
			picture.position.set(-(tile % SLIDE_SIZE) * TILE, -Math.floor(tile / SLIDE_SIZE) * TILE)
			const mask = new Graphics().rect(0, 0, TILE, TILE).fill(0xffffff)
			picture.mask = mask
			const edge = new Graphics()
				.rect(1, 1, TILE - 2, TILE - 2)
				.stroke({ width: 2, color: 0x000000, alpha: 0.5 })
			view.addChild(picture, mask, edge)

			view.position.copyFrom(this.cellPosition(this.mosaic.tiles.indexOf(tile)))
			// The last tile is the missing one; it only appears when the picture is whole
			view.visible = tile !== EMPTY || this.mosaic.solved
			if (tile !== EMPTY) {
				view.eventMode = 'static'
				view.cursor = 'pointer'
				view.hitArea = new Rectangle(0, 0, TILE, TILE)
				view.on('pointertap', () => this.slideTile(tile))
			}
			this.tiles.set(tile, view)
			this.mosaicBoard.addChild(view)
		}
		closeUp.content.addChild(this.mosaicBoard)
		return closeUp
	}

	private slideTile(tile: number): void {
		if (this.busy || this.mosaic.solved) return
		const from = this.mosaic.tiles.indexOf(tile)
		const to = this.mosaic.move(from)
		if (to === null) return

		this.context.audio.play('slide')
		this.context.state.setRoomState('orrery-mosaic', this.mosaic.tiles)
		const view = this.tiles.get(tile)
		if (view) {
			this.tweens.killTweensOf(view)
			void this.tweens.to(view, this.cellPosition(to), { duration: 140, ease: easeOutCubic })
		}
		if (this.mosaic.solved) void this.completeMosaic()
	}

	private async completeMosaic(): Promise<void> {
		this.busy = true
		this.context.state.setFlag('orrery', FLAG.mosaicSolved)
		await this.tweens.wait(250)
		const last = this.tiles.get(EMPTY)
		if (last) {
			last.visible = true
			last.alpha = 0
			await this.tweens.to(last, { alpha: 1 }, { duration: 600 })
		}
		this.context.audio.play('chime')
		const glow = createGlow(PALETTE.amber, 260, 0)
		this.mosaicBoard.addChild(glow)
		await this.tweens.to(glow, { alpha: 0.5 }, { duration: 500 })
		await this.tweens.wait(700)
		this.mosaicCloseUp.close()
		await this.tweens.wait(300)

		await this.zoomTo(TELESCOPE.x, TELESCOPE.y + 120, 1.6, 700)
		this.context.audio.play('stone')
		await this.tweens.to(
			this.cap,
			{ x: TELESCOPE.x + 90, y: TELESCOPE.y - 10, rotation: 1.4, alpha: 0 },
			{ duration: 1100, ease: easeInOutCubic },
		)
		this.cap.visible = false
		await this.resetCamera(700)
		this.caption.show('The mosaic turns aside. The great glass is open to the light.', 5000)
		this.busy = false
		this.checkCompletion()
	}

	// --- Lock 3: the worlds -------------------------------------------------

	private pullLever(index: number): void {
		this.animatePlanets(this.puzzle.pull(index))
	}

	private undo(): void {
		const deltas = this.puzzle.undo()
		if (deltas) this.animatePlanets(deltas)
	}

	private animatePlanets(deltas: readonly number[]): void {
		this.context.state.setRoomState('orrery', this.puzzle.positions)
		this.rewind.enabled = this.puzzle.canUndo && !this.puzzle.solved

		deltas.forEach((delta, index) => {
			if (delta === 0) return
			const planet = this.planets[index]
			planet.visualSteps += delta
			// A newer pull restarts the tween from wherever the arm currently is
			this.tweens.killTweensOf(planet.arm)
			void this.tweens.to(
				planet.arm,
				{ rotation: planet.visualSteps * STEP_ANGLE },
				{ duration: 760, delay: index * 90, ease: easeInOutCubic },
			)
			this.context.audio.play('ratchet')
		})

		this.refreshAlignment()
		if (this.puzzle.solved) void this.tweens.wait(950).then(() => this.checkCompletion())
	}

	private refreshAlignment(): void {
		this.planets.forEach((planet, index) => {
			planet.glow.alpha = this.puzzle.positions[index] === 0 ? 0.95 : 0.3
		})
	}

	private checkCompletion(): void {
		if (!this.puzzle.solved || this.completing || this.solved) return
		if (!this.hasFlag(FLAG.mosaicSolved)) {
			this.caption.show(
				'The worlds stand in line, but the great glass is capped. No light can pass.',
				6000,
			)
			return
		}
		this.completing = true
		for (const lever of this.levers) lever.enabled = false
		this.rewind.visible = false
		void this.celebrate()
	}

	private async celebrate(): Promise<void> {
		this.context.audio.play('gears')
		// The whole orrery comes alive: every world makes one full turn in step
		await Promise.all(
			this.planets.map((planet, index) => {
				planet.visualSteps += ORBIT_STEPS
				return this.tweens.to(
					planet.arm,
					{ rotation: planet.visualSteps * STEP_ANGLE },
					{ duration: 2600, delay: index * 120, ease: easeInOutSine },
				)
			}),
		)
		this.showSolvedState()
		await this.completeRoom(
			TELESCOPE.x,
			TELESCOPE.y,
			'The worlds align beneath the telescope and the dome groans open. In the Atrium, the Great Telescope stirs to life.',
		)
	}

	private showSolvedState(): void {
		this.beam.visible = true
		this.beam.setPath([
			{ x: SUN.x, y: SUN.y },
			{ x: TELESCOPE.x, y: TELESCOPE.y },
		])
		void this.tweens.to(this.lensGlow, { alpha: 0.9 }, { duration: 900, ease: easeOutCubic })
	}

	// --- Static art ----------------------------------------------------------

	private createDial(): Graphics {
		const { x, y } = SUN
		const g = new Graphics()
			.circle(x, y, DIAL_RADIUS)
			.fill({ color: PALETTE.night, alpha: 0.8 })
			.circle(x, y, DIAL_RADIUS)
			.stroke({ width: 5, color: PALETTE.bronze })
			.circle(x, y, DIAL_RADIUS - 10)
			.stroke({ width: 1.5, color: PALETTE.bronzeLight, alpha: 0.5 })

		for (const radius of ORBIT_RADII) {
			g.circle(x, y, radius).stroke({ width: 2, color: PALETTE.gold, alpha: 0.45 })
			for (let i = 0; i < ORBIT_STEPS; i++) {
				const angle = -Math.PI / 2 + i * STEP_ANGLE
				const isTarget = i === 0
				g.circle(
					x + Math.cos(angle) * radius,
					y + Math.sin(angle) * radius,
					isTarget ? 6 : 3.5,
				).fill(isTarget ? PALETTE.turquoise : PALETTE.bronzeLight)
			}
		}

		// Alignment axis towards the telescope
		g.moveTo(x, y - 40)
			.lineTo(x, TELESCOPE.y + TELESCOPE.radius)
			.stroke({ width: 2, color: PALETTE.turquoise, alpha: 0.25 })
		return g
	}

	private createTelescope(): Graphics {
		const { x, y } = TELESCOPE
		return new Graphics()
			.poly([x - 24, y - 10, x + 24, y - 10, x + 15, y - 80, x - 15, y - 80])
			.fill(
				horizontalGradient([
					PALETTE.bronzeDark,
					PALETTE.bronzeLight,
					PALETTE.bronze,
					PALETTE.bronzeDark,
				]),
			)
			.stroke({ width: 3, color: PALETTE.bronzeDark })
			.rect(x - 28, y - 48, 56, 8)
			.fill(PALETTE.goldLight)
			.rect(x - 19, y - 92, 38, 14)
			.fill(PALETTE.bronze)
	}
}
