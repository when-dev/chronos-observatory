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
