import { Container, Graphics, type Sprite } from 'pixi.js'
import { DESIGN_HEIGHT, DESIGN_WIDTH, PALETTE } from '../config'
import { Fire } from '../fx/Fire'
import { createGlow } from '../fx/textures'
import {
	archPath,
	drawDentils,
	drawEggAndDart,
	drawIonicColumn,
	drawMeander,
	drawShellNiche,
	horizontalGradient,
	verticalGradient,
} from './ornaments'

export const FLOOR_Y = 830
export const ENTABLATURE_BOTTOM = 188
export const COLUMN_XS = [120, 470, DESIGN_WIDTH - 470, DESIGN_WIDTH - 120]
export const NICHE_XS = [295, DESIGN_WIDTH - 295]

const CEILING_BOTTOM = 66
const FRIEZE_TOP = 98
const FRIEZE_BOTTOM = 142

export interface BackdropOptions {
	/** Room accent colour: tints the night sky haze. */
	accent: number
	/** Large arched window behind the room's mechanism. */
	window?: boolean
	/** Which shell niches (left, right) are drawn with a burning brazier. */
	niches?: [boolean, boolean]
	/** Seed for star placement so each room's sky looks different but stable. */
	seed?: number
}

interface Twinkle {
	sprite: Sprite
	phase: number
	speed: number
	base: number
}

/** Small deterministic PRNG (mulberry32) so the procedural art is identical on every visit. */
export function createRandom(seed: number): () => number {
	let state = seed >>> 0
	return () => {
		state = (state + 0x6d2b79f5) >>> 0
		let t = state
		t = Math.imul(t ^ (t >>> 15), t | 1)
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296
	}
}

/**
 * Interior of the sanctuary: a Greek temple hall rebuilt by Renaissance
 * hands. Coffered ceiling, Ionic order with a meander frieze, Pompeian
 * fresco panels, shell niches with braziers, an arched window over the
 * harbour of Syracuse and an inlaid marble floor.
 *
 * Static geometry is built once; only stars and fire animate.
 */
export class Backdrop extends Container {
	private readonly twinkles: Twinkle[] = []
	private readonly fires: Fire[] = []
	private time = 0

	constructor(private readonly options: BackdropOptions) {
		super({ eventMode: 'none' })
		const random = createRandom(options.seed ?? 7)
		const niches = options.niches ?? [true, true]

		this.addChild(this.createWall())
		if (options.window ?? true) this.addChild(this.createWindow(random))
		this.addChild(this.createEntablature())
		this.addChild(this.createColumnsAndNiches(niches))
		this.addChild(this.createFloor())
		this.createBraziers(niches)
	}

	update(deltaMS: number): void {
		this.time += deltaMS / 1000
		for (const star of this.twinkles) {
			star.sprite.alpha =
				star.base * (0.45 + 0.55 * Math.sin(this.time * star.speed + star.phase) ** 2)
		}
		for (const fire of this.fires) fire.update(deltaMS)
	}

	private createWall(): Graphics {
		const g = new Graphics()

		// Travertine wall, lit warmly from the braziers below
		g.rect(0, 0, DESIGN_WIDTH, FLOOR_Y).fill(verticalGradient(PALETTE.stoneDark, PALETTE.stone))

		// Fresco panels in the Pompeian manner between the columns
		for (const [left, right] of [
			[175, 415],
			[DESIGN_WIDTH - 415, DESIGN_WIDTH - 175],
		]) {
			g.rect(left, ENTABLATURE_BOTTOM + 40, right - left, 470).fill({
				color: PALETTE.pompeian,
				alpha: 0.55,
			})
			g.rect(left + 10, ENTABLATURE_BOTTOM + 50, right - left - 20, 450).stroke({
				width: 2,
				color: PALETTE.ochre,
				alpha: 0.55,
			})
		}

		// Dado: dark marble skirting with a faded meander
		g.rect(0, 720, DESIGN_WIDTH, FLOOR_Y - 720).fill(verticalGradient(0x2b1d18, 0x1a110e))
		g.moveTo(0, 720)
			.lineTo(DESIGN_WIDTH, 720)
			.stroke({ width: 3, color: PALETTE.marbleShade, alpha: 0.7 })
		drawMeander(g, 0, 744, DESIGN_WIDTH, 20, PALETTE.ochre, 0.3)

		// Coffered ceiling seen from below
		g.rect(0, 0, DESIGN_WIDTH, CEILING_BOTTOM).fill(PALETTE.deep)
		for (let x = 0; x < DESIGN_WIDTH; x += 96) {
			g.rect(x + 6, 6, 84, CEILING_BOTTOM - 12).fill(PALETTE.stoneDark)
			g.rect(x + 16, 14, 64, CEILING_BOTTOM - 28).fill(0x1d1611)
			g.circle(x + 48, CEILING_BOTTOM / 2, 7).fill({ color: PALETTE.gold, alpha: 0.6 })
		}
		return g
	}

