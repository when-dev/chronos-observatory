import { createRandom } from './math'

export const SLIDE_SIZE = 3
const CELLS = SLIDE_SIZE * SLIDE_SIZE
/** The value that marks the empty cell. */
export const EMPTY = CELLS - 1

/**
 * Classic sliding tile puzzle. `tiles[cell]` is the tile shown in that cell;
 * the board is solved when every tile sits in its own cell.
 */
export class SlidingPuzzle {
	readonly tiles: number[]

	constructor(tiles: readonly number[]) {
		this.tiles = [...tiles]
	}

	/**
	 * Scrambles by making random legal moves from the solved state, which
	 * guarantees the result is solvable (half of all permutations are not).
	 */
	static scrambled(seed: number, moves = 80): number[] {
		const puzzle = new SlidingPuzzle([...Array(CELLS).keys()])
		const random = createRandom(seed)
		let previous = -1
		for (let i = 0; i < moves; i++) {
			const options = puzzle.movableCells().filter(cell => cell !== previous)
			const cell = options[Math.floor(random() * options.length)]
			previous = puzzle.emptyCell
			puzzle.move(cell)
		}
		if (puzzle.solved) puzzle.move(puzzle.movableCells()[0])
		return puzzle.tiles
	}

	static isValid(tiles: readonly number[]): boolean {
		return tiles.length === CELLS && [...tiles].sort((a, b) => a - b).every((tile, i) => tile === i)
	}

	get emptyCell(): number {
		return this.tiles.indexOf(EMPTY)
	}

	get solved(): boolean {
		return this.tiles.every((tile, cell) => tile === cell)
	}

	/** Cells orthogonally next to the empty cell. */
	movableCells(): number[] {
		const empty = this.emptyCell
		const row = Math.floor(empty / SLIDE_SIZE)
		const col = empty % SLIDE_SIZE
		const cells: number[] = []
		if (row > 0) cells.push(empty - SLIDE_SIZE)
		if (row < SLIDE_SIZE - 1) cells.push(empty + SLIDE_SIZE)
		if (col > 0) cells.push(empty - 1)
		if (col < SLIDE_SIZE - 1) cells.push(empty + 1)
		return cells
	}

	/** Slides the tile in `cell` into the gap. Returns the cell it moved to, or null if it cannot move. */
	move(cell: number): number | null {
		if (!this.movableCells().includes(cell)) return null
		const empty = this.emptyCell
		this.tiles[empty] = this.tiles[cell]
		this.tiles[cell] = EMPTY
		return empty
	}
}
