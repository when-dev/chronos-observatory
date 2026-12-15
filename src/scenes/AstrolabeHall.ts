import {
	Circle,
	Container,
	Graphics,
	Rectangle,
	type FederatedPointerEvent,
	type Sprite,
	type Ticker,
} from 'pixi.js'
import { Amphora } from '../art/Amphora'
import {
	createGear,
	createLensFrame,
	createToothedRing,
	drawMeander,
	horizontalGradient,
	verticalGradient,
} from '../art/ornaments'
import { PALETTE } from '../config'
import {
	easeInCubic,
	easeInOutCubic,
	easeOutBack,
	easeOutBounce,
	easeOutCubic,
} from '../core/easing'
import type { GameContext } from '../core/GameContext'
import { AstralRing } from '../entities/AstralRing'
import { Beam } from '../fx/Beam'
import { Debris } from '../fx/Debris'
import { createGlow } from '../fx/textures'
import { normalizeAngle, restoreSteps } from '../puzzles/math'
import { ASTROLABE_PUZZLE, RING_STEPS, RingPuzzle } from '../puzzles/RingPuzzle'
import { createText } from '../ui/text'
import { RoomScene } from './RoomScene'

const CENTER = { x: 960, y: 520 }
const RING_RADII = [130, 208, 286]
const RING_THICKNESS = 38
const DIAL_RADIUS = 318
const HOUSING_OUTER = 336
const GAP_ANGLE = 0.44
const STEP_ANGLE = (Math.PI * 2) / RING_STEPS
const LENS = { x: 960, y: 168, radius: 30 }
const PETALS = 8

const IDLER = { x: 1250, y: 764, radius: 38 }
const AXLE = { x: 1325, y: 744, radius: 44 }
const AMPHORA = { x: 580, y: 905 }
const RELIEF = { x: 1625, y: 470, width: 210, height: 290 }

const ROTATION_SMOOTHING = 0.22
const TAP_DISTANCE = 6
const GEAR_ITEM = 'kronos-gear'

const FLAG = {
	cracked: 'amphora-cracked',
	broken: 'amphora-broken',
	gearPlaced: 'gear-placed',
	reliefOpen: 'relief-open',
}

interface RingView {
	view: AstralRing
	/** Unbounded step count, so turning 11 → 0 animates forward instead of spinning back. */
	visualSteps: number
	targetRotation: number
}

interface DragState {
	ring: number
	lastAngle: number
	angle: number
	lastNotch: number
	startX: number
	startY: number
	moved: number
	ratios: number[]
}

/**
 * The first chamber, told in five beats:
 *   1. Read Lucia's note on the lectern; it hints at the wine amphora.
 *   2. Crack, then shatter the amphora and take the drive wheel.
 *   3. Fit the wheel to the empty axle: the gear train turns and the bronze
 *      iris over the Sphaira folds open.
 *   4. Align the three geared rings so the core's light reaches the crown lens.
 *   5. The light opens the carved relief; inside lies the next journal page.
 */
export class AstrolabeHall extends RoomScene {
	private readonly puzzle: RingPuzzle
	private readonly rings: RingView[] = []
	private readonly beam = new Beam(PALETTE.turquoise)
	private readonly reliefBeam = new Beam(PALETTE.amber)
	private readonly debris = new Debris()
	private readonly coreGlow: Sprite
	private readonly lensGlow: Sprite
	private readonly lid = new Container()
	private readonly petals: Container[] = []
	private readonly housing: Graphics
	private readonly idler: Graphics
	private readonly axleGear: Graphics
	private readonly axleHint: Graphics
	private readonly amphora = new Amphora()
	private readonly floorGear = new Container()
	private readonly reliefPanel = new Container()
	private readonly reliefGlow: Sprite
	private readonly scroll = new Container()
	private drag: DragState | null = null
	private busy = false
	private time = 0

