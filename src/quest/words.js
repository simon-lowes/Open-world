// Every word of the first adventure. Plain data: src/quest/adventure.js decides when a line is shown.
//
// A talk is a list of boxes. One string is one box, at most 150 characters, so that it fits on two lines.
// A question is { ask, say }: what the player can say, and the boxes that answer it.
// A comment says when a line is for something special.

export const SPEAKERS = { tallow: 'Tallow', gate: 'Behind the gate' };

/** The first talk: one line of `open`, then `before`, the sword, a practice fight, `after`, and the questions. */
export const MEETING = {
  open: {
    plain: 'Mind the stone. It’s asleep.',
    been: 'You went the long way round. Most people stop at the first fire they see. Mind the stone, it’s asleep.', // has reached another place first
  },
  before: [
    'I keep the light up there, on the high castle. Kept. It went out eleven nights ago.',
    'Turns out it did more than shine. It kept every loose stone in this valley warm, right to the middle. The sun only does the outside.',
    'A warm stone sleeps. A cold one gets up and walks to the warmest thing it can find.',
    'So now we have stone folk, and everyone else is in the lake castle with the gate barred. They have soup. I have this fire.',
    'And it’s burning low. There, that one’s up. Take this.', // the heap beside the fire gets up; the key takes the sword
  ],
  nudge: 'Any time you like.', // the sword has not been taken after 8 seconds
  sword: 'It’s been a poker for thirty years. Blunt as a spoon. But it’s warm, and warm is all they want.',
  fight: {
    raised: 'Arms up, see. Now, while it’s thinking.', // the first time it is about to strike
    hit: 'It’s nothing personal.', // the first time it strikes the player
  },
  done: 'There. You haven’t hurt it. You’ve put it back to bed.', // when it lies down again; nothing stops for it
  after: [
    'Now. Three stones fed that light. Summerstones. A hundred summers in the sun, each of them, and it’s all still in there.',
    'The first night, the cold ones came up my stairs and took them. And my blanket.',
    'I watched them go, three warm lights across the valley. One stopped at the bridge, one at the ruined hall, one at the waterfall.',
    'Take all three up the tower at the high castle, set them in the lamp and light it.', // from here on the player knows what to do
    'The more you carry, the warmer you are, and they’ll all want some.',
    'If it gets too much, stand in the river. They can’t bear the cold. You’ll live.',
    'I’d go myself.', // the questions show with this box
  ],
  questions: {
    you: { ask: 'Why don’t you?', say: ['I did, the second night. They sat on me.', 'Four of them, till morning. They weren’t rough about it. Just heavy.'] },
    known: {
      ask: 'Did nobody know about the stones?',
      say: ['When I started, I asked what the light was for. The keeper before me said, it gets dark.', 'So I lit it. Thirty years. I never asked again.'],
    },
    why: { ask: 'Why did it go out?', say: ['It was late. I was tired.', 'The bridge is that way, past the near castle.'] },
  },
  leave: { ask: 'I’m off.', say: ['Mind how you go. It’s mostly stones out there.'] },
};

/** Back at the fire, before the light burns. By the number of summerstones: `first` once, and `again` after that. */
export const RETURN = {
  none: {
    first: ['No stones yet. Warm your hands, then.'],
    been: ['You went and you came back. That’s more than I managed. Warm your hands.'], // instead of `first`, after reaching one of the three places
    again: ['Still no stones. Still a fire.'],
  },
  one: {
    first: [
      'One. Let me hold it a minute.',
      'Thirty years I walked past these, and I never picked one up. It’s like holding a cat.',
      'Here. Take it back before I get used to it.',
    ],
    again: ['You again. Good. It was getting cold.'],
  },
  two: {
    first: ['Two. You’re warmer than the fire now.', 'Stand there a bit longer, would you.'],
    again: ['Come and stand here. No, nearer.'],
  },
  three: {
    first: ['All three. I can feel you with my eyes shut.', 'Up you go, then. I’ll come along behind. They’ll all be looking at you. Nobody will be looking at me.'],
    again: ['It’s eighty-two steps whether you go now or later.'],
  },
  // After waking at this fire, in turn.
  carried: ['They brought you back. Put you down like a tray of eggs.', 'They’ve brought you in again. I’m starting to know them by their feet.'],
  // Once, if the player had a summerstone when it happened, at this fire or another.
  kept: ['You were flat on your back with my stones in your bag, and they left them there.', 'They could have had them. I’ve been thinking about that.'],
  struck: 'I’m cold too, but I’m not one of them.', // the player strikes Tallow
  questions: {
    // Says where the stones are that are still missing, and `tower` once there are three.
    where: {
      ask: 'Where do I look?',
      say: {
        bridge: ['The bridge is the near one. You can see it from here. They dropped theirs in the water, and they won’t wet their feet to get it back.'],
        ruins: ['The ruined hall is on the long path north. They put theirs up in the big window, where the sun is. Cleverer than they look.'],
        waterfall: ['The waterfall is further on. The big one threw it behind the water, so the others couldn’t have it. Now it can’t have it either.'],
        tower: ['The high castle, at the far end. Left at the great fire, down the lane, and up.'],
      },
    },
    // One at a time, in turn.
    advice: {
      ask: 'Any advice?',
      say: [
        'Let them start. They put their arms up, and then they think about it. That’s your moment.',
        'Hold the sword up in front of you. They’ll take that instead. It’s warm too.',
        'You can always run. They’re made of stone.',
        'Pick up any pocketstones you see. People put them where the sun is. High up, mostly.',
      ],
    },
    why: { ask: 'Why did it go out?', say: ['Ask me when it’s lit.'] }, // when it has been asked before
    soup: { ask: 'Why didn’t you go with the others?', say: ['There wasn’t enough soup.'] },
    plenty: { ask: 'They say there’s plenty of soup.', say: ['Do they.', 'Well. I didn’t feel I’d earned any.'] }, // instead of `soup`, after the talk at the lake gate
  },
  leave: { ask: 'Just warming my hands.', say: ['That’s what it’s for.'] },
};

