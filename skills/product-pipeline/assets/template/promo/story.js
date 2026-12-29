// THE VIDEO: what is shown and when. Times are in seconds; with 120 beats a minute a cut on every full or half second is on the beat.
// Rules that work: the question or the surprise is on screen in the very first frame; one thought per scene; a change every 2-4 seconds;
// "\n" in a title starts a new line; real screens of the product; the name and the address at the end. See references/08-promo.md of the skill.
export default {
    length: 40,
    bpm: 120,
    colors: ['#2A1490', '#5B3DF5', '#FF8A6B'],
    name: '__APP_NAME__',
    url: '__DOMAIN__',
    // voice: [{ at: 0.1, file: 'voice/01.mp3' }], music: 'music.mp3'  (in promo/src; without music a simple beat is made)
    voice: [],
    music: null,
    scenes: [
        { kind: 'hook', from: 0, title: 'How many things did you forget this week?' },
        { kind: 'hook', from: 3, title: 'Forms are boring.', then: { at: 4.5, title: 'So just say it.' } },
        { kind: 'type', from: 6, title: 'One line is enough', text: 'dentist on friday at 3, bring the x-ray', result: { emoji: '🦷', title: 'Dentist, Friday 15:00', note: 'Bring the X-ray', tags: '#health' } },
        { kind: 'phone', from: 13, title: 'It is already on your phone', image: 'app-home.png', tap: [540, 930] },
        { kind: 'list', from: 18, title: 'Works for anything', items: ['🧾 Receipts', '🎁 Gift ideas', '🔧 Repairs', '🍝 Recipes', '📚 Books'] },
        { kind: 'duo', from: 23, title: 'Phone and web, one list', image: 'app-home.png', wide: 'web-home.png' },
        { kind: 'phone', from: 28, title: 'At night it is dark', image: 'app-dark.png' },
        { kind: 'count', from: 32, title: 'Free every day', to: 3, unit: 'smart entries' }, // Only a number that is true of the product
        { kind: 'end', from: 35, title: 'Say it.\nSnap it. Done.', small: 'Free to start' }
    ]
};
