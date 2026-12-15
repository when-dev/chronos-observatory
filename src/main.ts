import { Application, Container, Graphics } from 'pixi.js'
import { DESIGN_WIDTH, DESIGN_HEIGHT } from './config'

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

	const designArea = new Graphics()
		.rect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT)
		.fill(0x0b1a24)
		.stroke({ width: 4, color: 0x2a5a6a })
	world.addChild(designArea)

	const ring = new Graphics()
		.circle(0, 0, 300)
		.stroke({ width: 8, color: 0xc9a24a })
		.circle(0, -300, 18)
		.fill(0x3df0c9)

	ring.position.set(DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2)
	world.addChild(ring)

	fitToScreen(world, app.screen.width, app.screen.height)
	app.renderer.on('resize', (width, height) => {
		fitToScreen(world, width, height)
	})

	app.ticker.add(ticker => {
		ring.rotation += 0.02 * ticker.deltaTime
	})
}

bootstrap().catch((err: unknown) => {
	console.error('Failed to start CHRONOS', err)
})
