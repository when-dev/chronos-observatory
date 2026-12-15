import { Container, Graphics, type Sprite } from 'pixi.js'
import { DESIGN_HEIGHT, DESIGN_WIDTH, PALETTE } from '../config'
import { createGlow } from '../fx/textures'
import { archPath, drawPilaster, verticalGradient } from './ornaments'

export const FLOOR_Y = 830
const CORNICE_BOTTOM = 96

export interface BackdropOptions {
	/** Room accent colour: sky tint, star colour and lamp glow. */
	accent: number
	/** Large arched window behind the room's mechanism. */
	window?: boolean
	/** Seed for star placement so each room's sky looks different but stable. */
	seed?: number
}

interface Twinkle {
	sprite: Sprite
	phase: number
	speed: number
	base: number
}

interface Flame {
	sprite: Sprite
	phase: number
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
 * Procedurally drawn observatory interior: stone wall, pilasters, cornice,
 * an arched star window and a perspective floor with a gilded inlay.
 * Static geometry is built once; only stars and lamp flames animate.
 */
export class Backdrop extends Container {
	private readonly twinkles: Twinkle[] = []
	private readonly flames: Flame[] = []
	private time = 0

	constructor(private readonly options: BackdropOptions) {
		super({ eventMode: 'none' })
		const random = createRandom(options.seed ?? 7)

		this.addChild(this.createWall())
		if (options.window ?? true) this.addChild(this.createWindow(random))
		this.addChild(this.createArchitecture())
		this.addChild(this.createFloor())
		this.createLamps()
	}

	update(deltaMS: number): void {
		this.time += deltaMS / 1000

		for (const star of this.twinkles) {
			star.sprite.alpha =
				star.base * (0.45 + 0.55 * Math.sin(this.time * star.speed + star.phase) ** 2)
		}
		for (const flame of this.flames) {
			const flicker =
				0.75 + 0.15 * Math.sin(this.time * 7.3 + flame.phase) + 0.1 * Math.sin(this.time * 13.1)
			flame.sprite.alpha = 0.55 * flicker
		}
	}

	private createWall(): Graphics {
		const g = new Graphics()
		g.rect(0, 0, DESIGN_WIDTH, FLOOR_Y).fill(verticalGradient(PALETTE.stone, PALETTE.stoneDark))

		// Ashlar courses: horizontal joints with staggered vertical joints
		for (let y = CORNICE_BOTTOM + 60, course = 0; y < FLOOR_Y; y += 62, course++) {
			g.moveTo(0, y)
				.lineTo(DESIGN_WIDTH, y)
				.stroke({ width: 2, color: PALETTE.stoneDark, alpha: 0.55 })
			const offset = course % 2 === 0 ? 0 : 70
			for (let x = offset; x < DESIGN_WIDTH; x += 140) {
				g.moveTo(x, y - 62)
					.lineTo(x, y)
					.stroke({ width: 2, color: PALETTE.stoneDark, alpha: 0.35 })
			}
		}

		// Cornice with dentils
		g.rect(0, 0, DESIGN_WIDTH, 40).fill(PALETTE.night)
		g.rect(0, 40, DESIGN_WIDTH, CORNICE_BOTTOM - 40).fill(
			verticalGradient(PALETTE.stoneLight, PALETTE.stone),
		)
		g.moveTo(0, CORNICE_BOTTOM)
			.lineTo(DESIGN_WIDTH, CORNICE_BOTTOM)
			.stroke({ width: 3, color: PALETTE.gold, alpha: 0.85 })
		for (let x = 8; x < DESIGN_WIDTH; x += 32) {
			g.rect(x, CORNICE_BOTTOM + 3, 18, 12).fill({ color: PALETTE.stoneLight, alpha: 0.9 })
		}
		g.moveTo(0, 48).lineTo(DESIGN_WIDTH, 48).stroke({ width: 1, color: PALETTE.goldDark })

		return g
	}