	private createEntablature(): Graphics {
		const g = new Graphics()

		// Cornice with dentils
		g.rect(0, CEILING_BOTTOM, DESIGN_WIDTH, 18).fill(PALETTE.marble)
		g.rect(0, CEILING_BOTTOM + 18, DESIGN_WIDTH, 14).fill(PALETTE.marbleShade)
		drawDentils(g, 0, CEILING_BOTTOM + 18, DESIGN_WIDTH, 12)

		// Frieze: gold meander on Pompeian red
		g.rect(0, FRIEZE_TOP, DESIGN_WIDTH, FRIEZE_BOTTOM - FRIEZE_TOP).fill(PALETTE.pompeian)
		drawMeander(
			g,
			8,
			FRIEZE_TOP + 8,
			DESIGN_WIDTH,
			FRIEZE_BOTTOM - FRIEZE_TOP - 16,
			PALETTE.gold,
			0.85,
		)
		g.moveTo(0, FRIEZE_TOP)
			.lineTo(DESIGN_WIDTH, FRIEZE_TOP)
			.stroke({ width: 2, color: PALETTE.gold })
		g.moveTo(0, FRIEZE_BOTTOM)
			.lineTo(DESIGN_WIDTH, FRIEZE_BOTTOM)
			.stroke({ width: 2, color: PALETTE.gold })

		// Egg-and-dart moulding and a three-banded architrave
		drawEggAndDart(g, 0, FRIEZE_BOTTOM, DESIGN_WIDTH, 12)
		;[PALETTE.marble, PALETTE.marbleShade, PALETTE.marble].forEach((color, i) => {
			g.rect(0, FRIEZE_BOTTOM + 12 + i * 11, DESIGN_WIDTH, 11).fill(color)
		})
		g.rect(0, ENTABLATURE_BOTTOM - 1, DESIGN_WIDTH, 4).fill({ color: 0x000000, alpha: 0.35 })
		return g
	}

