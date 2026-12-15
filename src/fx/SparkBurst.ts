import { Container, Sprite } from 'pixi.js'
import { getGlowTexture } from './textures'

interface Spark {
	sprite: Sprite
	vx: number
	vy: number
	life: number
	maxLife: number
	size: number
}

export interface EmitOptions {
	count: number
	color: number
	speed?: number
	size?: number
	life?: number
	/** Direction in radians and spread around it; omit for a full circle. */
	angle?: number
	spread?: number
	gravity?: number
}

/**
 * Pooled spark particles. Dead sparks are hidden and reused instead of being
 * destroyed and re-created, so bursts never allocate after warm-up.
 */
export class SparkBurst extends Container {
	private readonly sparks: Spark[] = []
	private gravity = 0

	constructor() {
		super({ eventMode: 'none' })
	}

	burst(x: number, y: number, options: EmitOptions): void {
		const speed = options.speed ?? 220
		const life = options.life ?? 900
		const size = options.size ?? 14
		const spread = options.spread ?? Math.PI * 2
		const baseAngle = options.angle ?? 0
		this.gravity = options.gravity ?? 0

		for (let i = 0; i < options.count; i++) {
			const spark = this.acquire()
			const angle = baseAngle + (Math.random() - 0.5) * spread
			const velocity = speed * (0.35 + Math.random() * 0.65)

			spark.vx = Math.cos(angle) * velocity
			spark.vy = Math.sin(angle) * velocity
			spark.maxLife = life * (0.6 + Math.random() * 0.4)
			spark.life = spark.maxLife
			spark.size = size * (0.5 + Math.random() * 0.8)
			spark.sprite.tint = options.color
			spark.sprite.position.set(x, y)
			spark.sprite.visible = true
		}
	}

	update(deltaMS: number): void {
		const dt = deltaMS / 1000

		for (const spark of this.sparks) {
			if (spark.life <= 0) continue

			spark.life -= deltaMS
			if (spark.life <= 0) {
				spark.sprite.visible = false
				continue
			}

			const t = spark.life / spark.maxLife
			spark.vx *= 0.97
			spark.vy = spark.vy * 0.97 + this.gravity * dt
			spark.sprite.x += spark.vx * dt
			spark.sprite.y += spark.vy * dt
			spark.sprite.alpha = t
			spark.sprite.width = spark.size * (0.4 + t * 0.6)
			spark.sprite.height = spark.sprite.width
		}
	}

	private acquire(): Spark {
		const idle = this.sparks.find(spark => spark.life <= 0)
		if (idle) return idle

		const sprite = new Sprite(getGlowTexture())
		sprite.anchor.set(0.5)
		sprite.blendMode = 'add'
		this.addChild(sprite)

		const spark: Spark = { sprite, vx: 0, vy: 0, life: 0, maxLife: 1, size: 1 }
		this.sparks.push(spark)
		return spark
	}
}
