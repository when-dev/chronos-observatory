import { Circle, Container, Graphics, type Sprite } from 'pixi.js'
import { PALETTE } from '../config'
import type { GameContext } from '../core/GameContext'
import { createGlow } from '../fx/textures'
import { ITEMS, createItemIcon } from '../story/items'

const SLOT_COUNT = 4
const SLOT_RADIUS = 40
const SLOT_SPACING = 96

interface Slot {
	view: Container
	icon: Container | null
	glow: Sprite
	itemId: string | null
}

/**
 * Bronze roundels in the lower-left corner holding the items the player has
 * found. Clicking an item selects it; the room then decides whether the next
 * click on a mechanism uses it.
 */
export class InventoryBar extends Container {
	private readonly slots: Slot[] = []
	private selectedId: string | null = null

	constructor(
		private readonly context: GameContext,
		private readonly onSelect: (itemId: string | null) => void,
	) {
		super()

		for (let i = 0; i < SLOT_COUNT; i++) {
			const view = new Container()
			view.position.set(i * SLOT_SPACING, 0)

			const glow = createGlow(PALETTE.amber, 70, 0)
			const frame = new Graphics()
				.circle(0, 0, SLOT_RADIUS + 6)
				.fill({ color: PALETTE.night, alpha: 0.75 })
				.circle(0, 0, SLOT_RADIUS + 6)
				.stroke({ width: 3, color: PALETTE.bronze })
				.circle(0, 0, SLOT_RADIUS - 2)
				.stroke({ width: 1.5, color: PALETTE.bronzeDark })
			view.addChild(glow, frame)

			view.eventMode = 'static'
			view.cursor = 'pointer'
			view.hitArea = new Circle(0, 0, SLOT_RADIUS + 6)
			view.on('pointertap', () => this.toggle(i))

			this.addChild(view)
			this.slots.push({ view, icon: null, glow, itemId: null })
		}
		this.refresh()
	}

	get selected(): string | null {
		return this.selectedId
	}

	/** Where the next picked-up item will land, in this bar's parent coordinates. */
	nextSlotPosition(): { x: number; y: number } {
		const index = Math.min(this.context.state.inventory.length, SLOT_COUNT - 1)
		return { x: this.x + index * SLOT_SPACING, y: this.y }
	}

	deselect(): void {
		this.selectedId = null
		this.refresh()
		this.onSelect(null)
	}

	refresh(): void {
		const items = this.context.state.inventory
		if (this.selectedId && !items.includes(this.selectedId)) this.selectedId = null

		this.slots.forEach((slot, i) => {
			const id = items[i] ?? null
			if (slot.itemId !== id) {
				slot.icon?.destroy({ children: true, context: true })
				slot.icon = id ? createItemIcon(id) : null
				if (slot.icon) slot.view.addChild(slot.icon)
				slot.itemId = id
			}
			const selected = id !== null && id === this.selectedId
			slot.glow.alpha = selected ? 0.55 : 0
			slot.view.scale.set(selected ? 1.1 : 1)
		})
	}

	private toggle(index: number): void {
		const id = this.slots[index].itemId
		if (!id) return
		this.selectedId = this.selectedId === id ? null : id
		this.context.audio.play('click')
		this.refresh()
		this.onSelect(this.selectedId)
	}
}

export function describeItem(id: string): string {
	const item = ITEMS[id]
	return item ? `${item.name}. ${item.description}` : ''
}