	constructor(context: GameContext) {
		super(context, {
			id: 'astrolabe',
			title: 'The Hall of the Sphaira',
			objective: 'Wake the Sphaira and follow its light.',
			accent: PALETTE.turquoise,
			seed: 11,
			niches: [true, false],
			intro:
				'Beneath Lucia’s observatory lies the oldest room of the sanctuary. At its heart stands the Sphaira, sealed beneath petals of bronze. Her lectern stands to the left.',
			hints: [],
			continueAt: { x: 960, y: 872 },
		})

		const saved = context.state.getRoomState('astrolabe')
		const positions = this.solved
			? [0, 0, 0]
			: restoreSteps(saved, ASTROLABE_PUZZLE.initial, RING_STEPS)
		this.puzzle = new RingPuzzle(ASTROLABE_PUZZLE, positions)

		// Back to front: pedestal, relief, gear train, dial, beam, rings, core, lid, housing, lens
		this.stage.addChild(this.createPedestal(), this.createRelief())
		this.reliefGlow = createGlow(PALETTE.amber, 200, 0)
		this.reliefGlow.position.set(RELIEF.x, RELIEF.y)
		this.stage.addChild(this.reliefGlow, this.reliefBeam)

		this.idler = createGear(IDLER.radius, 14)
		this.idler.position.set(IDLER.x, IDLER.y)
		this.axleGear = createGear(AXLE.radius, 12)
		this.axleGear.position.set(AXLE.x, AXLE.y)
		this.axleGear.visible = false
		this.axleHint = new Graphics()
			.circle(0, 0, AXLE.radius)
			.stroke({ width: 2, color: PALETTE.turquoise, alpha: 0.35 })
			.circle(0, 0, 9)
			.fill(PALETTE.bronzeDark)
			.circle(0, 0, 9)
			.stroke({ width: 2, color: PALETTE.bronzeLight })
		this.axleHint.position.set(AXLE.x, AXLE.y)
		this.stage.addChild(this.createBracket(), this.idler, this.axleHint, this.axleGear)

		this.stage.addChild(this.createDial())
		this.beam.visible = false
		this.stage.addChild(this.beam)

		RING_RADII.forEach((radius, index) => {
			const view = new AstralRing({
				radius,
				thickness: RING_THICKNESS,
				gapAngle: GAP_ANGLE,
				accent: PALETTE.turquoise,
				interactive: true,
				onDragStart: event => this.beginDrag(index, event),
				onDragMove: event => this.moveDrag(event),
				onDragEnd: () => this.endDrag(),
			})
			view.position.set(CENTER.x, CENTER.y)
			const steps = this.puzzle.positions[index]
			view.rotation = steps * STEP_ANGLE
			view.eventMode = 'none'
			this.rings.push({ view, visualSteps: steps, targetRotation: view.rotation })
			this.stage.addChild(view)
		})

		this.coreGlow = createGlow(PALETTE.turquoise, 140, 0.25)
		this.coreGlow.position.set(CENTER.x, CENTER.y)
		this.stage.addChild(this.coreGlow, this.createCore())

		this.createLid()
		this.housing = createToothedRing(DIAL_RADIUS, HOUSING_OUTER, 96)
		this.housing.position.set(CENTER.x, CENTER.y)
		this.stage.addChild(this.lid, this.housing)
		this.setupAxleHotspot()

		const lens = createLensFrame(LENS.radius)
		lens.position.set(LENS.x, LENS.y)
		this.lensGlow = createGlow(PALETTE.amber, 160, 0)
		this.lensGlow.position.set(LENS.x, LENS.y)
		this.stage.addChild(lens, this.lensGlow)

		this.createAmphora()
		this.createFloorGear()
		this.addInspectable('journal', 300, 905, () => this.readLectern())
		this.addInspectable(
			'chart',
			1600,
			905,
			'A star chart in Lucia’s hand. Around the Sphaira she has drawn three rings and written: “Each wheel drives the next, as the heavens do. Begin at the heart.”',
		)
		this.stage.addChild(this.debris)

		this.restoreProgress()
		this.start()
	}

	protected override getHints(): string[] {
		const { state } = this.context
		if (!state.hasFlag('astrolabe', FLAG.gearPlaced)) {
			if (state.hasItem(GEAR_ITEM)) {
				return [
					'Select the drive wheel in your inventory, then click the empty axle on the right side of the Sphaira.',
				]
			}
			return [
				'The Sphaira is sealed and its drive wheel is missing. Lucia’s lectern on the left may say where she hid it.',
				'Lucia kept the wheel “where the Greeks kept what they valued most, sealed under wax beside their wine”.',
				'Examine the wine amphora. If it resists, examine it again.',
			]
		}
		if (!this.puzzle.solved) {
			return [
				'Drag a ring to turn it, or click it to advance one notch. Light passes only through an aperture that faces the crown lens.',
				'The rings are geared: the inner ring turns the middle one the opposite way, and the middle ring drives the outer one.',
				'Align the innermost ring first, then the middle, then the outer. Each step leaves the rings inside it untouched.',
			]
		}
		return ['The light has opened the carved relief on the right wall. Something waits inside.']
	}

