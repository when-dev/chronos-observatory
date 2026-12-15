import { Application, Container, type Ticker } from 'pixi.js'
import { AudioEngine } from '../audio/AudioEngine'
import { DESIGN_HEIGHT, DESIGN_WIDTH, PALETTE } from '../config'
import { sceneFactories } from '../scenes'
import type { GameContext, SceneId } from './GameContext'
import { GameState } from './GameState'
import { ROOM_IDS, getBrowserStorage } from './SaveSystem'
import { SceneManager } from './SceneManager'

/** Uniformly scales the design-space world to fit the screen (letterboxing). */
function fitToScreen(world: Container, screenWidth: number, screenHeight: number): void {
	const scale = Math.min(screenWidth / DESIGN_WIDTH, screenHeight / DESIGN_HEIGHT)

	world.scale.set(scale)
	world.position.set(
		(screenWidth - DESIGN_WIDTH * scale) / 2,
		(screenHeight - DESIGN_HEIGHT * scale) / 2,
	)
}

/**
 * Composition root: creates the Application and the services, and wires the
 * single game loop. Nothing else in the game touches `app` directly.
 */
export class Game implements GameContext {
	readonly state = new GameState(getBrowserStorage())
	readonly audio = new AudioEngine(this.state.muted)

	private readonly world = new Container()
	private readonly overlayLayer = new Container()
	private readonly scenes: SceneManager

	private constructor(app: Application) {
		app.stage.addChild(this.world, this.overlayLayer)
		this.scenes = new SceneManager(this.world, this.overlayLayer, sceneFactories, this)

		this.handleResize(app.screen.width, app.screen.height)
		app.renderer.on('resize', this.handleResize, this)
		app.ticker.add(this.handleTick, this)

		// Capture phase runs before PixiJS handles the same click, so the very first button sound is audible
		window.addEventListener('pointerdown', this.handleFirstGesture, { once: true, capture: true })
		window.addEventListener('keydown', this.handleKeyDown)
		document.addEventListener('visibilitychange', this.handleVisibility)
	}

	static async create(): Promise<Game> {
		const app = new Application()
		await app.init({
			background: PALETTE.night,
			resizeTo: window,
			antialias: true,
			resolution: Math.min(window.devicePixelRatio, 2),
			autoDensity: true,
		})
		document.body.appendChild(app.canvas)

		// Lets the PixiJS DevTools browser extension inspect the scene graph during development
		if (import.meta.env.DEV) {
			;(globalThis as { __PIXI_APP__?: Application }).__PIXI_APP__ = app
		}

		const game = new Game(app)
		void game.scenes.goTo('title')
		return game
	}

	goTo(id: SceneId): void {
		void this.scenes.goTo(id)
	}

	toggleMute(): void {
		this.audio.muted = !this.audio.muted
		this.state.muted = this.audio.muted
	}

	private handleResize(width: number, height: number): void {
		fitToScreen(this.world, width, height)
		this.scenes.resize(width, height)
	}

	private handleTick(ticker: Ticker): void {
		this.scenes.update(ticker)
	}

	private readonly handleFirstGesture = (): void => {
		this.audio.unlock()
	}

	private readonly handleKeyDown = (event: KeyboardEvent): void => {
		// `code` is the physical key, so M works on any keyboard layout (on a Russian
		// layout `key` is 'ь'); auto-repeat from a held key must not toggle again and again
		if (event.code === 'KeyM' && !event.repeat) this.toggleMute()

		// Escape leaves a puzzle room the same way the ATRIUM button does
		const current = this.scenes.currentId
		if (event.key === 'Escape' && current && (ROOM_IDS as readonly string[]).includes(current)) {
			this.goTo('atrium')
		}
	}

	private readonly handleVisibility = (): void => {
		this.audio.setSuspended(document.visibilityState === 'hidden')
	}
}
