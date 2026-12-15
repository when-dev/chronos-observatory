import type { SceneId } from '../core/GameContext'
import type { SceneFactory } from '../core/SceneManager'
import { AstrolabeHall } from './AstrolabeHall'
import { AtriumScene } from './AtriumScene'
import { FinaleScene } from './FinaleScene'
import { MirrorGallery } from './MirrorGallery'
import { OrreryDome } from './OrreryDome'
import { TitleScene } from './TitleScene'

/**
 * Scene registry. The core only knows scene ids; this map is the single place
 * that connects ids to concrete classes, which keeps imports one-directional.
 */
export const sceneFactories: Record<SceneId, SceneFactory> = {
	title: context => new TitleScene(context),
	atrium: context => new AtriumScene(context),
	astrolabe: context => new AstrolabeHall(context),
	gallery: context => new MirrorGallery(context),
	orrery: context => new OrreryDome(context),
	finale: context => new FinaleScene(context),
}