	protected onUpdate(ticker: Ticker): void {
		this.time += ticker.deltaMS / 1000
		const t = 1 - Math.pow(1 - ROTATION_SMOOTHING, ticker.deltaTime)
		for (const ring of this.rings) {
			ring.view.rotation += (ring.targetRotation - ring.view.rotation) * t
		}

		const awake = this.context.state.hasFlag('astrolabe', FLAG.gearPlaced)
		if (!this.busy) this.coreGlow.alpha = awake ? 0.65 + 0.2 * Math.sin(this.time * 2.4) : 0.2
		this.axleHint.alpha = 0.6 + 0.4 * Math.sin(this.time * 3)
		if (this.floorGear.visible) this.floorGear.rotation = Math.sin(this.time * 1.5) * 0.05
		this.beam.update(ticker.deltaMS)
		this.reliefBeam.update(ticker.deltaMS)
		this.debris.update(ticker.deltaMS)
	}

	// --- Restoring a saved visit -------------------------------------------

	private restoreProgress(): void {
		const { state } = this.context

		if (state.hasFlag('astrolabe', FLAG.cracked)) this.amphora.showCracks()
		if (state.hasFlag('astrolabe', FLAG.broken)) {
			this.amphora.visible = false
			this.floorGear.visible =
				!state.hasItem(GEAR_ITEM) && !state.hasFlag('astrolabe', FLAG.gearPlaced)
		}

		if (state.hasFlag('astrolabe', FLAG.gearPlaced)) {
			this.axleGear.visible = true
			this.axleHint.visible = false
			this.lid.visible = false
			this.beam.visible = true
			this.setRingsInteractive(!this.puzzle.solved)
		}

		// A visit that ended mid-sequence resumes in its finished state
		if (this.puzzle.solved && state.hasFlag('astrolabe', FLAG.gearPlaced)) {
			state.setFlag('astrolabe', FLAG.reliefOpen)
		}
		if (state.hasFlag('astrolabe', FLAG.reliefOpen)) {
			this.lensGlow.alpha = 0.9
			this.beam.color = PALETTE.amber
			this.reliefPanel.y = RELIEF.height + 20
			this.reliefGlow.alpha = 0.35
			this.reliefBeam.setPath([LENS, RELIEF])
			this.scroll.visible = !state.hasPage('first-light')
		}

		this.refreshBeam()
	}

	// --- Beat 1: the lectern ------------------------------------------------

	private readLectern(): void {
		if (!this.collectPage('sphaira')) this.journal.open('sphaira')
	}

	// --- Beat 2: the amphora -------------------------------------------------

	private createAmphora(): void {
		this.amphora.position.set(AMPHORA.x, AMPHORA.y)
		this.amphora.eventMode = 'static'
		this.amphora.cursor = 'pointer'
		this.amphora.hitArea = new Rectangle(-62, -Amphora.HEIGHT, 124, Amphora.HEIGHT)
		this.amphora.on('pointertap', () => void this.touchAmphora())
		this.stage.addChild(this.amphora)
	}

	private async touchAmphora(): Promise<void> {
		if (this.busy) return
		const { state, audio } = this.context
		this.busy = true

		if (!state.hasFlag('astrolabe', FLAG.cracked)) {
			state.setFlag('astrolabe', FLAG.cracked)
			audio.play('ratchet')
			this.amphora.showCracks()
			for (const angle of [0.07, -0.06, 0.04, -0.02, 0]) {
				await this.tweens.to(this.amphora, { rotation: angle }, { duration: 110 })
			}
			this.caption.show(
				'A wine amphora, its mouth sealed with red wax. Something heavy shifts inside, and the old clay cracks under your hand.',
				7000,
			)
			this.busy = false
			return
		}

		state.setFlag('astrolabe', FLAG.broken)
		audio.play('shatter')
		this.shake(16, 450)
		this.amphora.visible = false
		this.debris.burst(AMPHORA.x, AMPHORA.y - 110, {
			count: 34,
			colors: [PALETTE.terracotta, PALETTE.terracottaDark, 0x1a1210, 0xd8794a],
			floorY: AMPHORA.y,
			size: 16,
		})
		this.fx.burst(AMPHORA.x, AMPHORA.y - 100, {
			count: 30,
			color: PALETTE.ochre,
			speed: 260,
			size: 22,
			life: 1100,
		})

		// The wheel drops out of the shards and rings on the marble
		this.floorGear.visible = true
		this.floorGear.y = AMPHORA.y - 120
		await this.tweens.to(
			this.floorGear,
			{ y: AMPHORA.y - 34 },
			{ duration: 700, ease: easeOutBounce },
		)
		audio.play('chime')
		this.caption.show('Among the shards lies a bronze wheel, green with age.', 5000)
		this.busy = false
	}

