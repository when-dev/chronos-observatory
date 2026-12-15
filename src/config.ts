export const DESIGN_WIDTH = 1920
export const DESIGN_HEIGHT = 1080

/**
 * Art direction: a Greek sanctuary beneath an Italian Renaissance villa.
 * Warm marble and travertine lit by bronze braziers, Pompeian red and
 * terracotta accents, bronze with a verdigris patina, and a lapis night sky.
 */
export const PALETTE = {
	// Night sky and deep shadow
	night: 0x070a10,
	deep: 0x14100d,
	lapis: 0x24407a,

	// Travertine and marble
	stoneDark: 0x241c16,
	stone: 0x463a2f,
	stoneLight: 0x6e5d4b,
	stoneEdge: 0x8f7c66,
	marble: 0xe2d8c6,
	marbleShade: 0xb3a58f,
	marbleDark: 0x7d705f,

	// Fresco and ceramics
	pompeian: 0x8c2a22,
	terracotta: 0xb8592f,
	terracottaDark: 0x6e2e14,
	ochre: 0xc9963f,
	olive: 0x6b7a3a,

	// Metals
	bronze: 0xa8743a,
	bronzeLight: 0xd59c58,
	bronzeDark: 0x4a2f17,
	brass: 0xa8743a,
	gold: 0xd2ac5c,
	goldLight: 0xf0d48e,
	goldDark: 0x6e4f22,
	verdigris: 0x3f8f80,

	// Light and energy
	turquoise: 0x5fd6c4,
	azure: 0x5b8fd0,
	emerald: 0x6fb37c,
	amber: 0xffb24e,
	coral: 0xe0705a,
	ivory: 0xf4ecdb,

	// Paper
	parchment: 0xe8dbbd,
	ink: 0x2e2117,
} as const

export const FONTS = {
	display: ['Cinzel', 'Georgia', 'serif'],
	body: ['Cormorant Garamond', 'Georgia', 'serif'],
}
