import { mod } from './math'

/** Each planet moves along its orbit in eight 45° steps. */
export const ORBIT_STEPS = 8

export interface Lever {
	name: string
	/** How many steps each planet advances when the lever is pulled. */
	effect: readonly number[]
}

/**
 * Pulling a lever advances several planets at once. The effect matrix has an
 * odd determinant, so it is invertible modulo 8: every starting position has
 * a solution, and the player can always recover from any mistake.
 */
export const ORRERY_LEVERS: readonly Lever[] = [
	{ name: 'Sol', effect: [1, 1, 1] },
	{ name: 'Gemini', effect: [1, 1, 0] },
	{ name: 'Libra', effect: [0, 1, 1] },
]

export const ORRERY_INITIAL: readonly number[] = [2, 7, 4]

export class OrreryPuzzle {
	readonly positions: number[]
	private readonly history: number[] = []

	constructor(
		private readonly levers: readonly Lever[] = ORRERY_LEVERS,
		positions: readonly number[] = ORRERY_INITIAL,
	) {
		this.positions = [...positions]
	}

	get canUndo(): boolean {
		return this.history.length > 0
	}

	get solved(): boolean {
		return this.positions.every(position => position === 0)
	}

	/** Returns the per-planet step change. */
	pull(leverIndex: number): readonly number[] {
		const { effect } = this.levers[leverIndex]
		this.apply(effect, 1)
		this.history.push(leverIndex)
		return effect
	}

	/** Reverts the last pull and returns the per-planet step change, or null if there is nothing to undo. */
	undo(): number[] | null {
		const leverIndex = this.history.pop()
		if (leverIndex === undefined) return null
		const { effect } = this.levers[leverIndex]
		this.apply(effect, -1)
		return effect.map(step => -step)
	}

	private apply(effect: readonly number[], direction: 1 | -1): void {
		effect.forEach((step, planet) => {
			this.positions[planet] = mod(this.positions[planet] + step * direction, ORBIT_STEPS)
		})
	}
}