	private createFloorGear(): void {
		const glow = createGlow(PALETTE.goldLight, 70, 0.4)
		const gear = createGear(34, 12)
		this.floorGear.addChild(glow, gear)
		this.floorGear.position.set(AMPHORA.x, AMPHORA.y - 34)
		this.floorGear.visible = false
		this.floorGear.eventMode = 'static'
		this.floorGear.cursor = 'pointer'
		this.floorGear.hitArea = new Circle(0, 0, 48)
		this.floorGear.on('pointertap', () => {
			if (!this.busy) void this.pickUp(GEAR_ITEM, this.floorGear)
		})
		this.stage.addChild(this.floorGear)
	}

	// --- Beat 3: the gear train and the iris ---------------------------------

	private createBracket(): Graphics {
		const g = new Graphics()
			.poly([
				CENTER.x + 250,
				CENTER.y + 200,
				IDLER.x + 20,
				IDLER.y - 30,
				AXLE.x + 30,
				AXLE.y - 20,
				AXLE.x + 20,
				AXLE.y + 30,
				IDLER.x,
				IDLER.y + 34,
				CENTER.x + 220,
				CENTER.y + 250,
			])
			.fill(horizontalGradient([PALETTE.bronzeDark, PALETTE.bronze, PALETTE.bronzeDark]))
			.stroke({ width: 2, color: PALETTE.bronzeDark })
		for (const [x, y] of [
			[IDLER.x, IDLER.y],
			[AXLE.x, AXLE.y],
		]) {
			g.circle(x, y, 6).fill(PALETTE.bronzeLight)
		}
		return g
	}

	private setupAxleHotspot(): void {
		const hotspot = new Container()
		hotspot.position.set(AXLE.x, AXLE.y)
		hotspot.eventMode = 'static'
		hotspot.cursor = 'pointer'
		hotspot.hitArea = new Circle(0, 0, 62)
		hotspot.on('pointertap', () => void this.useAxle())
		this.stage.addChild(hotspot)
	}

	private async useAxle(): Promise<void> {
		const { state } = this.context
		if (state.hasFlag('astrolabe', FLAG.gearPlaced) || this.busy) return

		if (!this.consumeSelected(GEAR_ITEM)) {
			if (state.hasItem(GEAR_ITEM)) {
				this.caption.show(
					'The drive wheel would fit here. Select it in your inventory first.',
					5000,
				)
			} else {
				this.caption.show('An empty bronze axle. Whatever turned the Sphaira once sat here.', 5000)
			}
			return
		}

		this.busy = true
		state.setFlag('astrolabe', FLAG.gearPlaced)
		await this.zoomTo(1130, 620, 1.45, 900)

		// The wheel settles onto its axle
		this.axleHint.visible = false
		this.axleGear.visible = true
		this.axleGear.alpha = 0
		this.axleGear.scale.set(1.5)
		this.context.audio.play('click')
		await Promise.all([
			this.tweens.to(this.axleGear, { alpha: 1 }, { duration: 300 }),
			this.tweens.to(this.axleGear.scale, { x: 1, y: 1 }, { duration: 450, ease: easeOutBack }),
		])

		// The train turns: wheel → idler → housing
		this.context.audio.play('gears')
		const drive = { angle: 0 }
		await this.tweens.to(
			drive,
			{ angle: Math.PI * 3 },
			{
				duration: 2300,
				ease: easeInOutCubic,
				onUpdate: () => {
					this.axleGear.rotation = drive.angle
					this.idler.rotation = -drive.angle * (AXLE.radius / IDLER.radius)
					this.housing.rotation = drive.angle * (AXLE.radius / HOUSING_OUTER)
				},
			},
		)

		await this.zoomTo(CENTER.x, CENTER.y + 20, 1.18, 700)
		await this.openIris()

		this.beam.visible = true
		this.refreshBeam()
		this.setRingsInteractive(true)
		this.caption.show(
			'The bronze petals fold away. Three rings lie beneath, and at their heart the core of the Sphaira begins to glow.',
			8000,
		)
		this.busy = false
	}

