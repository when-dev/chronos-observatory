import { easeInOutSine, type Ease } from './easing'

type NumericKeys<T> = {
	[K in keyof T]: T[K] extends number ? K : never
}[keyof T]

export type TweenProps<T> = Partial<Record<NumericKeys<T>, number>>

export interface TweenOptions {
	/** Duration in milliseconds. */
	duration: number
	delay?: number
	ease?: Ease
	onUpdate?: (progress: number) => void
}

interface Track {
	key: PropertyKey
	from: number
	to: number
}

interface ActiveTween {
	target: object
	props: Record<PropertyKey, number>
	tracks: Track[] | null
	elapsed: number
	duration: number
	delay: number
	ease: Ease
	onUpdate?: (progress: number) => void
	resolve: () => void
}

/**
 * Minimal tween engine driven by the owner's update loop.
 *
 * Each scene owns its own Tweener and clears it on destroy, so a tween can
 * never touch a display object that has already been destroyed.
 */
export class Tweener {
	private tweens: ActiveTween[] = []

	to<T extends object>(target: T, props: TweenProps<T>, options: TweenOptions): Promise<void> {
		return new Promise(resolve => {
			this.tweens.push({
				target,
				props: props as Record<PropertyKey, number>,
				tracks: null,
				elapsed: 0,
				duration: Math.max(1, options.duration),
				delay: options.delay ?? 0,
				ease: options.ease ?? easeInOutSine,
				onUpdate: options.onUpdate,
				resolve,
			})
		})
	}

	/** Animates an arbitrary value through a callback, e.g. for colours or shader uniforms. */
	tween(options: TweenOptions): Promise<void> {
		return this.to({}, {}, options)
	}

	wait(ms: number): Promise<void> {
		return this.to({}, {}, { duration: ms })
	}

	/** Stops all tweens on the target without resolving their promises. */
	killTweensOf(target: object): void {
		this.tweens = this.tweens.filter(tween => tween.target !== target)
	}

	update(deltaMS: number): void {
		if (this.tweens.length === 0) return

		const finished: ActiveTween[] = []

		const dropped: ActiveTween[] = []

		for (const tween of this.tweens) {
			// Safety net: a display object destroyed mid-tween must never be written to
			if ((tween.target as { destroyed?: boolean }).destroyed) {
				dropped.push(tween)
				continue
			}
			if (tween.delay > 0) {
				tween.delay -= deltaMS
				if (tween.delay > 0) continue
			}

			if (!tween.tracks) {
				// Start values are captured when the tween actually starts, after its delay
				const record = tween.target as Record<PropertyKey, number>
				tween.tracks = Object.keys(tween.props).map(key => ({
					key,
					from: record[key],
					to: tween.props[key],
				}))
			}

			tween.elapsed += deltaMS
			const progress = Math.min(1, tween.elapsed / tween.duration)
			const eased = tween.ease(progress)
			const record = tween.target as Record<PropertyKey, number>

			for (const track of tween.tracks) {
				record[track.key] = track.from + (track.to - track.from) * eased
			}
			tween.onUpdate?.(eased)

			if (progress >= 1) finished.push(tween)
		}

		if (dropped.length > 0) this.tweens = this.tweens.filter(tween => !dropped.includes(tween))
		if (finished.length === 0) return

		this.tweens = this.tweens.filter(tween => !finished.includes(tween))
		for (const tween of finished) tween.resolve()
	}

	clear(): void {
		this.tweens = []
	}
}