	private createWindow(random: () => number): Container {
		const view = new Container()
		const cx = DESIGN_WIDTH / 2
		const springY = 500
		const radius = 320
		const bottom = 800

		const sky = new Graphics()
		archPath(sky, cx, springY, radius, bottom).fill(verticalGradient(PALETTE.lapis, PALETTE.night))
		view.addChild(sky)

		const haze = createGlow(this.options.accent, 300, 0.12)
		haze.position.set(cx - 80, 420)
		view.addChild(haze)

		const insideArch = (x: number, y: number): boolean => {
			if (Math.abs(x - cx) > radius - 8 || y > bottom - 8) return false
			if (y >= springY) return true
			return Math.hypot(x - cx, y - springY) < radius - 8
		}

		const stars = new Graphics()
		for (let i = 0; i < 180; i++) {
			const x = cx - radius + random() * radius * 2
			const y = springY - radius + random() * 420
			if (!insideArch(x, y)) continue
			stars
				.circle(x, y, 0.7 + random() * 1.5)
				.fill({ color: PALETTE.ivory, alpha: 0.3 + random() * 0.6 })
		}
		view.addChild(stars)

		for (let i = 0; i < 16; i++) {
			const x = cx - radius + random() * radius * 2
			const y = springY - radius + random() * 380
			if (!insideArch(x, y)) continue
			const sprite = createGlow(i % 3 === 0 ? this.options.accent : PALETTE.ivory, 6 + random() * 8)
			sprite.position.set(x, y)
			view.addChild(sprite)
			this.twinkles.push({ sprite, phase: random() * 6, speed: 0.6 + random() * 1.6, base: 0.9 })
		}

		// Crescent moon over the harbour
		const moonGlow = createGlow(PALETTE.ivory, 90, 0.25)
		moonGlow.position.set(cx + 170, 300)
		const moon = new Graphics()
			.circle(cx + 170, 300, 24)
			.fill(PALETTE.ivory)
			.circle(cx + 180, 293, 21)
			.fill(0x22355f)
		view.addChild(moonGlow, moon)

		view.addChild(this.createHarbour(cx, radius, bottom))

		// Archivolt: marble voussoirs with a carved keystone
		const frame = new Graphics()
		archPath(frame, cx, springY, radius + 22, bottom + 6).stroke({
			width: 44,
			color: PALETTE.marble,
		})
		archPath(frame, cx, springY, radius + 1, bottom).stroke({ width: 3, color: PALETTE.marbleDark })
		archPath(frame, cx, springY, radius + 44, bottom + 10).stroke({
			width: 3,
			color: PALETTE.marbleShade,
		})
		for (let i = 1; i < 18; i++) {
			const angle = Math.PI + (i / 18) * Math.PI
			frame
				.moveTo(cx + Math.cos(angle) * (radius + 1), springY + Math.sin(angle) * (radius + 1))
				.lineTo(cx + Math.cos(angle) * (radius + 43), springY + Math.sin(angle) * (radius + 43))
		}
		frame.stroke({ width: 2, color: PALETTE.marbleShade })
		const keyTop = springY - radius - 52
		frame
			.poly([cx - 30, keyTop, cx + 30, keyTop, cx + 22, keyTop + 62, cx - 22, keyTop + 62])
			.fill(PALETTE.marble)
			.stroke({ width: 2, color: PALETTE.marbleDark })
		frame.circle(cx, keyTop + 28, 11).stroke({ width: 2, color: PALETTE.marbleDark })
		// Sill
		frame.rect(cx - radius - 60, bottom, radius * 2 + 120, 20).fill(PALETTE.marble)
		frame.rect(cx - radius - 50, bottom + 20, radius * 2 + 100, 8).fill(PALETTE.marbleDark)
		view.addChild(frame)

		return view
	}

	/** Silhouette of Syracuse at night: hills, cypresses, a temple on the headland and the moonlit sea. */
	private createHarbour(cx: number, radius: number, bottom: number): Graphics {
		const g = new Graphics()
		const left = cx - radius
		const right = cx + radius
		const sea = 690

		g.rect(left, sea, radius * 2, bottom - sea).fill(verticalGradient(0x1c2c4f, 0x0b111e))
		for (let i = 0; i < 9; i++) {
			const y = sea + 10 + i * 11
			const w = 70 - i * 6
			g.moveTo(cx + 170 - w, y).lineTo(cx + 170 + w, y)
		}
		g.stroke({ width: 2, color: PALETTE.ivory, alpha: 0.18 })

		const hill = 0x0c0f18
		g.moveTo(left, sea + 6)
			.bezierCurveTo(left + 120, sea - 60, left + 230, sea - 40, cx - 40, sea - 8)
			.lineTo(cx - 40, sea + 4)
			.lineTo(left, sea + 10)
			.closePath()
			.fill(hill)
		g.moveTo(right, sea + 2)
			.bezierCurveTo(right - 90, sea - 70, right - 200, sea - 30, cx + 60, sea - 4)
			.lineTo(cx + 60, sea + 4)
			.lineTo(right, sea + 8)
			.closePath()
			.fill(hill)

		// Temple on the left headland
		const tx = left + 150
		const ty = sea - 46
		g.poly([tx - 54, ty - 26, tx + 54, ty - 26, tx, ty - 48]).fill(hill)
		g.rect(tx - 54, ty - 28, 108, 6).fill(hill)
		for (let i = 0; i < 6; i++) g.rect(tx - 50 + i * 19, ty - 22, 6, 28).fill(hill)
		g.rect(tx - 58, ty + 4, 116, 6).fill(hill)

		// Cypresses
		for (const [x, h] of [
			[right - 90, 74],
			[right - 66, 92],
			[right - 44, 66],
			[left + 268, 58],
		]) {
			g.ellipse(x, sea - 40 - h / 2, 8, h / 2).fill(hill)
		}
		return g
	}

