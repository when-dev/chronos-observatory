import { Text, type TextStyleOptions } from 'pixi.js'
import { FONTS, PALETTE } from '../config'

const PRESETS = {
	display: {
		fontFamily: FONTS.display,
		fontSize: 132,
		fontWeight: '600',
		letterSpacing: 26,
		fill: PALETTE.goldLight,
		dropShadow: { color: 0x000000, alpha: 0.6, blur: 18, distance: 0 },
	},
	heading: {
		fontFamily: FONTS.display,
		fontSize: 40,
		fontWeight: '600',
		letterSpacing: 6,
		fill: PALETTE.goldLight,
		dropShadow: { color: 0x000000, alpha: 0.6, blur: 10, distance: 0 },
	},
	label: {
		fontFamily: FONTS.display,
		fontSize: 22,
		fontWeight: '600',
		letterSpacing: 4,
		fill: PALETTE.goldLight,
	},
	body: {
		fontFamily: FONTS.body,
		fontSize: 30,
		fill: PALETTE.ivory,
		lineHeight: 40,
	},
	italic: {
		fontFamily: FONTS.body,
		fontSize: 26,
		fontStyle: 'italic',
		fill: PALETTE.ivory,
	},
} satisfies Record<string, TextStyleOptions>

export type TextPreset = keyof typeof PRESETS

export function createText(
	text: string,
	preset: TextPreset,
	overrides: TextStyleOptions = {},
): Text {
	const label = new Text({ text, style: { ...PRESETS[preset], ...overrides } })
	label.eventMode = 'none'
	return label
}
