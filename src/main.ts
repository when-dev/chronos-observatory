import { Application, Container, type Ticker } from 'pixi.js'
import { DESIGN_WIDTH, DESIGN_HEIGHT } from './config'
import { AstrolabeHall } from './scenes/AstrolabeHall'

function fitToScreen(
	world: Container,
	screenWidth: number,
	screenHeight: number,
): void {
	const scale = Math.min(
		screenWidth / DESIGN_WIDTH,
		screenHeight / DESIGN_HEIGHT,
	)

	world.scale.set(scale)
	world.position.set(
		(screenWidth - DESIGN_WIDTH * scale) / 2,
		(screenHeight - DESIGN_HEIGHT * scale) / 2,
	)
}

async function bootstrap(): Promise<void> {
	const app = new Application()

	await app.init({
		background: '#05101a',
		resizeTo: window,
		antialias: true,
		resolution: Math.min(window.devicePixelRatio, 2),
		autoDensity: true,
	})

	document.body.appendChild(app.canvas)
	console.log(`Renderer: ${app.renderer.name}`)

	const world = new Container()
	app.stage.addChild(world)

	const scene = new AstrolabeHall()
	world.addChild(scene.view)

	fitToScreen(world, app.screen.width, app.screen.height)
	app.renderer.on('resize', (width, height) => {
		fitToScreen(world, width, height)
	})

	const onTick = (ticker: Ticker): void => {
		scene.update(ticker)
	}
	app.ticker.add(onTick)
}

bootstrap().catch((err: unknown) => {
	console.error('Failed to start CHRONOS', err)
})