	private async openIris(): Promise<void> {
		this.context.audio.play('door')
		this.shake(8, 1200)

		for (let i = 0; i < 12; i++) {
			const angle = (i / 12) * Math.PI * 2
			this.fx.burst(
				CENTER.x + Math.cos(angle) * DIAL_RADIUS,
				CENTER.y + Math.sin(angle) * DIAL_RADIUS,
				{ count: 4, color: PALETTE.marbleShade, speed: 90, size: 18, life: 1300 },
			)
		}

		const openings = this.petals.map((petal, i) => {
			const mid = ((i + 0.5) / PETALS) * Math.PI * 2
			return this.tweens.to(
				petal,
				{
					x: Math.cos(mid) * DIAL_RADIUS * 1.15,
					y: Math.sin(mid) * DIAL_RADIUS * 1.15,
					rotation: 0.5,
				},
				{ duration: 1500, delay: i * 70, ease: easeInOutCubic },
			)
		})
		const hub = this.lid.getChildByLabel('hub')
		if (hub) void this.tweens.to(hub, { alpha: 0 }, { duration: 500 })

		await Promise.all(openings)
		this.lid.visible = false
		this.coreGlow.alpha = 1
		this.fx.burst(CENTER.x, CENTER.y, { count: 40, color: PALETTE.turquoise, speed: 260, size: 20 })
	}

	private createLid(): void {
		this.lid.position.set(CENTER.x, CENTER.y)

		const mask = new Graphics().circle(0, 0, DIAL_RADIUS).fill(0xffffff)
		const petalLayer = new Container()
		petalLayer.mask = mask
		this.lid.addChild(mask, petalLayer)

		const sweep = (Math.PI * 2) / PETALS
		for (let i = 0; i < PETALS; i++) {
			const a0 = i * sweep - 0.04
			const a1 = (i + 1) * sweep + 0.04
			const mid = (a0 + a1) / 2
			const petal = new Container()
			const g = new Graphics()
				.moveTo(0, 0)
				.arc(0, 0, DIAL_RADIUS, a0, a1)
				.closePath()
				.fill(i % 2 === 0 ? PALETTE.bronze : 0x9a6a34)
				.stroke({ width: 2, color: PALETTE.bronzeDark })
			g.arc(0, 0, DIAL_RADIUS * 0.78, a0 + 0.06, a1 - 0.06).stroke({
				width: 2,
				color: PALETTE.bronzeLight,
				alpha: 0.5,
			})
			g.moveTo(Math.cos(a0) * 64, Math.sin(a0) * 64)
				.lineTo(Math.cos(a0) * DIAL_RADIUS, Math.sin(a0) * DIAL_RADIUS)
				.stroke({ width: 3, color: PALETTE.bronzeLight, alpha: 0.55 })
			g.circle(Math.cos(mid) * DIAL_RADIUS * 0.88, Math.sin(mid) * DIAL_RADIUS * 0.88, 6).fill(
				PALETTE.bronzeDark,
			)
			g.circle(Math.cos(mid) * DIAL_RADIUS * 0.55, Math.sin(mid) * DIAL_RADIUS * 0.55, 13).stroke({
				width: 2,
				color: PALETTE.bronzeDark,
				alpha: 0.7,
			})
			petal.addChild(g)
			petalLayer.addChild(petal)
			this.petals.push(petal)
		}

		const hub = new Graphics()
			.circle(0, 0, 64)
			.fill(horizontalGradient([PALETTE.bronzeDark, PALETTE.bronzeLight, PALETTE.bronze]))
			.stroke({ width: 3, color: PALETTE.bronzeDark })
			.moveTo(-26, -26)
			.lineTo(26, 26)
			.moveTo(26, -26)
			.lineTo(-26, 26)
			.stroke({ width: 6, color: PALETTE.bronzeDark })
		hub.label = 'hub'
		this.lid.addChild(hub)

		this.lid.eventMode = 'static'
		this.lid.cursor = 'zoom-in'
		this.lid.hitArea = new Circle(0, 0, DIAL_RADIUS)
		this.lid.on('pointertap', () => {
			if (this.busy) return
			if (!this.isZoomed) void this.zoomTo(CENTER.x + 120, CENTER.y + 60, 1.3)
			this.caption.show(
				'The Sphaira lies sealed beneath eight bronze petals. On its right side, an empty axle waits for a missing wheel.',
				7000,
			)
		})
	}

