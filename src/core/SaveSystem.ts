export const ROOM_IDS = ['astrolabe', 'gallery', 'orrery'] as const
export type RoomId = (typeof ROOM_IDS)[number]

export interface SaveData {
	version: typeof SAVE_VERSION
	solved: RoomId[]
	/** Puzzle state per room: ring steps, mirror orientations, planet positions. */
	rooms: Partial<Record<RoomId, number[]>>
	muted: boolean
	finished: boolean
}

export const SAVE_KEY = 'chronos.save'
const SAVE_VERSION = 1

export type SaveStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export function createEmptySave(): SaveData {
	return { version: SAVE_VERSION, solved: [], rooms: {}, muted: false, finished: false }
}

function isRoomId(value: unknown): value is RoomId {
	return typeof value === 'string' && (ROOM_IDS as readonly string[]).includes(value)
}

function isIntegerArray(value: unknown): value is number[] {
	return Array.isArray(value) && value.every(item => Number.isInteger(item))
}

/**
 * Validates untrusted JSON from storage. Anything malformed or from another
 * save version is rejected instead of crashing the game later.
 */
export function parseSave(raw: string | null): SaveData | null {
	if (!raw) return null

	let parsed: unknown
	try {
		parsed = JSON.parse(raw)
	} catch {
		return null
	}

	if (typeof parsed !== 'object' || parsed === null) return null
	const candidate = parsed as Record<string, unknown>
	if (candidate.version !== SAVE_VERSION) return null

	const save = createEmptySave()

	if (Array.isArray(candidate.solved)) {
		save.solved = [...new Set(candidate.solved.filter(isRoomId))]
	}

	if (typeof candidate.rooms === 'object' && candidate.rooms !== null) {
		for (const [id, state] of Object.entries(candidate.rooms)) {
			if (isRoomId(id) && isIntegerArray(state)) save.rooms[id] = state
		}
	}

	save.muted = candidate.muted === true
	save.finished = candidate.finished === true
	return save
}

export function loadSave(storage: SaveStorage | null): SaveData | null {
	try {
		return parseSave(storage?.getItem(SAVE_KEY) ?? null)
	} catch {
		return null
	}
}

export function writeSave(storage: SaveStorage | null, data: SaveData): void {
	try {
		storage?.setItem(SAVE_KEY, JSON.stringify(data))
	} catch {
		// Storage can be full or blocked (private mode); the game keeps working in memory
	}
}

export function clearSave(storage: SaveStorage | null): void {
	try {
		storage?.removeItem(SAVE_KEY)
	} catch {
		// Same as writeSave: losing persistence must never break the game
	}
}

export function getBrowserStorage(): SaveStorage | null {
	try {
		return window.localStorage
	} catch {
		return null
	}
}