	private createWindow(random: () => number): Container {
		const view = new Container()
		const cx = DESIGN_WIDTH / 2
		const springY = 490
		const radius = 350
		const bottom = 800

		const sky = new Graphics()
		archPath(sky, cx, springY, radius, bottom).fill(verticalGradient(0x0b2a44, PALETTE.night))
		view.addChild(sky)

		// Accent nebula haze inside the window
		const haze = createGlow(this.options.accent, 330, 0.16)
		haze.position.set(cx, 380)
		view.addChild(haze)

		const stars = new Graphics()
		const insideArch = (x: number, y: number): boolean => {
			if (Math.abs(x - cx) > radius - 12 || y > bottom - 12) return false
			if (y >= springY) return true
			return Math.hypot(x - cx, y - springY) < radius - 12
		}

		for (let i = 0; i < 160; i++) {
			const x = cx - radius + random() * radius * 2
			const y = springY - radius + random() * (bottom - springY + radius)
			if (!insideArch(x, y)) continue
			stars
				.circle(x, y, 0.8 + random() * 1.6)
				.fill({ color: PALETTE.ivory, alpha: 0.35 + random() * 0.6 })
		}
		view.addChild(stars)

		for (let i = 0; i < 18; i++) {
			const x = cx - radius + random() * radius * 2
			const y = springY - radius + random() * (bottom - springY + radius)
			if (!insideArch(x, y)) continue
			const sprite = createGlow(i % 3 === 0 ? this.options.accent : PALETTE.ivory, 7 + random() * 8)
			sprite.position.set(x, y)
			view.addChild(sprite)
			this.twinkles.push({ sprite, phase: random() * 6, speed: 0.6 + random() * 1.6, base: 0.9 })
		}

		// Tracery: mullions, transom and a rose medallion
		const tracery = new Graphics()
		for (const mx of [cx - 175, cx, cx + 175]) {
			tracery.moveTo(mx, springY - (mx === cx ? radius : 300)).lineTo(mx, bottom)
		}
		tracery.moveTo(cx - radius, 620).lineTo(cx + radius, 620)
		tracery.stroke({ width: 6, color: PALETTE.stoneDark, alpha: 0.9 })
		tracery.circle(cx, 330, 110).stroke({ width: 7, color: PALETTE.stoneDark, alpha: 0.9 })
		tracery.circle(cx, 330, 110).stroke({ width: 2, color: PALETTE.gold, alpha: 0.5 })
		for (let i = 0; i < 12; i++) {
			const angle = (i / 12) * Math.PI * 2
			tracery
				.moveTo(cx + Math.cos(angle) * 30, 330 + Math.sin(angle) * 30)
				.lineTo(cx + Math.cos(angle) * 110, 330 + Math.sin(angle) * 110)
		}
		tracery.stroke({ width: 3, color: PALETTE.stoneDark, alpha: 0.85 })
		view.addChild(tracery)

		// Moulded frame
		const frame = new Graphics()
		archPath(frame, cx, springY, radius + 16, bottom + 6).stroke({
			width: 30,
			color: PALETTE.stoneLight,
		})
		archPath(frame, cx, springY, radius + 4, bottom).stroke({ width: 5, color: PALETTE.gold })
		archPath(frame, cx, springY, radius + 30, bottom + 12).stroke({
			width: 2,
			color: PALETTE.goldDark,
		})
		// Keystone
		frame
			.poly([cx - 26, 104, cx + 26, 104, cx + 18, 152, cx - 18, 152])
			.fill(PALETTE.stoneLight)
			.stroke({ width: 2, color: PALETTE.gold })
		// Sill
		frame.rect(cx - radius - 40, bottom, radius * 2 + 80, 22).fill(PALETTE.stoneLight)
		frame
			.moveTo(cx - radius - 40, bottom)
			.lineTo(cx + radius + 40, bottom)
			.stroke({ width: 2, color: PALETTE.gold })
		view.addChild(frame)

		return view
	}