	// --- Beat 4: the rings ---------------------------------------------------

	private setRingsInteractive(active: boolean): void {
		for (const ring of this.rings) ring.view.eventMode = active ? 'static' : 'none'
	}

	private beginDrag(ring: number, event: FederatedPointerEvent): void {
		if (this.busy) return
		this.drag = {
			ring,
			lastAngle: this.pointerAngle(event),
			angle: 0,
			lastNotch: 0,
			startX: event.global.x,
			startY: event.global.y,
			moved: 0,
			ratios: this.puzzle.getDeltas(ring, 1),
		}
	}

	private moveDrag(event: FederatedPointerEvent): void {
		const drag = this.drag
		if (!drag) return

		const angle = this.pointerAngle(event)
		drag.angle += normalizeAngle(angle - drag.lastAngle)
		drag.lastAngle = angle
		drag.moved = Math.max(
			drag.moved,
			Math.hypot(event.global.x - drag.startX, event.global.y - drag.startY),
		)

		this.rings.forEach((ring, index) => {
			ring.targetRotation = ring.visualSteps * STEP_ANGLE + drag.ratios[index] * drag.angle
		})

		const notch = Math.round(drag.angle / STEP_ANGLE)
		if (notch !== drag.lastNotch) {
			drag.lastNotch = notch
			this.context.audio.play('ratchet')
		}
	}

	private endDrag(): void {
		const drag = this.drag
		if (!drag) return
		this.drag = null

		const isTap = drag.moved < TAP_DISTANCE && Math.abs(drag.angle) < STEP_ANGLE * 0.25
		const steps = isTap ? 1 : Math.round(drag.angle / STEP_ANGLE)

		if (steps !== 0) {
			const deltas = this.puzzle.rotate(drag.ring, steps)
			this.rings.forEach((ring, index) => (ring.visualSteps += deltas[index]))
			this.context.state.setRoomState('astrolabe', this.puzzle.positions)
			if (isTap) this.context.audio.play('ratchet')
		}

		for (const ring of this.rings) ring.targetRotation = ring.visualSteps * STEP_ANGLE
		this.refreshBeam()

		if (this.puzzle.solved) void this.onRingsAligned()
	}

	/** Angle in stage space: the camera may be zoomed, so global coordinates would be wrong. */
	private pointerAngle(event: FederatedPointerEvent): number {
		const point = event.getLocalPosition(this.stage)
		return Math.atan2(point.y - CENTER.y, point.x - CENTER.x)
	}

	private refreshBeam(): void {
		const blocked = this.puzzle.firstBlockedRing
		const endY = blocked === -1 ? LENS.y : CENTER.y - (RING_RADII[blocked] - RING_THICKNESS / 2) + 4
		this.beam.setPath([
			{ x: CENTER.x, y: CENTER.y },
			{ x: CENTER.x, y: endY },
		])
		this.rings.forEach((ring, index) =>
			ring.view.setAligned(this.puzzle.isAligned(index), PALETTE.amber),
		)
	}

	// --- Beat 5: the relief ----------------------------------------------

