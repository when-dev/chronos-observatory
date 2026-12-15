import { Application, Graphics } from "pixi.js";

async function bootstrap(): Promise<void> {
	const app = new Application();

	await app.init({
		background: "#0b1a24",
		resizeTo: window,
		antialias: true,
	})

	document.body.appendChild(app.canvas);
	console.log(`Renderer: ${app.renderer.name}`);

	const ring = new Graphics()
		.circle(0, 0, 120)
		.stroke({ width: 6, color: 0xc9a24a })
		.circle(0, -120, 10)
		.fill(0x3df0c9)

	ring.position.set(app.screen.width / 2, app.screen.height / 2);
	app.stage.addChild(ring);

	app.ticker.add((ticker) => {
		ring.rotation += 0.02 * ticker.deltaTime;
	})
}

bootstrap().catch((err: unknown) => {
	console.error('Failed to start CHRONOS', err);
})