import { Container, Graphics, type Sprite, type Ticker } from 'pixi.js'
import { createLensFrame } from '../art/ornaments'
import { PALETTE } from '../config'
import { easeOutCubic } from '../core/easing'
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
import { RoomScene } from './RoomScene'

const CELL = 104
const GRID = getGridSize(GALLERY_LEVEL)
const ORIGIN = { x: 960 - (GRID.cols * CELL) / 2, y: 268 }
const CRYSTAL_COLORS: Record<string, number> = { A: PALETTE.amber, B: PALETTE.coral }

function cellCenter(x: number, y: number): { x: number; y: number } {
	return { x: ORIGIN.x + (x + 0.5) * CELL, y: ORIGIN.y + (y + 0.5) * CELL }
}

interface CrystalView {
	id: string
	glow: Sprite
	gem: Graphics
	lit: boolean
}

export class MirrorGallery extends RoomScene {
	private readonly orientations: number[]
	private readonly mirrors: Mirror[] = []
	private readonly crystals: CrystalView[] = []
	private readonly beam = new Beam(PALETTE.azure)
	private readonly targetGlow: Sprite
	private readonly emitterGlow: Sprite
	private trace: BeamTrace
	private time = 0

	constructor(context: GameContext) {
		super(context, {
			id: 'gallery',
			title: 'The Mirror Gallery',
			objective: 'Guide the light through both resonance crystals into the floor lens.',
			accent: PALETTE.azure,
			seed: 23,
			rewardPage: 'mirrors',
			continueAt: { x: 1290, y: 872 },
			intro:
				'Polished mirrors stand on brass turntables. Turn them to carry the light through both resonance crystals and down into the lens set in the floor.',
			hints: [
				'Click a mirror to turn it a quarter turn. Pillars swallow the light; crystals let it pass and begin to sing.',
				'The lens lies below the lower-left mirror. The light must arrive there last, after visiting both crystals.',
				'Send the light up first, across the top row through the amber crystal, then down the far side and back along the bottom row.',
			],
		})

		const solution = [0, 1, 0, 0, 0, 0]
		this.orientations = this.solved
			? solution
			: restoreSteps(context.state.getRoomState('gallery'), GALLERY_LEVEL.initial, 2)

		const board = new Container()
		board.addChild(this.createFloorGrid())
		this.stage.addChild(board)

		// Lens set into the floor where the light must end
		const target = cellCenter(GALLERY_LEVEL.target.col, GALLERY_LEVEL.target.row)
		const lens = createLensFrame(34)
		lens.position.set(target.x, target.y)
		this.targetGlow = createGlow(PALETTE.amber, 160, 0)
		this.targetGlow.position.copyFrom(lens.position)
		this.stage.addChild(lens, this.targetGlow)

		this.createPillarsAndCrystals()
		this.stage.addChild(this.beam)

		getRotatableMirrors(GALLERY_LEVEL).forEach((cell, index) => {
			const mirror = new Mirror({
				size: CELL,
				orientation: this.orientations[index],
				audio: context.audio,
				tweens: this.tweens,
				onToggle: () => this.toggleMirror(index),
			})
			const center = cellCenter(cell.col, cell.row)
			mirror.position.set(center.x, center.y)
			mirror.enabled = !this.solved
			this.mirrors.push(mirror)
			this.stage.addChild(mirror)
		})

		this.emitterGlow = createGlow(PALETTE.azure, 110, 0.8)
		this.stage.addChild(this.createEmitter())

		this.addInspectable(
			'plaque',
			300,
			834,
			'“Light remembers every stone it passes. The lens beneath the gallery wakes only when both resonance crystals sing.” — Inscription of the Mirror-wright',
		)

		this.trace = traceBeam(GALLERY_LEVEL, this.orientations)
		this.refreshBeam()
		if (this.solved) this.targetGlow.alpha = 0.9
		this.start()
	}

	protected onUpdate(ticker: Ticker): void {
		this.time += ticker.deltaMS / 1000
		this.beam.update(ticker.deltaMS)
		this.emitterGlow.alpha = 0.6 + 0.2 * Math.sin(this.time * 3)

		for (const crystal of this.crystals) {
			const target = crystal.lit
				? 0.85 + 0.15 * Math.sin(this.time * 4 + crystal.id.charCodeAt(0))
				: 0.12
			crystal.glow.alpha += (target - crystal.glow.alpha) * 0.12
		}
	}

	private toggleMirror(index: number): void {
		this.orientations[index] = (this.orientations[index] + 1) % 2
		this.context.state.setRoomState('gallery', this.orientations)

		const wasLit = new Set(this.trace.litCrystals)
		this.trace = traceBeam(GALLERY_LEVEL, this.orientations)
		this.refreshBeam()

		for (const id of this.trace.litCrystals) {
			if (!wasLit.has(id)) {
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
		}

		if (this.trace.solved) void this.onSolved()
	}

	private refreshBeam(): void {
		this.beam.setPath(this.trace.points.map(point => cellCenter(point.x, point.y)))
		for (const crystal of this.crystals) crystal.lit = this.trace.litCrystals.has(crystal.id)
	}

	private async onSolved(): Promise<void> {
		for (const mirror of this.mirrors) mirror.enabled = false
		await this.tweens.wait(420)
		this.beam.color = PALETTE.amber
		void this.tweens.to(this.targetGlow, { alpha: 0.9 }, { duration: 900, ease: easeOutCubic })
		await this.completeRoom(
			this.targetGlow.x,
			this.targetGlow.y,
			'Both crystals ring in harmony and the floor lens blazes. Above the Atrium, the seals of the Orrery Dome fall away.',
		)
	}

	private createFloorGrid(): Graphics {
		const g = new Graphics()
		const width = GRID.cols * CELL
		const height = GRID.rows * CELL

		g.roundRect(ORIGIN.x - 22, ORIGIN.y - 22, width + 44, height + 44, 16)
			.fill({ color: PALETTE.night, alpha: 0.78 })
			.stroke({ width: 4, color: PALETTE.goldDark })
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
				g.rect(x + 3, y + 3, CELL - 6, CELL - 6).fill({ color: shade, alpha: 0.85 })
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
						.fill(PALETTE.stoneLight)
						.stroke({ width: 4, color: PALETTE.stoneEdge })
						.circle(x, y, CELL * 0.24)
						.stroke({ width: 2, color: PALETTE.gold, alpha: 0.7 })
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
			.fill(PALETTE.goldDark)
			.stroke({ width: 3, color: PALETTE.gold })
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

	private createEmitter(): Container {
		const { x, y } = cellCenter(GALLERY_LEVEL.emitter.col, GALLERY_LEVEL.emitter.row)
		const emitter = new Container({ eventMode: 'none' })
		const art = new Graphics()
			.roundRect(x - 64, y - 34, 70, 68, 10)
			.fill(PALETTE.brass)
			.stroke({ width: 3, color: PALETTE.goldDark })
			.poly([x + 6, y - 22, x + 30, y - 14, x + 30, y + 14, x + 6, y + 22])
			.fill(PALETTE.gold)
			.stroke({ width: 2, color: PALETTE.goldDark })
			.circle(x - 30, y, 18)
			.fill(PALETTE.azure)
			.stroke({ width: 3, color: PALETTE.goldLight })
		this.emitterGlow.position.set(x - 30, y)
		emitter.addChild(this.emitterGlow, art)
		return emitter
	}
}
