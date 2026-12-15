import { Container, FillGradient, Graphics } from 'pixi.js'
import { PALETTE } from '../config'

export function verticalGradient(top: number, bottom: number): FillGradient {
	return new FillGradient({
		type: 'linear',
		start: { x: 0, y: 0 },
		end: { x: 0, y: 1 },
		colorStops: [
			{ offset: 0, color: top },
			{ offset: 1, color: bottom },
		],
		textureSpace: 'local',
	})
}

export function horizontalGradient(stops: number[]): FillGradient {
	return new FillGradient({
		type: 'linear',
		start: { x: 0, y: 0 },
		end: { x: 1, y: 0 },
		colorStops: stops.map((color, i) => ({ offset: i / (stops.length - 1), color })),
		textureSpace: 'local',
	})
}

/** Arch outline helper: straight jambs from `bottom` up to the springline, then a semicircle. */
export function archPath(
	g: Graphics,
	cx: number,
	springY: number,
	radius: number,
	bottom: number,
): Graphics {
	return g
		.moveTo(cx - radius, bottom)
		.lineTo(cx - radius, springY)
		.arc(cx, springY, radius, Math.PI, Math.PI * 2)
		.lineTo(cx + radius, bottom)
		.closePath()
}

/**
 * Greek key (meander) running along a horizontal band. `size` is the band
 * height; each hook is a square spiral one band-height wide.
 */
export function drawMeander(
	g: Graphics,
	x: number,
	y: number,
	width: number,
	size: number,
	color: number,
	alpha = 1,
): void {
	const u = size / 4
	const period = u * 4
	const bottom = y + size
	g.moveTo(x, bottom)
	for (let px = x; px + period <= x + width + 0.1; px += period) {
		g.lineTo(px, y)
			.lineTo(px + 3 * u, y)
			.lineTo(px + 3 * u, y + 2 * u)
			.lineTo(px + u, y + 2 * u)
			.lineTo(px + u, bottom)
			.lineTo(px + period, bottom)
	}
	g.stroke({ width: u * 0.55, color, alpha, join: 'miter', cap: 'square' })
}

/** Ionic egg-and-dart moulding: a row of ovals with small darts between them. */
export function drawEggAndDart(
	g: Graphics,
	x: number,
	y: number,
	width: number,
	size: number,
): void {
	const step = size * 1.3
	for (let px = x + step / 2; px < x + width; px += step) {
		g.ellipse(px, y + size / 2, size * 0.42, size * 0.5)
			.fill(PALETTE.marble)
			.stroke({ width: 1.5, color: PALETTE.marbleDark, alpha: 0.8 })
		g.poly([px + step / 2 - 2, y, px + step / 2 + 2, y, px + step / 2, y + size]).fill(
			PALETTE.marbleDark,
		)
	}
}

