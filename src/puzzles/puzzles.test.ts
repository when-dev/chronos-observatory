import { describe, expect, it } from 'vitest'
import { GALLERY_LEVEL, getRotatableMirrors, traceBeam } from './BeamPuzzle'
import { mod, normalizeAngle, restoreSteps } from './math'
import { ORBIT_STEPS, ORRERY_INITIAL, ORRERY_LEVERS, OrreryPuzzle } from './OrreryPuzzle'
import { ASTROLABE_PUZZLE, RING_STEPS, RingPuzzle } from './RingPuzzle'

describe('math helpers', () => {
	it('keeps modulo positive', () => {
		expect(mod(-1, 12)).toBe(11)
		expect(mod(25, 12)).toBe(1)
	})

	it('wraps angles across the ±π seam', () => {
		expect(normalizeAngle(Math.PI * 2 - 0.1)).toBeCloseTo(-0.1)
		expect(normalizeAngle(-Math.PI * 2 + 0.1)).toBeCloseTo(0.1)
	})

	it('restores only saves with a matching shape', () => {
		expect(restoreSteps([13, -1], [0, 0], 12)).toEqual([1, 11])
		expect(restoreSteps([1], [0, 0], 12)).toEqual([0, 0])
		expect(restoreSteps(undefined, [3], 12)).toEqual([3])
	})
})

describe('RingPuzzle', () => {
	it('starts unsolved', () => {
		expect(new RingPuzzle(ASTROLABE_PUZZLE).solved).toBe(false)
	})

	it('drives linked rings through the gear train', () => {
		const puzzle = new RingPuzzle(ASTROLABE_PUZZLE, [0, 0, 0])
		expect(puzzle.getDeltas(0, 1)).toEqual([1, -1, -1])
		expect(puzzle.getDeltas(1, 2)).toEqual([0, 2, 2])
		expect(puzzle.getDeltas(2, -1)).toEqual([0, 0, -1])
	})

	it('reports the innermost blocking ring', () => {
		const puzzle = new RingPuzzle(ASTROLABE_PUZZLE, [0, 3, 0])
		expect(puzzle.firstBlockedRing).toBe(1)
	})

	it('is solvable by aligning rings from the inside out', () => {
		const puzzle = new RingPuzzle(ASTROLABE_PUZZLE)
		for (let ring = 0; ring < puzzle.ringCount; ring++) {
			puzzle.rotate(ring, RING_STEPS - puzzle.positions[ring])
		}
		expect(puzzle.solved).toBe(true)
	})
})

describe('BeamPuzzle', () => {
	const mirrorCount = getRotatableMirrors(GALLERY_LEVEL).length

	it('starts unsolved', () => {
		expect(traceBeam(GALLERY_LEVEL, GALLERY_LEVEL.initial).solved).toBe(false)
	})

	it('has a solution that lights every crystal', () => {
		const solution = [0, 1, 0, 0, 0, 0]
		const trace = traceBeam(GALLERY_LEVEL, solution)
		expect(trace.solved).toBe(true)
		expect([...trace.litCrystals].sort()).toEqual(['A', 'B'])
	})

	it('only the intended route solves it (the far mirror is a decoy)', () => {
		const solutions: string[] = []
		for (let mask = 0; mask < 1 << mirrorCount; mask++) {
			const orientations = Array.from({ length: mirrorCount }, (_, i) => (mask >> i) & 1)
			if (traceBeam(GALLERY_LEVEL, orientations).solved) solutions.push(orientations.join(''))
		}
		expect(solutions).toEqual(['010000', '010001'])
	})

	it('stops at pillars', () => {
		// A beam fired straight down into a pillar ends at the pillar's edge
		const trace = traceBeam(
			{ ...GALLERY_LEVEL, rows: ['.', '#'], emitter: { col: 0, row: -1, dx: 0, dy: 1 } },
			[],
		)
		expect(trace.points.at(-1)).toEqual({ x: 0, y: 0.5 })
		expect(trace.reachedTarget).toBe(false)
	})
})

describe('OrreryPuzzle', () => {
	it('starts unsolved and can be solved', () => {
		const puzzle = new OrreryPuzzle()
		expect(puzzle.solved).toBe(false)

		let solvable = false
		for (let a = 0; a < ORBIT_STEPS && !solvable; a++)
			for (let b = 0; b < ORBIT_STEPS && !solvable; b++)
				for (let c = 0; c < ORBIT_STEPS && !solvable; c++) {
					const pulls = [a, b, c]
					solvable = ORRERY_INITIAL.every(
						(start, planet) =>
							mod(
								start +
									pulls.reduce(
										(sum, count, lever) => sum + count * ORRERY_LEVERS[lever].effect[planet],
										0,
									),
								ORBIT_STEPS,
							) === 0,
					)
				}
		expect(solvable).toBe(true)
	})

	it('undoes pulls in reverse order', () => {
		const puzzle = new OrreryPuzzle()
		puzzle.pull(0)
		const afterFirst = [...puzzle.positions]
		puzzle.pull(1)

		puzzle.undo()
		expect(puzzle.positions).toEqual(afterFirst)
		puzzle.undo()
		expect(puzzle.positions).toEqual([...ORRERY_INITIAL])
		expect(puzzle.undo()).toBeNull()
	})
})
