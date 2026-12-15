import { Graphics } from 'pixi.js'

export const SYMBOLS = ['sun', 'moon', 'star', 'wave'] as const
export type SymbolName = (typeof SYMBOLS)[number]

/** Painted celestial symbol centred on (0, 0), roughly `size` across. */
export function drawSymbol(g: Graphics, name: SymbolName, size: number, color: number): Graphics {
	const r = size / 2

	switch (name) {
		case 'sun':
			g.circle(0, 0, r * 0.42).fill(color)
			for (let i = 0; i < 12; i++) {
				const angle = (i / 12) * Math.PI * 2
				g.moveTo(Math.cos(angle) * r * 0.55, Math.sin(angle) * r * 0.55).lineTo(
					Math.cos(angle) * r * (i % 2 === 0 ? 0.95 : 0.78),
					Math.sin(angle) * r * (i % 2 === 0 ? 0.95 : 0.78),
				)
			}
			g.stroke({ width: Math.max(2, size * 0.06), color, cap: 'round' })
			break
		case 'moon':
			g.circle(0, 0, r * 0.8).fill(color)
			g.circle(r * 0.38, -r * 0.18, r * 0.68).cut()
			break
		case 'star':
			g.star(0, 0, 5, r * 0.9, r * 0.38, -Math.PI / 2).fill(color)
			break
		case 'wave':
			for (const dy of [-r * 0.35, r * 0.15]) {
				g.moveTo(-r * 0.85, dy)
				for (let i = 1; i <= 4; i++) {
					g.quadraticCurveTo(
						-r * 0.85 + (i - 0.5) * r * 0.425,
						dy + (i % 2 === 0 ? 1 : -1) * r * 0.3,
						-r * 0.85 + i * r * 0.425,
						dy,
					)
				}
			}
			g.stroke({ width: Math.max(2, size * 0.08), color, cap: 'round' })
			break
	}
	return g
}