/** Fluted Ionic column with Attic base and scrolled capital. `width` is the lower shaft diameter. */
export function drawIonicColumn(
	g: Graphics,
	x: number,
	top: number,
	bottom: number,
	width: number,
): void {
	const hwBottom = width / 2
	const hwTop = hwBottom * 0.86
	const capital = 46
	const shaftTop = top + capital
	const shaftBottom = bottom - 50

	// Attic base: plinth, torus, scotia, torus
	g.rect(x - width * 0.78, bottom - 14, width * 1.56, 14).fill(PALETTE.marbleShade)
	g.roundRect(x - width * 0.7, bottom - 30, width * 1.4, 16, 8).fill(PALETTE.marble)
	g.rect(x - width * 0.6, bottom - 38, width * 1.2, 8).fill(PALETTE.marbleDark)
	g.roundRect(x - width * 0.64, bottom - 50, width * 1.28, 12, 6).fill(PALETTE.marble)

	// Shaft with entasis-like taper and cylindrical shading
	g.poly([
		x - hwBottom,
		shaftBottom,
		x - hwTop,
		shaftTop,
		x + hwTop,
		shaftTop,
		x + hwBottom,
		shaftBottom,
	]).fill(
		horizontalGradient([
			PALETTE.marbleDark,
			PALETTE.marbleShade,
			PALETTE.marble,
			PALETTE.ivory,
			PALETTE.marbleShade,
			PALETTE.marbleDark,
		]),
	)

	for (let i = 1; i < 10; i++) {
		const theta = -Math.PI / 2 + (i / 10) * Math.PI
		const s = Math.sin(theta)
		g.moveTo(x + s * hwBottom, shaftBottom - 4).lineTo(x + s * hwTop, shaftTop + 8)
	}
	g.stroke({ width: 2, color: PALETTE.marbleDark, alpha: 0.45 })

	// Astragal, echinus with egg-and-dart, volutes and abacus
	g.roundRect(x - hwTop - 4, shaftTop - 7, (hwTop + 4) * 2, 8, 3).fill(PALETTE.marbleShade)
	g.rect(x - hwTop - 10, top + 22, (hwTop + 10) * 2, 18).fill(PALETTE.marble)
	drawEggAndDart(g, x - hwTop - 8, top + 24, (hwTop + 8) * 2, 13)
	g.rect(x - width * 0.98, top + 9, width * 1.96, 14).fill(PALETTE.marble)
	g.moveTo(x - width * 0.98, top + 23)
		.lineTo(x + width * 0.98, top + 23)
		.stroke({ width: 2, color: PALETTE.marbleDark, alpha: 0.7 })

	for (const side of [-1, 1]) {
		const cx = x + side * width * 0.84
		const cy = top + 27
		g.circle(cx, cy, 17).fill(PALETTE.marble)
		const spiral: number[] = []
		for (let t = 0; t <= Math.PI * 5; t += 0.2) {
			const r = 16 * (1 - t / (Math.PI * 5.4))
			spiral.push(cx + Math.cos(t * side + Math.PI / 2) * r, cy + Math.sin(t + Math.PI / 2) * r)
		}
		g.poly(spiral, false).stroke({ width: 2.2, color: PALETTE.marbleDark })
		g.circle(cx, cy, 2.5).fill(PALETTE.marbleDark)
	}

	g.rect(x - width * 0.96, top, width * 1.92, 10)
		.fill(PALETTE.marble)
		.stroke({ width: 1.5, color: PALETTE.marbleShade })
}

/** Renaissance wall niche crowned by a carved scallop shell. */
export function drawShellNiche(
	g: Graphics,
	cx: number,
	springY: number,
	radius: number,
	bottom: number,
): void {
	archPath(g, cx, springY, radius + 12, bottom + 6).fill(PALETTE.marbleShade)
	archPath(g, cx, springY, radius, bottom).fill(verticalGradient(PALETTE.stoneDark, PALETTE.deep))

	// Shell: radiating ribs from the hinge at the springline
	g.moveTo(cx - (radius - 4), springY)
		.arc(cx, springY, radius - 4, Math.PI, Math.PI * 2)
		.closePath()
		.fill({
			color: PALETTE.marbleShade,
			alpha: 0.9,
		})
	const ribs = 11
	for (let i = 1; i < ribs; i++) {
		const angle = Math.PI + (i / ribs) * Math.PI
		g.moveTo(cx, springY).lineTo(
			cx + Math.cos(angle) * (radius - 6),
			springY + Math.sin(angle) * (radius - 6),
		)
	}
	g.stroke({ width: 2, color: PALETTE.marbleDark, alpha: 0.8 })
	for (let i = 0; i < ribs; i++) {
		const a0 = Math.PI + (i / ribs) * Math.PI
		const a1 = Math.PI + ((i + 1) / ribs) * Math.PI
		const mid = (a0 + a1) / 2
		g.circle(cx + Math.cos(mid) * (radius - 6), springY + Math.sin(mid) * (radius - 6), 5).fill(
			PALETTE.marble,
		)
	}
	g.circle(cx, springY, 8).fill(PALETTE.marbleDark)

	// Ledge
	g.rect(cx - radius - 22, bottom, (radius + 22) * 2, 14).fill(PALETTE.marble)
	g.rect(cx - radius - 16, bottom + 14, (radius + 16) * 2, 6).fill(PALETTE.marbleDark)
}