/** On top of the tower, once the light has rolled over the valley. The parts of the talk follow each other as in `order`. */
export const END = {
  stairs: 'Eighty-two steps.', // a voice from the stairs; nothing stops for it
  order: ['arrive', 'turn', 'confess', 'letter', 'blanket', 'thanks'],
  arrive: ['I came along behind you. One of them gave me an arm on the stairs. I took it.', 'Look at their hands. That was never hitting. That’s what you do at a fire.'],
  turn: ['You were the fire.', 'Thirty years I kept that light, and I never once asked who it was for.'],
  confess: ['I’d better tell you. It didn’t go out. I didn’t light it.'],
  asked: ['You asked me why it went out. It didn’t. I didn’t light it.'], // instead of `confess`, if the player did ask
  letter: [
    'One letter, in thirty years. It shone in somebody’s bedroom, and could I turn it down.',
    'So one night I left it. To see if anybody would notice.',
    'Well. They noticed.',
  ],
  blanket: ['That one has my blanket. No, leave it. It can keep it.'],
  thanks: ['Thank you, by the way. There. It’s not hard to say.'],
  // Afterwards, one at a time, in turn.
  later: [
    'That small one keeps watching how I do it. I may get a night off yet.',
    'Somebody should tell them at the lake. They must be sick of soup.',
    'They don’t say much. I’ve had worse company. I’ve been worse company.',
    'I expect I’ll get a letter about this. Somebody’s bedroom.',
    'I could have just asked people, you know. It never crossed my mind.',
  ],
  pockets: 'You’ve got everybody’s pocketstones. They’ll want those back in January.', // with all of them
  struck: 'That’s enough of that.', // the player strikes one that sits
};

/** The shut gate of the lake castle. */
export const GATE = {
  dark: {
    first: ['Stone or person?'],
    answers: [
      { ask: 'Person.', say: ['That’s what a stone would say.'] },
      { ask: 'Stone.', say: ['Well. At least you’re honest.'] },
    ],
    then: ['Nobody comes in until the light’s back.'],
    unmet: ['If it’s about the light, you want Tallow. South end, by the campfire. You’ll see the smoke.'], // next, if the player has not met Tallow
    soup: ['Tallow wouldn’t come in with us. Said there wasn’t enough soup.', 'There’s plenty of soup.'],
    again: ['Is it lit? No? Then no.'],
    carrying: ['You’re very warm. I can feel it through the wood.', 'They follow you about, don’t they. Could they follow you somewhere else?'], // once, instead of `again`, with a summerstone
  },
  lit: {
    first: [
      'Stone or person? Oh, never mind.',
      'Put your hand on the wall. It’s warm. We’ve all got our hands on it in here.',
      'We’d let you in, but we put a wardrobe against the gate every night. That’s eleven wardrobes.',
    ],
    again: ['Ten to go. They went in a lot easier.', 'Nine to go. We found somebody asleep in the last one.'],
  },
};

/** When a summerstone is taken: the line, and then `stirs` if anybody there is still up, or asleep in its warmth. */
export const TAKEN = {
  bridge: { line: 'Warm as a loaf, even down here.', stirs: 'On the bridge, heads turn.' },
  ruins: { line: 'Warm as the sill it lay on.', stirs: 'Below you, somebody is getting up.' },
  waterfall: { line: 'Still warm, after eleven nights behind cold water.', stirs: 'Outside, the biggest boulder stands up.' },
  bare: 'Too hot for bare hands.', // without the sword, which is to say before the keeper has been met
};

/** After that line, by how many the player now has: one, two, three. */
export const CARRIED = [
  'One summerstone. Your sword is warmer for it.',
  'Two summerstones. Your sword is glowing. They can feel you from further off.',
  'Three summerstones. There is nothing warmer than you in the whole valley.',
];

