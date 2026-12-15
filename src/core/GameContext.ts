import type { AudioEngine } from '../audio/AudioEngine'
import type { GameState } from './GameState'
import type { RoomId } from './SaveSystem'

export type SceneId = 'title' | 'atrium' | 'finale' | RoomId

/** Services a scene may use. Scenes never see the Application or the renderer. */
export interface GameContext {
	readonly state: GameState
	readonly audio: AudioEngine
	goTo(id: SceneId): void
	toggleMute(): void
}
