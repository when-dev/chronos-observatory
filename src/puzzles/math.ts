/** Modulo that always returns a value in [0, divisor), unlike `%` for negative numbers. */
export function mod(value: number, divisor: number): number {
	return ((value % divisor) + divisor) % divisor
}

/** Wraps any angle into (-π, π]. */
export function normalizeAngle(angle: number): number {
	return Math.atan2(Math.sin(angle), Math.cos(angle))
}

/** Restores a saved integer state, falling back when its shape does not match. */
export function restoreSteps(
	saved: readonly number[] | undefined,
	fallback: readonly number[],
	steps: number,
): number[] {
	if (!saved || saved.length !== fallback.length) return [...fallback]
	return saved.map(value => mod(value, steps))
}

/** Small deterministic PRNG (mulberry32): same seed, same sequence on every visit. */
export function createRandom(seed: number): () => number {
	let state = seed >>> 0
	return () => {
		state = (state + 0x6d2b79f5) >>> 0
		let t = state
		t = Math.imul(t ^ (t >>> 15), t | 1)
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296
	}
}
