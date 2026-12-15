import { Graphics, type FederatedPointerEvent, type Sprite, type Ticker } from 'pixi.js'
import { createLensFrame } from '../art/ornaments'
import { PALETTE } from '../config'
import { easeOutCubic } from '../core/easing'
import type { GameContext } from '../core/GameContext'
import { AstralRing } from '../entities/AstralRing'
import { Beam } from '../fx/Beam'
import { createGlow } from '../fx/textures'
import { normalizeAngle, restoreSteps } from '../puzzles/math'
import { ASTROLABE_PUZZLE, RING_STEPS, RingPuzzle } from '../puzzles/RingPuzzle'
import { RoomScene } from './RoomScene'

const CENTER = { x: 960, y: 545 }
const RING_RADII = [135, 215, 295]
const RING_THICKNESS = 40
const GAP_ANGLE = 0.44
const STEP_ANGLE = (Math.PI * 2) / RING_STEPS
const LENS = { x: 960, y: 158, radius: 34 }
const ROTATION_SMOOTHING = 0.22
const TAP_DISTANCE = 6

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

export class AstrolabeHall extends RoomScene {
	private readonly puzzle: RingPuzzle
	private readonly rings: RingView[] = []
	private readonly beam = new Beam(PALETTE.turquoise)
	private readonly coreGlow: Sprite
	private readonly lensGlow: Sprite
	private drag: DragState | null = null
	private time = 0

	constructor(context: GameContext) {
		super(context, {
			id: 'astrolabe',
			title: 'The Astrolabe Hall',
			objective: 'Open a path for the light of the core to reach the crown lens.',
			accent: PALETTE.turquoise,
			seed: 11,
			intro:
				'The great astrolabe has fallen silent. Turn its three rings until the light of the core can rise through every aperture to the crown lens.',
			hints: [
				'Drag a ring to turn it, or click it to advance one notch. Light passes only through an aperture that faces the lens.',
				'The rings are geared: the inner ring turns the middle one the opposite way, and the middle ring drives the outer one.',
				'Align the innermost ring first, then the middle, then the outer. Each step leaves the rings inside it untouched.',
			],
		})

		const saved = context.state.getRoomState('astrolabe')
		const positions = this.solved
			? [0, 0, 0]
			: restoreSteps(saved, ASTROLABE_PUZZLE.initial, RING_STEPS)
		this.puzzle = new RingPuzzle(ASTROLABE_PUZZLE, positions)

		this.stage.addChild(this.createDial())

		const lens = createLensFrame(LENS.radius)
		lens.position.set(LENS.x, LENS.y)
		this.lensGlow = createGlow(PALETTE.amber, 170, 0)
		this.lensGlow.position.set(LENS.x, LENS.y)

		this.stage.addChild(this.beam, lens, this.lensGlow)

		RING_RADII.forEach((radius, index) => {
			const view = new AstralRing({
				radius,
				thickness: RING_THICKNESS,
				gapAngle: GAP_ANGLE,
				accent: PALETTE.turquoise,
				interactive: !this.solved,
				onDragStart: event => this.beginDrag(index, event),
				onDragMove: event => this.moveDrag(event),
				onDragEnd: () => this.endDrag(),
			})
			view.position.set(CENTER.x, CENTER.y)
			const steps = this.puzzle.positions[index]
			view.rotation = steps * STEP_ANGLE
			this.rings.push({ view, visualSteps: steps, targetRotation: view.rotation })
			this.stage.addChild(view)
		})

		this.coreGlow = createGlow(PALETTE.turquoise, 150, 0.8)
		this.coreGlow.position.set(CENTER.x, CENTER.y)
		this.stage.addChild(this.coreGlow, this.createCore())

		this.addInspectable(
			'journal',
			300,
			834,
			'“The rings are geared to one another, as the heavens are. Set the innermost first; the others follow its turning and may be corrected after.” — Journal of Elias Valcourt, 1641',
		)
		this.addInspectable(
			'chart',
			1620,
			834,
			'A chart of the winter sky, annotated in faded ink: “When the light reaches the crown lens, the Mirror Gallery shall wake.”',
		)

		this.refreshBeam()
		if (this.solved) this.showSolvedState()
		this.start()
	}

	protected onUpdate(ticker: Ticker): void {
		this.time += ticker.deltaMS / 1000
		const t = 1 - Math.pow(1 - ROTATION_SMOOTHING, ticker.deltaTime)
		for (const ring of this.rings) {
			ring.view.rotation += (ring.targetRotation - ring.view.rotation) * t
		}

		this.coreGlow.alpha = 0.65 + 0.2 * Math.sin(this.time * 2.4)
		this.beam.update(ticker.deltaMS)
	}

	private beginDrag(ring: number, event: FederatedPointerEvent): void {
		const angle = this.pointerAngle(event)
		this.drag = {
			ring,
			lastAngle: angle,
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

		// A ratchet click for every notch passed gives the brass a tactile feel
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

		if (this.puzzle.solved) void this.onSolved()
	}

	private pointerAngle(event: FederatedPointerEvent): number {
		const point = event.getLocalPosition(this.view)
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

	private async onSolved(): Promise<void> {
		for (const ring of this.rings) ring.view.eventMode = 'none'
		await this.tweens.wait(350)
		this.showSolvedState()
		await this.completeRoom(
			LENS.x,
			LENS.y,
			'The astrolabe awakens. Light floods the crown lens, and somewhere below, the doors of the Mirror Gallery unlock.',
		)
	}

	private showSolvedState(): void {
		this.beam.color = PALETTE.amber
		void this.tweens.to(this.lensGlow, { alpha: 0.9 }, { duration: 900, ease: easeOutCubic })
	}

	private createDial(): Graphics {
		const { x, y } = CENTER
		const g = new Graphics()
			.circle(x, y, 352)
			.fill({ color: PALETTE.night, alpha: 0.72 })
			.circle(x, y, 352)
			.stroke({ width: 4, color: PALETTE.goldDark })
			.circle(x, y, 340)
			.stroke({ width: 1.5, color: PALETTE.gold, alpha: 0.5 })

		// Zodiac-style divisions on the dial plate
		for (let i = 0; i < 24; i++) {
			const angle = (i / 24) * Math.PI * 2
			const inner = i % 2 === 0 ? 322 : 330
			g.moveTo(x + Math.cos(angle) * inner, y + Math.sin(angle) * inner).lineTo(
				x + Math.cos(angle) * 340,
				y + Math.sin(angle) * 340,
			)
		}
		g.stroke({ width: 2, color: PALETTE.gold, alpha: 0.5 })

		// The path of light: a faint guide from the core to the lens
		g.moveTo(x, y - 60)
			.lineTo(x, LENS.y + LENS.radius)
			.stroke({ width: 2, color: PALETTE.turquoise, alpha: 0.18 })
		return g
	}

	private createCore(): Graphics {
		const { x, y } = CENTER
		return new Graphics()
			.circle(x, y, 62)
			.fill(PALETTE.goldDark)
			.circle(x, y, 62)
			.stroke({ width: 4, color: PALETTE.gold })
			.regularPoly(x, y, 42, 6, Math.PI / 6)
			.fill({ color: PALETTE.turquoise, alpha: 0.85 })
			.regularPoly(x, y, 42, 6, Math.PI / 6)
			.stroke({ width: 3, color: PALETTE.goldLight })
			.regularPoly(x, y, 22, 6, Math.PI / 6)
			.fill({ color: PALETTE.ivory, alpha: 0.9 })
	}
}