	private createColumnsAndNiches(niches: [boolean, boolean]): Graphics {
		const g = new Graphics()
		NICHE_XS.forEach((x, index) => {
			if (niches[index]) drawShellNiche(g, x, 440, 84, 700)
		})
		for (const x of COLUMN_XS) drawIonicColumn(g, x, ENTABLATURE_BOTTOM, FLOOR_Y, 70)
		return g
	}

	private createFloor(): Graphics {
		const g = new Graphics()
		g.rect(0, FLOOR_Y, DESIGN_WIDTH, DESIGN_HEIGHT - FLOOR_Y).fill(
			verticalGradient(PALETTE.marbleDark, 0x2a221b),
		)
		g.moveTo(0, FLOOR_Y)
			.lineTo(DESIGN_WIDTH, FLOOR_Y)
			.stroke({ width: 4, color: PALETTE.marble, alpha: 0.7 })

		// Perspective joints converging to a vanishing point behind the window
		const vx = DESIGN_WIDTH / 2
		const vy = 260
		for (let xb = -1600; xb <= DESIGN_WIDTH + 1600; xb += 170) {
			const t = (FLOOR_Y - vy) / (DESIGN_HEIGHT - vy)
			g.moveTo(vx + (xb - vx) * t, FLOOR_Y).lineTo(xb, DESIGN_HEIGHT)
		}
		for (let i = 1; i <= 6; i++) {
			const y = FLOOR_Y + (DESIGN_HEIGHT - FLOOR_Y) * Math.pow(i / 6, 1.7)
			g.moveTo(0, y).lineTo(DESIGN_WIDTH, y)
		}
		g.stroke({ width: 2, color: 0x2a221b, alpha: 0.55 })

		// Cosmatesque rota: porphyry, serpentine and marble rings with a guilloche band
		const cx = DESIGN_WIDTH / 2
		const cy = 965
		g.ellipse(cx, cy, 600, 82).fill({ color: PALETTE.marbleShade, alpha: 0.35 })
		g.ellipse(cx, cy, 560, 76).fill(0x4a1c17)
		g.ellipse(cx, cy, 500, 68).fill(PALETTE.marbleShade)
		for (let i = 0; i < 40; i++) {
			const angle = (i / 40) * Math.PI * 2
			g.ellipse(cx + Math.cos(angle) * 530, cy + Math.sin(angle) * 72, 14, 3).fill({
				color: PALETTE.ochre,
				alpha: 0.75,
			})
		}
		g.ellipse(cx, cy, 440, 58).fill(0x26382a)
		g.ellipse(cx, cy, 300, 40).fill(0x4a1c17)
		g.ellipse(cx, cy, 300, 40).stroke({ width: 3, color: PALETTE.gold, alpha: 0.6 })
		g.ellipse(cx, cy, 560, 76).stroke({ width: 3, color: PALETTE.gold, alpha: 0.5 })

		// Dark band nearest the camera for depth
		g.rect(0, DESIGN_HEIGHT - 40, DESIGN_WIDTH, 40).fill({ color: 0x000000, alpha: 0.35 })
		return g
	}

	private createBraziers(niches: [boolean, boolean]): void {
		NICHE_XS.forEach((x, index) => {
			if (!niches[index]) return

			// Warm light spilling across the wall
			const wash = createGlow(PALETTE.amber, 300, 0.28)
			wash.position.set(x, 560)
			this.addChild(wash)

			const tripod = new Graphics()
			const base = 700
			for (const dx of [-34, 0, 34]) tripod.moveTo(x + dx * 0.4, base - 70).lineTo(x + dx, base)
			tripod.stroke({ width: 5, color: PALETTE.bronzeDark })
			for (const dx of [-34, 34]) tripod.circle(x + dx, base - 2, 5).fill(PALETTE.bronze)
			tripod
				.moveTo(x - 52, base - 92)
				.quadraticCurveTo(x, base - 50, x + 52, base - 92)
				.closePath()
				.fill(
					horizontalGradient([
						PALETTE.bronzeDark,
						PALETTE.bronzeLight,
						PALETTE.bronze,
						PALETTE.bronzeDark,
					]),
				)
			tripod
				.ellipse(x, base - 92, 52, 8)
				.fill(0x2a170b)
				.stroke({ width: 2, color: PALETTE.bronzeLight })
			this.addChild(tripod)

			const fire = new Fire(0.85)
			fire.position.set(x, base - 94)
			this.addChild(fire)
			this.fires.push(fire)
		})
	}
}