	private async onRingsAligned(): Promise<void> {
		this.busy = true
		this.setRingsInteractive(false)
		await this.tweens.wait(400)

		this.context.audio.play('chime')
		this.beam.color = PALETTE.amber
		void this.tweens.to(this.lensGlow, { alpha: 0.9 }, { duration: 900, ease: easeOutCubic })
		this.fx.burst(LENS.x, LENS.y, { count: 30, color: PALETTE.amber, speed: 240 })
		await this.resetCamera(900)

		// The crown lens bends the light across the hall to the carved relief
		const progress = { t: 0 }
		await this.tweens.to(
			progress,
			{ t: 1 },
			{
				duration: 900,
				ease: easeInCubic,
				onUpdate: () => {
					this.reliefBeam.setPath([
						LENS,
						{
							x: LENS.x + (RELIEF.x - LENS.x) * progress.t,
							y: LENS.y + (RELIEF.y - LENS.y) * progress.t,
						},
					])
				},
			},
		)
		this.context.audio.play('stone')
		this.shake(12, 1600)
		void this.tweens.to(this.reliefGlow, { alpha: 0.35 }, { duration: 1200 })
		this.debris.burst(RELIEF.x, RELIEF.y - RELIEF.height / 2, {
			count: 14,
			colors: [PALETTE.marble, PALETTE.marbleShade],
			floorY: 905,
			size: 8,
			speed: 220,
		})
		await this.tweens.to(
			this.reliefPanel,
			{ y: RELIEF.height + 20 },
			{ duration: 1800, ease: easeInOutCubic },
		)

		this.context.state.setFlag('astrolabe', FLAG.reliefOpen)
		this.scroll.visible = true
		this.scroll.alpha = 0
		void this.tweens.to(this.scroll, { alpha: 1 }, { duration: 600 })
		this.caption.show(
			'The carved stars sink into the wall. In the hollow behind them lies a rolled page.',
			7000,
		)
		this.busy = false
	}

	private async takeScroll(): Promise<void> {
		if (this.busy || !this.scroll.visible) return
		this.scroll.visible = false
		this.collectPage('first-light')
		await this.journal.waitForClose()
		if (!this.solved) {
			await this.completeRoom(
				RELIEF.x,
				RELIEF.y,
				'The Sphaira hums with light. Somewhere above, the doors of the Mirror Gallery unlock.',
			)
		}
	}

	// --- Static art ----------------------------------------------------------

	private createPedestal(): Graphics {
		const x = CENTER.x
		return new Graphics()
			.rect(x - 170, 800, 340, 90)
			.fill(verticalGradient(PALETTE.marble, PALETTE.marbleShade))
			.rect(x - 200, 890, 400, 22)
			.fill(PALETTE.marbleShade)
			.rect(x - 220, 912, 440, 14)
			.fill(PALETTE.marbleDark)
			.rect(x - 170, 800, 340, 90)
			.stroke({ width: 2, color: PALETTE.marbleDark })
	}

	private createDial(): Container {
		const dial = new Container({ eventMode: 'none' })
		dial.position.set(CENTER.x, CENTER.y)

		const g = new Graphics()
			.circle(0, 0, DIAL_RADIUS)
			.fill(verticalGradient(0x1b2330, 0x0c1018))
			.circle(0, 0, DIAL_RADIUS - 6)
			.stroke({ width: 1.5, color: PALETTE.bronzeLight, alpha: 0.4 })
		for (const radius of [169, 247]) {
			g.circle(0, 0, radius).stroke({ width: 1, color: PALETTE.bronzeLight, alpha: 0.25 })
		}
		for (let i = 0; i < 12; i++) {
			const angle = -Math.PI / 2 + i * STEP_ANGLE
			g.circle(Math.cos(angle) * 247, Math.sin(angle) * 247, i === 0 ? 5 : 3).fill(
				i === 0 ? PALETTE.turquoise : PALETTE.bronzeLight,
			)
		}
		g.moveTo(0, -60)
			.lineTo(0, -DIAL_RADIUS)
			.stroke({ width: 2, color: PALETTE.turquoise, alpha: 0.2 })
		dial.addChild(g)

		// Greek numerals Α to ΙΒ engraved between the inner rings
		const numerals = ['Α', 'Β', 'Γ', 'Δ', 'Ε', 'Ϛ', 'Ζ', 'Η', 'Θ', 'Ι', 'ΙΑ', 'ΙΒ']
		numerals.forEach((numeral, i) => {
			const angle = -Math.PI / 2 + i * STEP_ANGLE
			const label = createText(numeral, 'label', {
				fontFamily: ['Georgia', 'serif'],
				fontSize: 17,
				fill: PALETTE.bronzeLight,
				letterSpacing: 0,
			})
			label.anchor.set(0.5)
			label.alpha = i === 0 ? 1 : 0.7
			label.position.set(Math.cos(angle) * 169, Math.sin(angle) * 169)
			label.rotation = angle + Math.PI / 2
			dial.addChild(label)
		})
		return dial
	}

