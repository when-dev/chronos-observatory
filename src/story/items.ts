import { Container, Graphics } from 'pixi.js'
import { createGear } from '../art/ornaments'
import { PALETTE } from '../config'
import { createGlow } from '../fx/textures'

export interface ItemInfo {
	id: string
	name: string
	description: string
}

export const ITEMS: Record<string, ItemInfo> = {
	'kronos-gear': {
		id: 'kronos-gear',
		name: 'Drive Wheel of the Sphaira',
		description:
			'A heavy bronze wheel with twelve teeth. Tiny Greek letters run around its rim: the months of the old calendar.',
	},
	taper: {
		id: 'taper',
		name: 'Beeswax Taper',
		description: 'A long candle of yellow beeswax. Its wick is dry and has never been lit.',
	},
	'lit-taper': {
		id: 'lit-taper',
		name: 'Burning Taper',
		description: 'The taper burns with a small, steady flame. It will not last forever.',
	},
	speculum: {
		id: 'speculum',
		name: 'Bronze Mirror',
		description:
			'An oval mirror of polished bronze, still bright under the silt. Its back is engraved with a ship with painted eyes.',
	},
}

function drawTaper(icon: Container, lit: boolean): void {
	const candle = new Graphics()
		.roundRect(-5, -26, 10, 50, 3)
		.fill(0xe8c66a)
		.stroke({ width: 1.5, color: 0x9a7a30 })
		.moveTo(0, -26)
		.lineTo(0, -32)
		.stroke({ width: 2, color: 0x2a1a0a })
	candle.rotation = 0.5
	icon.addChild(candle)
	if (lit) {
		const flame = new Graphics()
			.moveTo(0, 0)
			.bezierCurveTo(-6, -4, -3, -12, 0, -18)
			.bezierCurveTo(3, -12, 6, -4, 0, 0)
			.fill(PALETTE.amber)
		flame.position.set(16, -26)
		const glow = createGlow(PALETTE.amber, 26, 0.8)
		glow.position.set(16, -32)
		icon.addChild(glow, flame)
	}
}

/** Icon for the inventory bar, drawn centred on (0, 0) and about 64 px across. */
export function createItemIcon(id: string): Container {
	const icon = new Container({ eventMode: 'none' })

	if (id === 'kronos-gear') {
		const gear = createGear(30, 12, PALETTE.bronze)
		const shine = new Graphics()
			.arc(0, 0, 22, -2.6, -1.2)
			.stroke({ width: 3, color: PALETTE.bronzeLight, alpha: 0.8 })
		icon.addChild(gear, shine)
	} else if (id === 'taper' || id === 'lit-taper') {
		drawTaper(icon, id === 'lit-taper')
	} else if (id === 'speculum') {
		const mirror = new Graphics()
			.ellipse(0, -4, 22, 26)
			.fill(PALETTE.bronzeDark)
			.ellipse(0, -4, 18, 22)
			.fill(0xc9d8dc)
			.arc(0, -4, 13, -2.4, -1.3)
			.stroke({ width: 3, color: PALETTE.ivory, alpha: 0.8 })
			.rect(-4, 20, 8, 14)
			.fill(PALETTE.bronze)
		icon.addChild(mirror)
	} else {
		icon.addChild(new Graphics().circle(0, 0, 20).fill(PALETTE.stoneLight))
	}

	return icon
}
