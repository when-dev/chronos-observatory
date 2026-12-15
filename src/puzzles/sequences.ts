export type SequenceResult = 'progress' | 'wrong' | 'complete'

/**
 * Checks a path the player is drawing against a target path. Drawing the
 * constellation from either end counts, as long as the order is followed.
 */
export function checkPath(drawn: readonly number[], target: readonly number[]): SequenceResult {
	const reversed = [...target].reverse()
	const isPrefixOf = (path: readonly number[]): boolean =>
		drawn.every((star, i) => path[i] === star)

	if (!isPrefixOf(target) && !isPrefixOf(reversed)) return 'wrong'
	return drawn.length === target.length ? 'complete' : 'progress'
}

/** Combination lock made of dials that each cycle through `faces` symbols. */
export function isCodeCorrect(dials: readonly number[], code: readonly number[]): boolean {
	return dials.length === code.length && dials.every((value, i) => value === code[i])
}
