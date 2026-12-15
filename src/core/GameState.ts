import {
	ROOM_IDS,
	clearSave,
	createEmptySave,
	loadSave,
	writeSave,
	type RoomId,
	type SaveData,
	type SaveStorage,
} from './SaveSystem'

/**
 * Single source of truth for player progress. Every mutation is persisted
 * immediately, so closing the tab never loses a solved puzzle.
 */
export class GameState {
	private data: SaveData

	constructor(private readonly storage: SaveStorage | null) {
		this.data = loadSave(storage) ?? createEmptySave()
	}

	get hasProgress(): boolean {
		return (
			this.data.solved.length > 0 ||
			this.data.journal.length > 0 ||
			Object.keys(this.data.rooms).length > 0
		)
	}

	get allSolved(): boolean {
		return ROOM_IDS.every(id => this.isSolved(id))
	}

	get finished(): boolean {
		return this.data.finished
	}

	get muted(): boolean {
		return this.data.muted
	}

	set muted(value: boolean) {
		this.data.muted = value
		this.persist()
	}

	isSolved(id: RoomId): boolean {
		return this.data.solved.includes(id)
	}

	/** Rooms open one after another: each one needs the previous room solved. */
	isUnlocked(id: RoomId): boolean {
		const index = ROOM_IDS.indexOf(id)
		return index === 0 || this.isSolved(ROOM_IDS[index - 1])
	}

	markSolved(id: RoomId): void {
		if (this.isSolved(id)) return
		this.data.solved.push(id)
		this.persist()
	}

	markFinished(): void {
		this.data.finished = true
		this.persist()
	}

	/** Puzzle state by key; rooms with several puzzles use keys like "orrery-mosaic". */
	getRoomState(id: string): readonly number[] | undefined {
		return this.data.rooms[id]
	}

	setRoomState(id: string, state: readonly number[]): void {
		this.data.rooms[id] = [...state]
		this.persist()
	}

	hasFlag(room: RoomId, flag: string): boolean {
		return this.data.flags[room]?.includes(flag) ?? false
	}

	setFlag(room: RoomId, flag: string): void {
		if (this.hasFlag(room, flag)) return
		this.data.flags[room] = [...(this.data.flags[room] ?? []), flag]
		this.persist()
	}

	get inventory(): readonly string[] {
		return this.data.inventory
	}

	hasItem(id: string): boolean {
		return this.data.inventory.includes(id)
	}

	addItem(id: string): void {
		if (this.hasItem(id)) return
		this.data.inventory.push(id)
		this.persist()
	}

	removeItem(id: string): void {
		this.data.inventory = this.data.inventory.filter(item => item !== id)
		this.persist()
	}

	get journal(): readonly string[] {
		return this.data.journal
	}

	hasPage(id: string): boolean {
		return this.data.journal.includes(id)
	}

	/** Returns true when the page is new. */
	addPage(id: string): boolean {
		if (this.hasPage(id)) return false
		this.data.journal.push(id)
		this.persist()
		return true
	}

	/** Starts a new journey but keeps the player's sound preference. */
	reset(): void {
		const muted = this.data.muted
		clearSave(this.storage)
		this.data = createEmptySave()
		this.data.muted = muted
		this.persist()
	}

	private persist(): void {
		writeSave(this.storage, this.data)
	}
}
