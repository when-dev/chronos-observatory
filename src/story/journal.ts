export interface JournalPage {
	id: string
	title: string
	date: string
	text: string
}

/**
 * The journal of Lucia Varenna, astronomer of Syracuse. Pages are listed in
 * story order; the player finds them out of order inside the mechanisms.
 */
export const JOURNAL_PAGES: readonly JournalPage[] = [
	{
		id: 'letter',
		title: 'A Letter Sealed in Wax',
		date: 'Syracuse, the 3rd of March, 1589',
		text:
			'My dear friend,\n\n' +
			'If this letter has reached you, then I have not returned. Come to my villa above the harbour. ' +
			'Beneath the observatory lie the stones of an older house: a sanctuary of Chronos, raised when Syracuse was Greek and Archimedes still walked her streets.\n\n' +
			'I found his engine there, the one the old writers called the Sphaira. I have sealed each chamber behind its own riddle, so that only one who can read the heavens may follow me.\n\n' +
			'Follow the light.\n\n— L. V.',
	},
	{
		id: 'sphaira',
		title: 'On the Sphaira',
		date: 'The 9th of January, 1589',
		text:
			'The Greeks called it a sphere, though it is no sphere at all: bronze wheels within bronze wheels, each cut to the turning of one heaven. ' +
			'Its rings do not move freely. They are geared to one another as the planets are, so that to move one is to disturb its neighbours.\n\n' +
			'Its drive wheel was missing when I found it. I have since put it somewhere safe — where the Greeks kept what they valued most, sealed under wax beside their wine.',
	},
	{
		id: 'first-light',
		title: 'The First Light',
		date: 'The 2nd of February, 1589',
		text:
			'When the light of the core first reached the crown lens, the wall itself answered. Behind the carved stars the builders had left a single line:\n\n' +
			'ΧΡΟΝΟΣ ΟΥ ΠΑΡΕΡΧΕΤΑΙ\n\n' +
			'Time does not pass. It turns.\n\n' +
			'I took it for a proverb. I no longer think the Greeks wasted bronze on proverbs.',
	},
	{
		id: 'mirrors',
		title: 'The Mirrors of Syracuse',
		date: 'The 17th of February, 1589',
		text:
			'Everyone in Syracuse knows the tale: that Archimedes burned the Roman fleet with mirrors. These mirrors were never meant to burn anything. ' +
			'They carry the light of one hour into another.\n\n' +
			'Tonight, for the length of a breath, the gallery showed me the harbour full of ships with painted eyes. There have been no such ships here for eighteen centuries.',
	},
	{
		id: 'alignment',
		title: 'The Alignment',
		date: 'The 1st of March, 1589',
		text:
			'On the night of the eclipse every world will stand in line beneath the great glass. If the engine is whole, the Sphaira will show the sky exactly as it was on the night it was made.\n\n' +
			'And if I am right about the inscription, it will do more than show it. It will open it.\n\n' +
			'I have written to the one person who will understand. If I am wrong, nothing will happen, and I shall burn this page in the morning.',
	},
	{
		id: 'last-page',
		title: 'The Last Page',
		date: 'Undated',
		text:
			'I can see her. Syracuse, white and gold, the harbour crowded with painted ships. An old man sits on the shore drawing circles in the sand, and he does not look up.\n\n' +
			'I am going to ask him what he is drawing.\n\n' +
			'Do not mourn me. I have not left time. I have only turned it.\n\n— L.',
	},
]

export function getPage(id: string): JournalPage | undefined {
	return JOURNAL_PAGES.find(page => page.id === id)
}
