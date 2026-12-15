import { mod } from './math'

/** Each ring snaps to one of 12 positions (30° apart). */
export const RING_STEPS = 12

export interface RingLink {
	from: number
	to: number
	/** +1 turns the linked ring the same way, -1 the opposite way (meshed gears). */
	ratio: 1 | -1
}

export interface RingPuzzleDefinition {
	initial: readonly number[]
	links: readonly RingLink[]
}

/**
 * Concentric rings, inner to outer. The beam escapes only when every ring's
 * aperture sits at position 0. Rings are geared together, so turning one ring
 * also turns the rings it drives — that coupling is the actual puzzle.
 */
export const ASTROLABE_PUZZLE: RingPuzzleDefinition = {
	initial: [4, 9, 2],
	links: [
		{ from: 0, to: 1, ratio: -1 },
		{ from: 1, to: 2, ratio: 1 },
	],
}

export class RingPuzzle {
	readonly positions: number[]

	constructor(
		private readonly definition: RingPuzzleDefinition,
		positions: readonly number[] = definition.initial,
	) {
		this.positions = [...positions]
	}

	get ringCount(): number {
		return this.positions.length
	}

	/**
	 * How many steps every ring turns when `ring` is turned by `steps`.
	 * The drive propagates through the gear train; each ring moves at most once.
	 */
	getDeltas(ring: number, steps: number): number[] {
		const deltas: number[] = new Array<number>(this.ringCount).fill(0)
		const visited = new Set<number>([ring])
		const queue = [ring]
		deltas[ring] = steps

		while (queue.length > 0) {
			const current = queue.shift() as number
			for (const link of this.definition.links) {
				if (link.from !== current || visited.has(link.to)) continue
				visited.add(link.to)
				deltas[link.to] = deltas[current] * link.ratio
				queue.push(link.to)
			}
		}

		return deltas
	}

	rotate(ring: number, steps: number): number[] {
		const deltas = this.getDeltas(ring, steps)
		deltas.forEach((delta, index) => {
			this.positions[index] = mod(this.positions[index] + delta, RING_STEPS)
		})
		return deltas
	}

	isAligned(ring: number): boolean {
		return this.positions[ring] === 0
	}

	/** Index of the innermost ring that blocks the beam, or -1 when the path is clear. */
	get firstBlockedRing(): number {
		return this.positions.findIndex(position => position !== 0)
	}

	get solved(): boolean {
		return this.firstBlockedRing === -1
	}
}
