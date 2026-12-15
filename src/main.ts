import { Game } from './core/Game'

const FONT_FACES = [
	'600 64px Cinzel',
	'400 30px "Cormorant Garamond"',
	'italic 400 30px "Cormorant Garamond"',
]
const FONT_TIMEOUT_MS = 2500

/**
 * PixiJS rasterises text once, so web fonts must be ready before the first
 * Text is created. Offline or slow networks fall back to serif after a timeout.
 */
async function loadFonts(): Promise<void> {
	const timeout = new Promise<void>(resolve => setTimeout(resolve, FONT_TIMEOUT_MS))
	const fonts = Promise.all(FONT_FACES.map(face => document.fonts.load(face))).then(() => undefined)
	await Promise.race([fonts, timeout]).catch(() => undefined)
}

function showFatalError(): void {
	const message = document.createElement('p')
	message.className = 'fatal'
	message.textContent =
		'CHRONOS could not start. Your browser may not support WebGL — try a recent version of Chrome, Edge, Firefox or Safari.'
	document.body.appendChild(message)
}

async function bootstrap(): Promise<void> {
	await loadFonts()
	await Game.create()
	document.getElementById('loading')?.remove()
}

bootstrap().catch((error: unknown) => {
	console.error('Failed to start CHRONOS', error)
	document.getElementById('loading')?.remove()
	showFatalError()
})
