import { Container, Graphics } from 'pixi.js'
import { PALETTE } from '../config'
import { drawMeander, horizontalGradient } from './ornaments'

const HEIGHT = 214

/** Radius of the amphora silhouette at a height above its foot (0 … HEIGHT). */
function profile(h: number): number {
	if (h < 12) return 26 - (h / 12) * 9
	if (h < 166) {
		const t = (h - 12) / 154
		return 17 + 41 * Math.sin(Math.PI * Math.pow(t, 0.85))
	}
	if (h < 200) return 19
	return 27
}

function bandPolygon(from: number, to: number, scale = 1): number[] {
	const right: number[] = []
	const left: number[] = []
	for (let h = from; h <= to; h += 3) {
		const r = profile(h) * scale
		right.push(r, -h)
		left.unshift(-r, -h)
	}
	return [...right, ...left]
}

/**
 * Black-figure wine amphora drawn from a lathe-like profile. The origin is the
 * centre of its foot so it stands on whatever surface it is placed on.
 */
export class Amphora extends Container {
	static readonly HEIGHT = HEIGHT
	private readonly cracks = new Graphics()

	constructor() {
		super()
		const body = new Graphics()

		// Handles first so the body overlaps their roots
		for (const side of [-1, 1]) {
			body
				.moveTo(side * 44, -146)
				.bezierCurveTo(side * 74, -160, side * 66, -196, side * 20, -186)
				.stroke({ width: 9, color: PALETTE.terracottaDark })
			body
				.moveTo(side * 44, -146)
				.bezierCurveTo(side * 74, -160, side * 66, -196, side * 20, -186)
				.stroke({ width: 5, color: PALETTE.terracotta })
		}

		body
			.poly(bandPolygon(0, HEIGHT))
			.fill(
				horizontalGradient([
					PALETTE.terracottaDark,
					PALETTE.terracotta,
					0xd8794a,
					PALETTE.terracotta,
					PALETTE.terracottaDark,
				]),
			)

		// Black glaze: lip, neck band, shoulder band and the ray pattern above the foot
		const black = 0x1a1210
		body.poly(bandPolygon(198, HEIGHT)).fill(black)
		body.poly(bandPolygon(140, 160)).fill(black)
		drawMeander(body, -36, -156, 72, 12, PALETTE.terracotta, 0.9)
		body.poly(bandPolygon(0, 14)).fill(black)
		for (let i = -4; i <= 4; i++) {
			const x = i * 9
			body.poly([x - 4, -14, x + 4, -14, x, -42]).fill(black)
		}

		// Black-figure frieze: a crescent moon and the stars of a constellation
		body.circle(-14, -98, 15).fill(black)
		body.circle(-8, -102, 13).fill(PALETTE.terracotta)
		for (const [x, y, r] of [
			[14, -116, 3.5],
			[26, -104, 3],
			[20, -86, 4],
			[34, -80, 2.5],
			[8, -74, 3],
		]) {
			body.star(x, y, 4, r * 1.6, r * 0.5).fill(black)
		}
		body.moveTo(-50, -64).lineTo(50, -64).stroke({ width: 2, color: black, alpha: 0.8 })
		body.moveTo(-54, -128).lineTo(54, -128).stroke({ width: 2, color: black, alpha: 0.8 })

		// Glossy highlight
		body.poly(bandPolygon(30, 150, 0.18).map((v, i) => (i % 2 === 0 ? v - 24 : v))).fill({
			color: PALETTE.ivory,
			alpha: 0.14,
		})

		// Wax seal on the mouth
		body.ellipse(0, -HEIGHT, 22, 5).fill(PALETTE.pompeian)

		this.cracks.visible = false
		this.cracks
			.moveTo(-10, -170)
			.lineTo(4, -140)
			.lineTo(-6, -118)
			.lineTo(10, -90)
			.lineTo(2, -60)
			.moveTo(4, -140)
			.lineTo(26, -128)
			.moveTo(-6, -118)
			.lineTo(-30, -104)
			.moveTo(10, -90)
			.lineTo(34, -84)
			.stroke({ width: 2, color: 0x120c0a })

		this.addChild(body, this.cracks)
	}

	showCracks(): void {
		this.cracks.visible = true
	}
}
