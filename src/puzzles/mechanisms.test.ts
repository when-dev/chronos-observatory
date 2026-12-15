import { describe, expect, it } from 'vitest'
import { GALLERY_LEVEL, traceBeam } from './BeamPuzzle'
import { checkPath, isCodeCorrect } from './sequences'
import { EMPTY, SlidingPuzzle } from './SlidingPuzzle'

describe('SlidingPuzzle', () => {
	it('scrambles deterministically into a valid, unsolved board', () => {
		const a = SlidingPuzzle.scrambled(42)
		expect(SlidingPuzzle.scrambled(42)).toEqual(a)
		expect(SlidingPuzzle.isValid(a)).toBe(true)
		expect(new SlidingPuzzle(a).solved).toBe(false)
	})

	it('only slides tiles next to the gap', () => {
		const puzzle = new SlidingPuzzle([0, 1, 2, 3, 4, 5, 6, 7, EMPTY])
		expect(puzzle.solved).toBe(true)
		expect(puzzle.move(0)).toBeNull()
		expect(puzzle.move(7)).toBe(8)
		expect(puzzle.tiles.slice(6)).toEqual([6, EMPTY, 7])
		expect(puzzle.move(8)).toBe(7)
		expect(puzzle.solved).toBe(true)
	})

	it('rejects malformed saved boards', () => {
		expect(SlidingPuzzle.isValid([0, 1, 2])).toBe(false)
		expect(SlidingPuzzle.isValid([0, 0, 2, 3, 4, 5, 6, 7, 8])).toBe(false)
	})
})

describe('constellation paths', () => {
	const target = [4, 1, 7, 2]

	it('accepts the path drawn from either end', () => {
		expect(checkPath([4, 1], target)).toBe('progress')
		expect(checkPath([2, 7, 1], target)).toBe('progress')
		expect(checkPath([4, 1, 7, 2], target)).toBe('complete')
		expect(checkPath([2, 7, 1, 4], target)).toBe('complete')
	})

	it('rejects a wrong star', () => {
		expect(checkPath([4, 7], target)).toBe('wrong')
		expect(checkPath([3], target)).toBe('wrong')
	})
})

describe('combination dials', () => {
	it('opens only on the exact code', () => {
		expect(isCodeCorrect([1, 2, 0], [1, 2, 0])).toBe(true)
		expect(isCodeCorrect([1, 2, 1], [1, 2, 0])).toBe(false)
	})
})

describe('missing mirrors', () => {
	it('lets light pass straight through an empty turntable', () => {
		const solution = [0, 1, 0, 0, 0, 0]
		expect(traceBeam(GALLERY_LEVEL, solution).solved).toBe(true)
		expect(traceBeam(GALLERY_LEVEL, solution, new Set([1])).solved).toBe(false)
	})
})