	private createCore(): Graphics {
		const { x, y } = CENTER
		return new Graphics()
			.circle(x, y, 58)
			.fill(PALETTE.bronzeDark)
			.circle(x, y, 58)
			.stroke({ width: 4, color: PALETTE.bronze })
			.regularPoly(x, y, 38, 6, Math.PI / 6)
			.fill({ color: PALETTE.turquoise, alpha: 0.85 })
			.regularPoly(x, y, 38, 6, Math.PI / 6)
			.stroke({ width: 3, color: PALETTE.bronzeLight })
			.regularPoly(x, y, 18, 6, Math.PI / 6)
			.fill({ color: PALETTE.ivory, alpha: 0.9 })
	}

	/** Marble aedicule with a pediment; its carved panel hides the next page. */
	private createRelief(): Container {
		const view = new Container()
		const { x, y, width, height } = RELIEF
		const left = x - width / 2
		const top = y - height / 2

		const frame = new Graphics()
		// Pediment and entablature
		const pediment = [left - 34, top - 22, x, top - 92, x + width / 2 + 34, top - 22]
		frame.poly(pediment).fill(PALETTE.marble)
		frame.poly(pediment).stroke({ width: 3, color: PALETTE.marbleShade })
		frame.circle(x, top - 48, 12).stroke({ width: 2, color: PALETTE.marbleDark })
		frame.rect(left - 34, top - 22, width + 68, 22).fill(PALETTE.marbleShade)
		drawMeander(frame, left - 26, top - 18, width + 52, 14, PALETTE.pompeian, 0.9)
		// Pilasters
		for (const px of [left - 26, x + width / 2 + 6]) {
			frame.rect(px, top, 20, height).fill(verticalGradient(PALETTE.marble, PALETTE.marbleShade))
		}
		frame.rect(left - 40, top + height, width + 80, 18).fill(PALETTE.marble)
		// The hollow behind the panel
		frame.rect(left, top, width, height).fill(0x0b0806)
		view.addChild(frame)

		// Rolled page waiting in the hollow
		const paper = new Graphics()
			.roundRect(-60, -16, 120, 32, 14)
			.fill(PALETTE.parchment)
			.stroke({ width: 2, color: 0xb59a6a })
			.ellipse(-60, 0, 8, 16)
			.fill(0xcdbb93)
			.ellipse(60, 0, 8, 16)
			.fill(0xcdbb93)
			.rect(-8, -17, 16, 34)
			.fill(PALETTE.pompeian)
		this.scroll.addChild(createGlow(PALETTE.amber, 90, 0.45), paper)
		this.scroll.position.set(x, y + 60)
		this.scroll.visible = false
		this.scroll.eventMode = 'static'
		this.scroll.cursor = 'pointer'
		this.scroll.hitArea = new Rectangle(-80, -40, 160, 80)
		this.scroll.on('pointertap', () => void this.takeScroll())
		view.addChild(this.scroll)

		// The carved panel slides down into the wall, clipped by the opening
		const panelArt = new Graphics()
			.rect(left, top, width, height)
			.fill(verticalGradient(PALETTE.marble, PALETTE.marbleShade))
			.rect(left + 12, top + 12, width - 24, height - 24)
			.stroke({ width: 2, color: PALETTE.marbleDark, alpha: 0.7 })
		const stars = [
			[x - 50, top + 70],
			[x - 10, top + 50],
			[x + 40, top + 80],
			[x + 20, top + 130],
			[x - 30, top + 150],
			[x + 55, top + 170],
		]
		panelArt.moveTo(stars[0][0], stars[0][1])
		for (const [sx, sy] of stars.slice(1)) panelArt.lineTo(sx, sy)
		panelArt.stroke({ width: 2, color: PALETTE.marbleDark, alpha: 0.8 })
		for (const [sx, sy] of stars) panelArt.star(sx, sy, 5, 8, 3).fill(PALETTE.marbleDark)
		const inscription = createText('ΧΡΟΝΟΣ', 'label', {
			fontFamily: ['Georgia', 'serif'],
			fontSize: 26,
			letterSpacing: 6,
			fill: PALETTE.marbleDark,
		})
		inscription.anchor.set(0.5)
		inscription.position.set(x + 3, top + height - 50)
		this.reliefPanel.addChild(panelArt, inscription)

		const mask = new Graphics().rect(left, top, width, height).fill(0xffffff)
		this.reliefPanel.mask = mask
		view.addChild(this.reliefPanel, mask)
		return view
	}
}
