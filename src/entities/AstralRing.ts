import {
	Container,
	Graphics,
	type FederatedPointerEvent,
	type IHitArea,
	type Sprite,
} from 'pixi.js'
import { PALETTE } from '../config'
import { createGlow } from '../fx/textures'

export interface AstralRingOptions {
	radius: number
	thickness: number
	/** Angular size of the aperture the beam must pass through. */
	gapAngle: number
	accent: number
	interactive?: boolean
	onDragStart?: (event: FederatedPointerEvent) => void
	onDragMove?: (event: FederatedPointerEvent) => void
	onDragEnd?: () => void
}

/** Hit area shaped like the ring band itself, so concentric rings never steal each other's clicks. */
class AnnulusHitArea implements IHitArea {
	constructor(
		private readonly inner: number,
		private readonly outer: number,
	) {}

	contains(x: number, y: number): boolean {
		const distanceSq = x * x + y * y
		return distanceSq >= this.inner * this.inner && distanceSq <= this.outer * this.outer
	}
}

const TOP = -Math.PI / 2

/**
 * A brass astronomical ring with an aperture at its local top (angle -90°).
 * It is a visual + input component only: it reports drags, and the scene
 * decides what a drag means for the puzzle.
 */
export class AstralRing extends Container {
	private readonly band = new Graphics()
	private readonly highlight = new Graphics()
	private readonly jewels: Sprite[] = []
	private dragging = false

	constructor(private readonly options: AstralRingOptions) {
		super()

		const { radius, thickness, gapAngle } = options
		const start = TOP + gapAngle / 2
		const end = TOP - gapAngle / 2 + Math.PI * 2

		this.drawBand(start, end)

		this.highlight
			.arc(0, 0, radius, start, end)
			.stroke({ width: thickness + 8, color: options.accent, alpha: 0.18 })
		this.highlight.blendMode = 'add'
		this.highlight.alpha = 0
		this.addChild(this.band, this.highlight)

		// Glowing jewels on both lips of the aperture
		for (const angle of [start, end]) {
			const x = Math.cos(angle) * radius
			const y = Math.sin(angle) * radius
			const socket = new Graphics()
				.circle(x, y, thickness * 0.32)
				.fill(PALETTE.goldDark)
				.circle(x, y, thickness * 0.32)
				.stroke({ width: 2, color: PALETTE.goldLight })
				.circle(x, y, thickness * 0.18)
				.fill(options.accent)
			const jewel = createGlow(options.accent, thickness * 0.75, 0.55)
			jewel.position.set(x, y)
			this.addChild(socket, jewel)
			this.jewels.push(jewel)
		}

		if (options.interactive) {
			this.eventMode = 'static'
			this.cursor = 'grab'
			this.hitArea = new AnnulusHitArea(radius - thickness / 2 - 6, radius + thickness / 2 + 10)
			this.on('pointerover', () => this.setHover(true))
			this.on('pointerout', () => this.setHover(this.dragging))
			this.on('pointerdown', this.handleDown, this)
			this.on('globalpointermove', this.handleMove, this)
			this.on('pointerup', this.handleUp, this)
			this.on('pointerupoutside', this.handleUp, this)
		}
	}

	/** Brightens the aperture jewels when the ring is aligned. */
	setAligned(aligned: boolean, color: number): void {
		for (const jewel of this.jewels) {
			jewel.tint = aligned ? color : this.options.accent
			jewel.alpha = aligned ? 1 : 0.55
		}
	}

	private setHover(active: boolean): void {
		this.highlight.alpha = active ? 1 : 0
	}

	private handleDown(event: FederatedPointerEvent): void {
		this.dragging = true
		this.cursor = 'grabbing'
		this.setHover(true)
		this.options.onDragStart?.(event)
	}

	private handleMove(event: FederatedPointerEvent): void {
		if (this.dragging) this.options.onDragMove?.(event)
	}

	private handleUp(): void {
		if (!this.dragging) return
		this.dragging = false
		this.cursor = 'grab'
		this.setHover(false)
		this.options.onDragEnd?.()
	}

	private drawBand(start: number, end: number): void {
		const { radius, thickness } = this.options
		const g = this.band
		const outer = radius + thickness / 2
		const inner = radius - thickness / 2
		const arc = (r: number): Graphics =>
			g.moveTo(Math.cos(start) * r, Math.sin(start) * r).arc(0, 0, r, start, end)

		// Shadowed body, brass face and polished edges
		arc(radius).stroke({ width: thickness, color: PALETTE.goldDark })
		arc(radius).stroke({ width: thickness - 10, color: PALETTE.brass })
		arc(radius - thickness * 0.12).stroke({
			width: thickness * 0.3,
			color: PALETTE.gold,
			alpha: 0.55,
		})
		arc(outer - 2).stroke({ width: 3, color: PALETTE.goldLight, alpha: 0.9 })
		arc(inner + 2).stroke({ width: 2, color: PALETTE.goldLight, alpha: 0.6 })

		// Engraved scale: fine ticks every 5°, major ticks and studs every 30°
		const ticks = 72
		for (let i = 0; i < ticks; i++) {
			const angle = (i / ticks) * Math.PI * 2
			if (!this.isOnBand(angle, start, end, 0.03)) continue
			const major = i % 6 === 0
			const length = major ? thickness * 0.5 : thickness * 0.22
			const cos = Math.cos(angle)
			const sin = Math.sin(angle)
			g.moveTo(cos * (outer - 5), sin * (outer - 5)).lineTo(
				cos * (outer - 5 - length),
				sin * (outer - 5 - length),
			)
			g.stroke({ width: major ? 2.5 : 1.2, color: PALETTE.goldDark, alpha: 0.9 })
			if (major) g.circle(cos * (inner + 9), sin * (inner + 9), 3.5).fill(PALETTE.goldLight)
		}

		// Gear teeth around the outside: the rings visibly drive each other
		const teeth = Math.round(radius / 7)
		for (let i = 0; i < teeth; i++) {
			const angle = (i / teeth) * Math.PI * 2
			if (!this.isOnBand(angle, start, end, 0.06)) continue
			const half = (Math.PI / teeth) * 0.45
			const r0 = outer
			const r1 = outer + 7
			g.poly([
				Math.cos(angle - half) * r0,
				Math.sin(angle - half) * r0,
				Math.cos(angle - half * 0.6) * r1,
				Math.sin(angle - half * 0.6) * r1,
				Math.cos(angle + half * 0.6) * r1,
				Math.sin(angle + half * 0.6) * r1,
				Math.cos(angle + half) * r0,
				Math.sin(angle + half) * r0,
			]).fill(PALETTE.goldDark)
		}
	}

	private isOnBand(angle: number, start: number, end: number, margin: number): boolean {
		let a = angle
		while (a < start) a += Math.PI * 2
		while (a > start + Math.PI * 2) a -= Math.PI * 2
		return a >= start + margin && a <= end - margin
	}
}
