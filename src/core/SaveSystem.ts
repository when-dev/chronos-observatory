export const ROOM_IDS = ['astrolabe', 'gallery', 'orrery'] as const
export type RoomId = (typeof ROOM_IDS)[number]

export interface SaveData {
	version: typeof SAVE_VERSION
	solved: RoomId[]
	/** Puzzle state per room: ring steps, mirror orientations, planet positions. */
	rooms: Partial<Record<RoomId, number[]>>
	/** Story progress inside each room, e.g. "amphora-broken" or "lid-open". */
	flags: Partial<Record<RoomId, string[]>>
	inventory: string[]
	journal: string[]
	muted: boolean
	finished: boolean
}

export const SAVE_KEY = 'chronos.save'
const SAVE_VERSION = 2

export type SaveStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export function createEmptySave(): SaveData {
	return {
		version: SAVE_VERSION,
		solved: [],
		rooms: {},
		flags: {},
		inventory: [],
		journal: [],
		muted: false,
		finished: false,
	}
}

function isRoomId(value: unknown): value is RoomId {
	return typeof value === 'string' && (ROOM_IDS as readonly string[]).includes(value)
}

function isIntegerArray(value: unknown): value is number[] {
	return Array.isArray(value) && value.every(item => Number.isInteger(item))
}

function toStringList(value: unknown): string[] {
	if (!Array.isArray(value)) return []
	return [...new Set(value.filter((item): item is string => typeof item === 'string'))]
}

/**
 * Validates untrusted JSON from storage. Anything malformed is rejected
 * instead of crashing the game later. Version 1 saves (before inventory and
 * journal existed) are migrated by filling the new fields with empty values.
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
	if (candidate.version !== 1 && candidate.version !== SAVE_VERSION) return null

	const save = createEmptySave()
	save.solved = toStringList(candidate.solved).filter(isRoomId)

	if (typeof candidate.rooms === 'object' && candidate.rooms !== null) {
		for (const [id, state] of Object.entries(candidate.rooms)) {
			if (isRoomId(id) && isIntegerArray(state)) save.rooms[id] = state
		}
	}

	if (typeof candidate.flags === 'object' && candidate.flags !== null) {
		for (const [id, flags] of Object.entries(candidate.flags)) {
			if (isRoomId(id)) save.flags[id] = toStringList(flags)
		}
	}

	save.inventory = toStringList(candidate.inventory)
	save.journal = toStringList(candidate.journal)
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
