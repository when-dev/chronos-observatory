import { Sprite, Texture } from 'pixi.js'

/*
 * Soft gradients are generated once on a 2D canvas and shared by every sprite.
 * One shared texture means all glows batch into a single draw call, and it is
 * far cheaper than running a blur filter every frame.
 *
 * These textures live for the whole game: never destroy display objects with
 * `texture: true`, or the shared texture would be destroyed with them.
 */

let glowTexture: Texture | null = null
let vignetteTexture: Texture | null = null

function createCanvasTexture(
	width: number,
	height: number,
	paint: (ctx: CanvasRenderingContext2D) => void,
): Texture {
	const canvas = document.createElement('canvas')
	canvas.width = width
	canvas.height = height
	const ctx = canvas.getContext('2d')
	if (!ctx) throw new Error('2D canvas context is not available')
	paint(ctx)
	return Texture.from(canvas)
}

export function getGlowTexture(): Texture {
	glowTexture ??= createCanvasTexture(128, 128, ctx => {
		const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
		gradient.addColorStop(0, 'rgba(255,255,255,1)')
		gradient.addColorStop(0.2, 'rgba(255,255,255,0.65)')
		gradient.addColorStop(0.5, 'rgba(255,255,255,0.18)')
		gradient.addColorStop(1, 'rgba(255,255,255,0)')
		ctx.fillStyle = gradient
		ctx.fillRect(0, 0, 128, 128)
	})
	return glowTexture
}

export function getVignetteTexture(): Texture {
	vignetteTexture ??= createCanvasTexture(256, 144, ctx => {
		const gradient = ctx.createRadialGradient(128, 72, 30, 128, 72, 150)
		gradient.addColorStop(0, 'rgba(0,0,0,0)')
		gradient.addColorStop(0.6, 'rgba(0,0,0,0.25)')
		gradient.addColorStop(1, 'rgba(0,0,0,0.85)')
		ctx.fillStyle = gradient
		ctx.fillRect(0, 0, 256, 144)
	})
	return vignetteTexture
}

/** Additive, tinted soft light. `radius` is the visible radius in design pixels. */
export function createGlow(color: number, radius: number, alpha = 1): Sprite {
	const glow = new Sprite(getGlowTexture())
	glow.anchor.set(0.5)
	glow.tint = color
	glow.blendMode = 'add'
	glow.width = radius * 2
	glow.height = radius * 2
	glow.alpha = alpha
	glow.eventMode = 'none'
	return glow
}
