export type Ease = (t: number) => number

export const linear: Ease = t => t

export const easeInOutSine: Ease = t => -(Math.cos(Math.PI * t) - 1) / 2

export const easeOutCubic: Ease = t => 1 - Math.pow(1 - t, 3)

export const easeInCubic: Ease = t => t * t * t

export const easeInOutCubic: Ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

export const easeOutBack: Ease = t => {
	const c1 = 1.70158
	const c3 = c1 + 1
	return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2)
}

/** Heavy object landing: a few decaying bounces. */
export const easeOutBounce: Ease = t => {
	const n1 = 7.5625
	const d1 = 2.75
	if (t < 1 / d1) return n1 * t * t
	if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75
	if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375
	return n1 * (t -= 2.625 / d1) * t + 0.984375
}