export const FALL = {
  down: 'You go cold.',
  // Waking: the first, second and third time, and every time after that.
  woke: [
    'You wake beside a fire. You did not walk here.',
    'The fire again. There is grit on your collar, and nothing is missing.',
    'The fire. Somebody put you down facing the warm side.',
    'The fire. They are getting good at this.',
  ],
  // From the second time on, one of these a few seconds later, in turn.
  tips: ['Stone folk will not follow you into water.', 'Arms up means it is about to land. Step back, or hold up the sword.', 'You can always run. They are made of stone.'],
};

/** The small warm pebbles. */
export const POCKETSTONES = {
  one: 'Pocketstone',
  many: 'Pocketstones',
  first: 'A pocketstone. People here leave them out in the sun in June and carry them in January.',
  // Each time they make the player tougher, in turn.
  tougher: [
    'Warm pockets. You can take a harder knock now.',
    'Warmer still. You can take a harder knock now.',
    'You rattle when you run. You can take a harder knock now.',
    'Your coat hangs lower than it did. You can take a harder knock now.',
    'Hardly any cold gets in any more. You can take a harder knock now.',
  ],
  all: 'That is all of them. You are warm right to the middle, and a lot of people are going to have cold hands in January.',
};

/** At the lamp on the tower, and on the way to it. */
export const LAMP = {
  empty: 'A lamp with three hollows in it. Somebody used to polish this every day.',
  some: 'Three hollows. It wants all three.',
  court: 'Left at the great fire, down the lane, and up.', // in the first court with three stones
  stairs: 'You are not alone on the stairs.', // when the first of them comes in below
  past: 'They walk straight past you.', // when the first of them does
};

/** On the screen when a task changes, and in the pause menu. */
export const QUEST = {
  title: 'Three hundred summers',
  before: 'There is smoke below the ledge. Somebody has a fire going.', // pause menu only, before the first talk
  tasks: {
    practice: 'Put the stone back to sleep',
    hear: 'Hear the rest from Tallow', // after the practice fight
    fetch: 'Fetch the three summerstones',
    carry: 'Take the summerstones to the light tower at the high castle',
    light: 'Light the lamp',
    lit: 'Stay by the light for a while',
    talk: 'Talk to Tallow',
    done: 'The light is burning. Go where you like.',
  },
  stones: {
    bridge: 'The bridge: in the river, beside it',
    ruins: 'The ruined hall: up in the great window',
    waterfall: 'The waterfall: behind the water',
  },
  end: 'The twelfth night will be warm.', // under the title, when the last talk is over
};

/** On first arrival: the name, and a smaller line under it. The names are those of the "Go to" list. */
export const PLACES = {
  camp: { label: 'The keeper’s fire' },
  near: { label: 'Near castle', line: 'Near to what, nobody remembers.' },
  bridge: { label: 'The bridge', line: 'Somebody has dropped something.' },
  lake: { label: 'Lake castle', line: 'The gate is barred. You can smell soup.' },
  ruins: { label: 'The ruined hall', line: 'No roof. The best window in the valley.' },
  waterfall: { label: 'The waterfall', line: 'The stones are bigger here.' },
  high: { label: 'High castle', line: 'Nobody lives here now. Somebody is feeding the fires.' },
  tower: { label: 'The light tower', line: 'Eighty-two steps.' },
  peak: { label: 'The peak', line: 'The last place the sun leaves.' },
};

/** At the campfire, once Tallow is up on the tower. */
export const EMPTY_CAMP = 'Nobody here. One stone, asleep, close to the fire.';

/** What the key does, as in "E  Talk", and what the compass calls things. */
export const PROMPTS = {
  talk: 'Talk',
  sword: 'Take the sword',
  summerstone: 'Take the summerstone',
  set: 'Set the summerstones',
  light: 'Light the lamp',
  knock: 'Knock',
  smoke: 'Smoke',
};

/** How far another saved game has come, by its summerstones, and when its lamp is lit. Shown as "Go to the other game (...)". */
export const OTHER = {
  stones: ['no summerstones yet', 'one summerstone', 'two summerstones', 'all three summerstones'],
  lit: 'the light is burning',
};

/** How it is played, a little at a time. */
export const HINTS = {
  smoke: 'Smoke, below the ledge.', // after a while on the ledge
  strike: 'Click to strike.',
  guard: 'Hold Q or the right mouse button to guard.',
  timed: 'Raise the sword at the last moment, and it reels.', // after a few plain guards
  soft: 'Hold C to tread softly past those who sleep.',
  open: 'It is hard as rock until it has struck. Then it is open.', // after blows that did nothing to the big one
  jump: 'Jump over the ring.',
  water: 'They will not follow you into the water.', // when it goes badly and there is water near
};
