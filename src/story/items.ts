import { Container, Graphics } from 'pixi.js'
import { createGear } from '../art/ornaments'
import { PALETTE } from '../config'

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
	} else {
		icon.addChild(new Graphics().circle(0, 0, 20).fill(PALETTE.stoneLight))
	}

	return icon
}
