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

/** Classical pilaster: base, fluted shaft and a gilded capital. */
export function drawPilaster(
	g: Graphics,
	x: number,
	top: number,
	bottom: number,
	width: number,
): void {
	const half = width / 2
	const shaft = horizontalGradient([
		PALETTE.stone,
		PALETTE.stoneLight,
		PALETTE.stone,
		PALETTE.stoneDark,
	])

	g.rect(x - half, top + 40, width, bottom - top - 80).fill(shaft)

	for (let i = -1; i <= 1; i++) {
		const fx = x + i * (width / 4)
		g.moveTo(fx, top + 60)
			.lineTo(fx, bottom - 60)
			.stroke({ width: 3, color: PALETTE.stoneDark, alpha: 0.8 })
		g.moveTo(fx + 2, top + 60)
			.lineTo(fx + 2, bottom - 60)
			.stroke({ width: 1, color: PALETTE.stoneEdge, alpha: 0.6 })
	}

	// Capital
	g.rect(x - half - 14, top, width + 28, 22).fill(PALETTE.stoneLight)
	g.rect(x - half - 8, top + 22, width + 16, 18).fill(PALETTE.stone)
	g.moveTo(x - half - 14, top + 22)
		.lineTo(x + half + 14, top + 22)
		.stroke({ width: 2, color: PALETTE.gold, alpha: 0.85 })
	g.circle(x - half - 2, top + 31, 6).fill(PALETTE.goldDark)
	g.circle(x + half + 2, top + 31, 6).fill(PALETTE.goldDark)

	// Base
	g.rect(x - half - 8, bottom - 40, width + 16, 16).fill(PALETTE.stone)
	g.rect(x - half - 14, bottom - 24, width + 28, 24).fill(PALETTE.stoneLight)
	g.moveTo(x - half - 14, bottom - 24)
		.lineTo(x + half + 14, bottom - 24)
		.stroke({ width: 2, color: PALETTE.gold, alpha: 0.6 })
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

/** Toothed brass gear, drawn centred on (0, 0). */
export function createGear(radius: number, teeth: number, color: number = PALETTE.brass): Graphics {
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
		.stroke({ width: 2, color: PALETTE.goldDark })
		.circle(0, 0, radius * 0.62)
		.stroke({ width: 2, color: PALETTE.goldDark, alpha: 0.8 })
		.circle(0, 0, radius * 0.2)
		.fill(PALETTE.goldDark)

	for (let i = 0; i < 4; i++) {
		const angle = (i / 4) * Math.PI * 2
		gear
			.moveTo(Math.cos(angle) * radius * 0.2, Math.sin(angle) * radius * 0.2)
			.lineTo(Math.cos(angle) * radius * 0.62, Math.sin(angle) * radius * 0.62)
			.stroke({ width: radius * 0.08, color: PALETTE.goldDark })
	}
	gear.eventMode = 'none'
	return gear
}

/** Lens set in a brass bezel. Returns the container so callers can position it. */
export function createLensFrame(radius: number): Container {
	const frame = new Container({ eventMode: 'none' })
	const g = new Graphics()
		.circle(0, 0, radius + 14)
		.fill(PALETTE.goldDark)
		.circle(0, 0, radius + 10)
		.stroke({ width: 4, color: PALETTE.gold })
		.circle(0, 0, radius)
		.fill({ color: PALETTE.deep, alpha: 0.95 })
		.circle(0, 0, radius)
		.stroke({ width: 2, color: PALETTE.goldLight, alpha: 0.7 })

	for (let i = 0; i < 8; i++) {
		const angle = (i / 8) * Math.PI * 2
		g.circle(Math.cos(angle) * (radius + 8), Math.sin(angle) * (radius + 8), 3).fill(
			PALETTE.goldLight,
		)
	}
	frame.addChild(g)
	return frame
}
