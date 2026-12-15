export interface GridPoint {
	col: number
	row: number
}

export interface Direction {
	dx: number
	dy: number
}

/**
 * Level legend:
 *   .  empty floor
 *   #  stone pillar, absorbs the beam
 *   /  \  fixed mirrors
 *   m  rotatable mirror (orientation comes from the puzzle state)
 *   A-Z  resonance crystal, the beam passes through and lights it
 */
export interface BeamLevel {
	rows: readonly string[]
	emitter: GridPoint & Direction
	/** Cell just outside the grid where the receiving lens sits. */
	target: GridPoint
	/** Starting orientation of each rotatable mirror, in reading order: 0 is '/', 1 is '\'. */
	initial: readonly number[]
}

export interface BeamTrace {
	/** Corner points of the beam in grid coordinates (cell centres, edges for start and end). */
	points: { x: number; y: number }[]
	litCrystals: Set<string>
	reachedTarget: boolean
	solved: boolean
}

export const GALLERY_LEVEL: BeamLevel = {
	rows: [
		'..m.A.m..', //
		'.#.....#.',
		'..m.#....',
		'.#.....#.',
		'..m.B.m.m',
	],
	emitter: { col: -1, row: 2, dx: 1, dy: 0 },
	target: { col: 2, row: 5 },
	initial: [1, 0, 1, 1, 1, 0],
}

export function getGridSize(level: BeamLevel): { cols: number; rows: number } {
	return { cols: level.rows[0].length, rows: level.rows.length }
}

/** Positions of the rotatable mirrors in reading order; their index matches the state array. */
export function getRotatableMirrors(level: BeamLevel): GridPoint[] {
	const mirrors: GridPoint[] = []
	level.rows.forEach((line, row) => {
		;[...line].forEach((cell, col) => {
			if (cell === 'm') mirrors.push({ col, row })
		})
	})
	return mirrors
}

export function getCrystalIds(level: BeamLevel): string[] {
	return [...level.rows.join('')].filter(cell => /[A-Z]/.test(cell)).sort()
}

function reflect(direction: Direction, mirror: '/' | '\\'): Direction {
	// Screen space: y grows downwards. '/' turns right-moving light upwards.
	return mirror === '/'
		? { dx: -direction.dy, dy: -direction.dx }
		: { dx: direction.dy, dy: direction.dx }
}

/**
 * Follows the light from the emitter. `absent` lists rotatable mirrors that
 * have been removed from their turntables; light passes those cells unchanged.
 */
export function traceBeam(
	level: BeamLevel,
	orientations: readonly number[],
	absent: ReadonlySet<number> = new Set(),
): BeamTrace {
	const { cols, rows } = getGridSize(level)
	const mirrorIndex = new Map<string, number>()
	getRotatableMirrors(level).forEach((cell, index) =>
		mirrorIndex.set(`${cell.col},${cell.row}`, index),
	)

	const points = [{ x: level.emitter.col, y: level.emitter.row }]
	const litCrystals = new Set<string>()
	const visited = new Set<string>()

	let col = level.emitter.col
	let row = level.emitter.row
	let direction: Direction = { dx: level.emitter.dx, dy: level.emitter.dy }
	let reachedTarget = false

	for (;;) {
		col += direction.dx
		row += direction.dy

		if (col < 0 || row < 0 || col >= cols || row >= rows) {
			reachedTarget = col === level.target.col && row === level.target.row
			// Stop at the lens itself, or let the beam fade just past the grid edge
			const overshoot = reachedTarget ? 0 : -0.35
			points.push({ x: col + direction.dx * overshoot, y: row + direction.dy * overshoot })
			break
		}

		const state = `${col},${row},${direction.dx},${direction.dy}`
		if (visited.has(state)) {
			points.push({ x: col, y: row })
			break
		}
		visited.add(state)

		const cell = level.rows[row][col]

		if (cell === '#') {
			points.push({ x: col - direction.dx * 0.5, y: row - direction.dy * 0.5 })
			break
		}

		let mirror: '/' | '\\' | null = null
		if (cell === '/' || cell === '\\') mirror = cell
		if (cell === 'm') {
			const index = mirrorIndex.get(`${col},${row}`) ?? 0
			if (!absent.has(index)) mirror = orientations[index] === 1 ? '\\' : '/'
		}

		if (mirror) {
			direction = reflect(direction, mirror)
			points.push({ x: col, y: row })
		} else if (/[A-Z]/.test(cell)) {
			litCrystals.add(cell)
		}
	}

	const solved = reachedTarget && getCrystalIds(level).every(id => litCrystals.has(id))
	return { points, litCrystals, reachedTarget, solved }
}
