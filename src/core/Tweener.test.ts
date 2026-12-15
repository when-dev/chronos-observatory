import { describe, expect, it } from 'vitest'
import { Tweener } from './Tweener'

describe('Tweener', () => {
	it('animates a numeric property and resolves when done', async () => {
		const tweens = new Tweener()
		const target = { x: 0 }
		const done = tweens.to(target, { x: 100 }, { duration: 100, ease: t => t })
		tweens.update(50)
		expect(target.x).toBe(50)
		tweens.update(50)
		await done
		expect(target.x).toBe(100)
	})

	it('drops tweens whose target was destroyed instead of writing to it', () => {
		const tweens = new Tweener()
		const target = { x: 0, destroyed: false }
		void tweens.to(target, { x: 100 }, { duration: 100 })
		tweens.update(50)
		target.destroyed = true
		const before = target.x
		tweens.update(50)
		expect(target.x).toBe(before)
	})
})