	private createArchitecture(): Graphics {
		const g = new Graphics()
		const top = CORNICE_BOTTOM + 14
		for (const x of [120, 470, DESIGN_WIDTH - 470, DESIGN_WIDTH - 120]) {
			drawPilaster(g, x, top, FLOOR_Y, 84)
		}

		// Shallow niches between the pilasters hold the wall lamps
		for (const x of [295, DESIGN_WIDTH - 295]) {
			archPath(g, x, 360, 80, 700).fill({ color: PALETTE.night, alpha: 0.55 })
			archPath(g, x, 360, 80, 700).stroke({ width: 3, color: PALETTE.gold, alpha: 0.55 })
			g.rect(x - 96, 700, 192, 16).fill(PALETTE.stoneLight)
		}
		return g
	}

	private createFloor(): Graphics {
		const g = new Graphics()
		g.rect(0, FLOOR_Y, DESIGN_WIDTH, DESIGN_HEIGHT - FLOOR_Y).fill(
			verticalGradient(PALETTE.stoneLight, PALETTE.night),
		)
		g.moveTo(0, FLOOR_Y)
			.lineTo(DESIGN_WIDTH, FLOOR_Y)
			.stroke({ width: 4, color: PALETTE.gold, alpha: 0.7 })

		// Perspective joints converging to a vanishing point behind the window
		const vx = DESIGN_WIDTH / 2
		const vy = 260
		for (let xb = -1600; xb <= DESIGN_WIDTH + 1600; xb += 190) {
			const t = (FLOOR_Y - vy) / (DESIGN_HEIGHT - vy)
			const xTop = vx + (xb - vx) * t
			g.moveTo(xTop, FLOOR_Y).lineTo(xb, DESIGN_HEIGHT)
		}
		for (let i = 1; i <= 6; i++) {
			const y = FLOOR_Y + (DESIGN_HEIGHT - FLOOR_Y) * Math.pow(i / 6, 1.7)
			g.moveTo(0, y).lineTo(DESIGN_WIDTH, y)
		}
		g.stroke({ width: 2, color: PALETTE.stoneDark, alpha: 0.7 })

		// Gilded compass inlay
		const cx = DESIGN_WIDTH / 2
		const cy = 968
		g.ellipse(cx, cy, 560, 78).stroke({ width: 3, color: PALETTE.gold, alpha: 0.35 })
		g.ellipse(cx, cy, 470, 62).stroke({ width: 2, color: PALETTE.gold, alpha: 0.25 })
		const points: number[] = []
		for (let i = 0; i < 16; i++) {
			const angle = (i / 16) * Math.PI * 2
			const r = i % 2 === 0 ? (i % 4 === 0 ? 1 : 0.62) : 0.22
			points.push(cx + Math.cos(angle) * 440 * r, cy + Math.sin(angle) * 58 * r)
		}
		g.poly(points)
			.fill({ color: PALETTE.gold, alpha: 0.12 })
			.stroke({ width: 2, color: PALETTE.gold, alpha: 0.3 })

		return g
	}

	private createLamps(): void {
		for (const [index, x] of [295, DESIGN_WIDTH - 295].entries()) {
			const lamp = new Graphics()
				.moveTo(x, 300)
				.lineTo(x, 470)
				.stroke({ width: 3, color: PALETTE.goldDark })
				.poly([x - 26, 470, x + 26, 470, x + 18, 540, x - 18, 540])
				.fill({ color: PALETTE.amber, alpha: 0.35 })
				.stroke({ width: 3, color: PALETTE.gold })
				.rect(x - 30, 462, 60, 10)
				.fill(PALETTE.gold)
				.poly([x - 18, 540, x + 18, 540, x, 566])
				.fill(PALETTE.goldDark)
			this.addChild(lamp)

			const flame = createGlow(PALETTE.amber, 150, 0.5)
			flame.position.set(x, 505)
			this.addChild(flame)
			this.flames.push({ sprite: flame, phase: index * 2.1 })

			const core = createGlow(PALETTE.ivory, 24, 0.9)
			core.position.set(x, 505)
			this.addChild(core)
		}
	}
}