/** Toothed gear, drawn centred on (0, 0). */
export function createGear(
	radius: number,
	teeth: number,
	color: number = PALETTE.bronze,
): Graphics {
	const points: number[] = []
	const toothDepth = radius * 0.16
	for (let i = 0; i < teeth; i++) {
		const a0 = (i / teeth) * Math.PI * 2
		const step = (Math.PI * 2) / teeth
		const corners = [
			[a0, radius - toothDepth],
			[a0 + step * 0.2, radius],
			[a0 + step * 0.5, radius],
			[a0 + step * 0.7, radius - toothDepth],
		]
		for (const [angle, r] of corners) points.push(Math.cos(angle) * r, Math.sin(angle) * r)
	}

	const gear = new Graphics()
		.poly(points)
		.fill(color)
		.stroke({ width: 2, color: PALETTE.bronzeDark })
		.circle(0, 0, radius * 0.62)
		.stroke({ width: 2, color: PALETTE.bronzeDark, alpha: 0.8 })
		.circle(0, 0, radius * 0.2)
		.fill(PALETTE.bronzeDark)

	for (let i = 0; i < 4; i++) {
		const angle = (i / 4) * Math.PI * 2
		gear
			.moveTo(Math.cos(angle) * radius * 0.2, Math.sin(angle) * radius * 0.2)
			.lineTo(Math.cos(angle) * radius * 0.62, Math.sin(angle) * radius * 0.62)
			.stroke({ width: radius * 0.08, color: PALETTE.bronzeDark })
	}
	gear.eventMode = 'none'
	return gear
}

/** A ring with gear teeth on its outer edge, used as the housing of large mechanisms. */
export function createToothedRing(inner: number, outer: number, teeth: number): Graphics {
	const points: number[] = []
	const depth = 9
	const step = (Math.PI * 2) / teeth
	for (let i = 0; i < teeth; i++) {
		const a0 = i * step
		for (const [angle, r] of [
			[a0, outer],
			[a0 + step * 0.18, outer + depth],
			[a0 + step * 0.5, outer + depth],
			[a0 + step * 0.68, outer],
		]) {
			points.push(Math.cos(angle) * r, Math.sin(angle) * r)
		}
	}
	const ring = new Graphics()
		.poly(points)
		.fill(PALETTE.bronze)
		.circle(0, 0, inner)
		.cut()
		.circle(0, 0, outer - 3)
		.stroke({ width: 2, color: PALETTE.bronzeLight, alpha: 0.7 })
		.circle(0, 0, inner + 2)
		.stroke({ width: 3, color: PALETTE.bronzeDark })
	for (let i = 0; i < 24; i++) {
		const angle = (i / 24) * Math.PI * 2
		const r = (inner + outer) / 2
		ring.circle(Math.cos(angle) * r, Math.sin(angle) * r, 3).fill(PALETTE.bronzeDark)
	}
	ring.eventMode = 'none'
	return ring
}

/** Lens set in a bronze bezel. Returns the container so callers can position it. */
export function createLensFrame(radius: number): Container {
	const frame = new Container({ eventMode: 'none' })
	const g = new Graphics()
		.circle(0, 0, radius + 14)
		.fill(PALETTE.bronzeDark)
		.circle(0, 0, radius + 10)
		.stroke({ width: 4, color: PALETTE.bronze })
		.circle(0, 0, radius)
		.fill({ color: PALETTE.night, alpha: 0.95 })
		.circle(0, 0, radius)
		.stroke({ width: 2, color: PALETTE.bronzeLight, alpha: 0.7 })
		.arc(0, 0, radius * 0.7, -2.5, -1.4)
		.stroke({ width: 3, color: PALETTE.ivory, alpha: 0.35 })

	for (let i = 0; i < 8; i++) {
		const angle = (i / 8) * Math.PI * 2
		g.circle(Math.cos(angle) * (radius + 8), Math.sin(angle) * (radius + 8), 3).fill(
			PALETTE.bronzeLight,
		)
	}
	frame.addChild(g)
	return frame
}

/** Row of small rectangular blocks under a cornice. */
export function drawDentils(g: Graphics, x: number, y: number, width: number, size: number): void {
	for (let px = x + 4; px < x + width; px += size * 1.7) {
		g.rect(px, y, size, size).fill(PALETTE.marble)
		g.rect(px, y + size - 3, size, 3).fill({ color: PALETTE.marbleDark, alpha: 0.6 })
	}
}
