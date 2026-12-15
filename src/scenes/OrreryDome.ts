import { Container, Graphics, type Sprite, type Ticker } from 'pixi.js'
import { createLensFrame } from '../art/ornaments'
import { PALETTE } from '../config'
import { easeInOutCubic, easeOutCubic } from '../core/easing'
import type { GameContext } from '../core/GameContext'
import { Lever } from '../entities/Lever'
import { Beam } from '../fx/Beam'
import { createGlow } from '../fx/textures'
import { restoreSteps } from '../puzzles/math'
import { ORBIT_STEPS, ORRERY_INITIAL, ORRERY_LEVERS, OrreryPuzzle } from '../puzzles/OrreryPuzzle'
import { Button } from '../ui/Button'
import { RoomScene } from './RoomScene'

const SUN = { x: 960, y: 410 }
const ORBIT_RADII = [100, 172, 245]
const PLANET_SIZES = [15, 21, 18]
const PLANET_COLORS = [PALETTE.azure, PALETTE.emerald, PALETTE.coral]
const STEP_ANGLE = (Math.PI * 2) / ORBIT_STEPS
const TELESCOPE = { x: 960, y: 112, radius: 26 }
const LEVER_Y = 860

interface PlanetView {
	arm: Container
	glow: Sprite
	visualSteps: number
}

export class OrreryDome extends RoomScene {
	private readonly puzzle: OrreryPuzzle
	private readonly planets: PlanetView[] = []
	private readonly levers: Lever[] = []
	private readonly rewind: Button
	private readonly beam = new Beam(PALETTE.amber)
	private readonly sunGlow: Sprite
	private readonly lensGlow: Sprite
	private time = 0
	private completing = false

	constructor(context: GameContext) {
		super(context, {
			id: 'orrery',
			title: 'The Orrery Dome',
			objective: 'Bring every world into line beneath the great telescope.',
			accent: PALETTE.amber,
			seed: 37,
			rewardPage: 'alignment',
			continueAt: { x: 1600, y: 760 },
			intro:
				'An orrery of brass worlds circles a captive sun. Pull the floor levers to move the planets, and align all three beneath the telescope to reopen the dome.',
			hints: [
				'Each lever moves the worlds shown by its gems one step around their orbits. Every world must rest at the top, beneath the telescope.',
				'Sol moves all three worlds, Gemini the inner pair, Libra the outer pair. Rewind undoes your last pull.',
				'First pull Libra until the middle world sits at the same position as the inner one. Then Sol aligns the outer world, and Gemini brings the inner pair home together.',
			],
		})

		const positions = this.solved
			? [0, 0, 0]
			: restoreSteps(context.state.getRoomState('orrery'), ORRERY_INITIAL, ORBIT_STEPS)
		this.puzzle = new OrreryPuzzle(ORRERY_LEVERS, positions)

		this.stage.addChild(this.createDial(), this.createTelescope())

		const lens = createLensFrame(TELESCOPE.radius)
		lens.position.set(TELESCOPE.x, TELESCOPE.y)
		this.lensGlow = createGlow(PALETTE.amber, 150, 0)
		this.lensGlow.position.copyFrom(lens.position)
		this.beam.visible = false
		this.stage.addChild(this.beam, lens, this.lensGlow)

		ORBIT_RADII.forEach((radius, index) => {
			const arm = new Container({ eventMode: 'none' })
			arm.position.set(SUN.x, SUN.y)
			const glow = createGlow(PLANET_COLORS[index], PLANET_SIZES[index] * 3, 0.35)
			glow.y = -radius
			const art = new Graphics()
				.moveTo(0, -18)
				.lineTo(0, -radius + PLANET_SIZES[index])
				.stroke({ width: 3, color: PALETTE.brass })
				.circle(0, -radius, PLANET_SIZES[index])
				.fill(PLANET_COLORS[index])
				.stroke({ width: 3, color: PALETTE.goldLight })
				.circle(
					-PLANET_SIZES[index] * 0.3,
					-radius - PLANET_SIZES[index] * 0.3,
					PLANET_SIZES[index] * 0.32,
				)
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
			view.enabled = !this.solved
			this.levers.push(view)
			this.stage.addChild(view)
		})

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
			834,
			'“Sol moves all the worlds; the Twins move the inner pair; the Scales the outer. Bring every world beneath the great glass and the dome will open to the sky.” — Valcourt, 1643',
		)

		this.refreshAlignment()
		if (this.solved) this.showSolvedState()
		this.start()
	}

	protected onUpdate(ticker: Ticker): void {
		this.time += ticker.deltaMS / 1000
		this.sunGlow.alpha = 0.75 + 0.15 * Math.sin(this.time * 1.8)
		this.beam.update(ticker.deltaMS)
	}

	private pullLever(index: number): void {
		const deltas = this.puzzle.pull(index)
		this.animatePlanets(deltas)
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
		if (this.puzzle.solved && !this.completing) {
			this.completing = true
			for (const lever of this.levers) lever.enabled = false
			// Let the planets finish swinging into line before the celebration
			void this.tweens.wait(950).then(() => this.onSolved())
		}
	}

	private refreshAlignment(): void {
		this.planets.forEach((planet, index) => {
			planet.glow.alpha = this.puzzle.positions[index] === 0 ? 0.95 : 0.3
		})
	}

	private async onSolved(): Promise<void> {
		this.rewind.visible = false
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

	private createDial(): Graphics {
		const { x, y } = SUN
		const g = new Graphics()
			.circle(x, y, 280)
			.fill({ color: PALETTE.night, alpha: 0.75 })
			.circle(x, y, 280)
			.stroke({ width: 4, color: PALETTE.goldDark })
			.circle(x, y, 270)
			.stroke({ width: 1.5, color: PALETTE.gold, alpha: 0.5 })

		for (const radius of ORBIT_RADII) {
			g.circle(x, y, radius).stroke({ width: 2, color: PALETTE.gold, alpha: 0.45 })
			for (let i = 0; i < ORBIT_STEPS; i++) {
				const angle = -Math.PI / 2 + i * STEP_ANGLE
				const isTarget = i === 0
				g.circle(
					x + Math.cos(angle) * radius,
					y + Math.sin(angle) * radius,
					isTarget ? 6 : 3.5,
				).fill(isTarget ? PALETTE.turquoise : PALETTE.goldDark)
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
			.poly([x - 22, y - 10, x + 22, y - 10, x + 14, y - 74, x - 14, y - 74])
			.fill(PALETTE.brass)
			.stroke({ width: 3, color: PALETTE.goldDark })
			.rect(x - 26, y - 46, 52, 8)
			.fill(PALETTE.goldLight)
			.rect(x - 18, y - 84, 36, 12)
			.fill(PALETTE.gold)
	}
}
