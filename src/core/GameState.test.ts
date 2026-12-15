import { describe, expect, it } from 'vitest'
import { GameState } from './GameState'
import { SAVE_KEY, parseSave, type SaveStorage } from './SaveSystem'

function createMemoryStorage(): SaveStorage & { items: Map<string, string> } {
	const items = new Map<string, string>()
	return {
		items,
		getItem: key => items.get(key) ?? null,
		setItem: (key, value) => void items.set(key, value),
		removeItem: key => void items.delete(key),
	}
}

describe('parseSave', () => {
	it('rejects missing, malformed and foreign data', () => {
		expect(parseSave(null)).toBeNull()
		expect(parseSave('not json')).toBeNull()
		expect(parseSave('42')).toBeNull()
		expect(parseSave(JSON.stringify({ version: 99 }))).toBeNull()
	})

	it('migrates version 1 saves', () => {
		const save = parseSave(
			JSON.stringify({ version: 1, solved: ['astrolabe'], rooms: {}, muted: false }),
		)
		expect(save?.solved).toEqual(['astrolabe'])
		expect(save?.inventory).toEqual([])
		expect(save?.journal).toEqual([])
		expect(save?.flags).toEqual({})
	})

	it('drops unknown rooms and invalid puzzle states', () => {
		const save = parseSave(
			JSON.stringify({
				version: 2,
				solved: ['astrolabe', 'kitchen', 'astrolabe'],
				rooms: { gallery: [0, 1, 1], orrery: ['x'], attic: [1] },
				flags: { astrolabe: ['lid-open', 3, 'lid-open'], attic: ['x'] },
				inventory: ['gear', 7, 'gear'],
				journal: 'letter',
				muted: true,
			}),
		)

		expect(save).toEqual({
			version: 2,
			solved: ['astrolabe'],
			rooms: { gallery: [0, 1, 1], attic: [1] },
			flags: { astrolabe: ['lid-open'] },
			inventory: ['gear'],
			journal: [],
			muted: true,
			finished: false,
		})
	})
})

describe('GameState', () => {
	it('unlocks rooms in order', () => {
		const state = new GameState(createMemoryStorage())

		expect(state.isUnlocked('astrolabe')).toBe(true)
		expect(state.isUnlocked('gallery')).toBe(false)

		state.markSolved('astrolabe')
		expect(state.isUnlocked('gallery')).toBe(true)
		expect(state.isUnlocked('orrery')).toBe(false)
	})

	it('persists progress and restores it', () => {
		const storage = createMemoryStorage()
		const first = new GameState(storage)
		first.markSolved('astrolabe')
		first.setRoomState('gallery', [1, 0, 1])

		const restored = new GameState(storage)
		expect(restored.isSolved('astrolabe')).toBe(true)
		expect(restored.getRoomState('gallery')).toEqual([1, 0, 1])
		expect(storage.items.has(SAVE_KEY)).toBe(true)
	})

	it('keeps the sound preference after a reset', () => {
		const state = new GameState(createMemoryStorage())
		state.muted = true
		state.markSolved('astrolabe')

		state.reset()

		expect(state.hasProgress).toBe(false)
		expect(state.muted).toBe(true)
	})

	it('tracks flags, items and journal pages', () => {
		const storage = createMemoryStorage()
		const state = new GameState(storage)
		state.setFlag('astrolabe', 'amphora-broken')
		state.addItem('kronos-gear')
		expect(state.addPage('letter')).toBe(true)
		expect(state.addPage('letter')).toBe(false)

		const restored = new GameState(storage)
		expect(restored.hasFlag('astrolabe', 'amphora-broken')).toBe(true)
		expect(restored.hasFlag('gallery', 'amphora-broken')).toBe(false)
		expect(restored.hasItem('kronos-gear')).toBe(true)
		expect(restored.journal).toEqual(['letter'])

		restored.removeItem('kronos-gear')
		expect(restored.inventory).toEqual([])
	})

	it('works without storage', () => {
		const state = new GameState(null)
		state.markSolved('astrolabe')
		expect(state.isSolved('astrolabe')).toBe(true)
	})
})
