import type { Container, Ticker } from 'pixi.js'

export interface Scene {
	readonly view: Container
	update(ticker: Ticker): void
	destroy(): void
}
