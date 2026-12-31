// Every word of the first adventure. Plain data: src/quest/adventure.js decides when a line is shown.
//
// A talk is a list of boxes. One string is one box, at most 150 characters, so that it fits on two lines.
// A question is { ask, say }: what the player can say, and the boxes that answer it.
// A comment says when a line is for something special.

export const SPEAKERS = {
  tallow: 'Tallow', gate: 'Behind the gate',
  latch: 'Latch', sorrel: 'Sorrel', pip: 'Pip', marrow: 'Marrow', reed: 'Reed', eider: 'Eider', fen: 'Fen', bracken: 'Bracken', // in the lake castle
};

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
    'The first night, the cold ones came up my stairs and took them. Carried them like eggs.',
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
        bridge: ['The bridge is the near one. You can see it from here on a clear day. They dropped theirs in the water, and they won’t wet their feet to get it back.'],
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
    plenty: { ask: 'They say there’s plenty of soup.', say: ['Do they.', 'Well. I didn’t feel I’d earned any.'] }, // instead of `soup`, after a talk with Marrow
  },
  leave: { ask: 'Just warming my hands.', say: ['That’s what it’s for.'] },
};

/** On top of the tower, once the light has rolled over the valley. The parts of the talk follow each other as in `order`. */
export const END = {
  stairs: 'Eighty-two steps.', // a voice from the stairs; nothing stops for it
  order: ['arrive', 'turn', 'confess', 'letter', 'thanks'],
  arrive: ['I came along behind you. One of them gave me an arm on the stairs. I took it.', 'Look at their hands. That was never hitting. That’s what you do at a fire.'],
  turn: ['You were the fire.', 'Thirty years I kept that light, and I never once asked who it was for.'],
  confess: ['I’d better tell you. It didn’t go out. I didn’t light it.'],
  asked: ['You asked me why it went out. It didn’t. I didn’t light it.'], // instead of `confess`, if the player did ask
  letter: [
    'One letter, in thirty years. It shone in somebody’s bedroom, and could I turn it down.',
    'So one night I left it. To see if anybody would notice.',
    'Well. They noticed.',
  ],
  thanks: ['Thank you, by the way. There. It’s not hard to say.'],
  // Afterwards, one at a time, in turn.
  later: [
    'That small one keeps watching how I do it. I may get a night off yet.',
    'They’ve opened the gate at the lake. I can see it from here. They must be sick of soup.',
    'They don’t say much. I’ve had worse company. I’ve been worse company.',
    'I expect I’ll get a letter about this. Somebody’s bedroom.',
    'I could have just asked people, you know. It never crossed my mind.',
  ],
  pockets: 'You’ve got everybody’s pocketstones. They’ll want those back in January.', // with all of them
  struck: 'That’s enough of that.', // the player strikes one that sits
};

/** At the shut gate of the lake castle. When the talk is over, it opens. */
export const GATE = {
  first: ['Stone or person?'],
  answers: [
    { ask: 'Person.', say: ['That’s what a stone would say.'] },
    { ask: 'Stone.', say: ['Well. At least you’re honest.'] },
  ],
  again: 'You again.', // instead of the question, if the player did not hear them out the last time
  // What follows in the end, and with a summerstone `carrying` instead of `hand`.
  hand: ['Put your hand on the wood. Flat.', 'It’s warm. It’s a person. Move the wardrobe. No, the other wardrobe.'],
  carrying: ['You’re very warm. I can feel it through the wood.', 'They follow you about, don’t they. Well, come in quick. Move the wardrobe. No, the other wardrobe.'],
};

/**
 * The people in the yard of the lake castle, while the light is out (`dark`) and once it burns again (`lit`): `first` once, and
 * after that `again`, one at a time, in turn. `warm` comes once in between, if the player carries a summerstone.
 */
export const YARD = {
  // Keeps the gate.
  latch: {
    dark: {
      first: ['Mind the wardrobes. One for every night it’s been dark. That’s eleven.', 'I ask everybody. Stone or person. You’d be surprised how many have to think.'],
      unmet: ['If it’s about the light, you want Tallow. South end, by the campfire. You’ll see the smoke.'], // next, if the player has not met Tallow
      again: [
        'There’s sixty of us. The others are in the hall, asleep. Days we sleep. Nights we listen.',
        'They come and lean on the gate at night. They don’t push. They just lean.',
        'Nobody goes out until the light’s back. You can. You were never properly in.',
        'We run out of wardrobes on Thursday.',
      ],
    },
    lit: {
      first: ['Stone or person? Oh, never mind.', 'There’s a small one asleep just inside. Pip put a hat on it.'],
      again: [
        'Eleven wardrobes out again. They went in a lot easier.',
        'I slept with the gate open. I kept getting up to look at it.',
        'Fen is in the palace, counting who can go home. Three families came back already.',
      ],
    },
    struck: 'I let you in. Remember that.',
  },
  // Has lent the gate a wardrobe.
  sorrel: {
    dark: {
      first: ['The green one’s mine. They said, just for the one night.', 'That was eleven nights ago. My coat’s still in it.'],
      again: ['One of the wardrobes is snoring. We can’t work out which.', 'It’s a good wardrobe. It’s holding up half the gate.'],
    },
    lit: {
      first: ['I’ve got my wardrobe back. There’s somebody asleep in it.', 'I don’t like to wake them. It’s been a long eleven nights.'],
      again: ['They turned over this morning. We’re all very hopeful.', 'I still haven’t got my coat.'],
    },
    struck: 'Not the green one.',
  },
  // A child.
  pip: {
    dark: {
      first: ['There’s a crack in the gate, down where I am. There’s a small one out there. It waved at me.', 'I waved back. I got sent in.'],
      warm: ['You’re warm. Can I stand next to you?'],
      again: ['My mitten went out under the gate. In the morning it was back. Somebody had folded it.', 'I’ve counted them. There’s forty-one. Some of them might be rocks.'],
    },
    lit: {
      first: ['It came in. The small one. It sat down by the gate and went to sleep.', 'I put my hat on it. It’s only a lend.'],
      again: ['I’m not cold. I’ve got hair.', 'It snores. You have to put your ear right on it.'],
    },
    struck: 'I’m a person. I’ve got a hat.',
  },
  // Cooks. A bowl of soup warms the player right through.
  marrow: {
    dark: {
      first: ['You’ll have some soup.'],
      answers: [
        { ask: 'Please.', say: ['It’s leek. It was leek yesterday.'] },
        { ask: 'No, thank you.', say: ['It wasn’t a question.'] },
      ],
      tallow: ['Tallow wouldn’t come in with us. Said there wasn’t enough soup.', 'There’s plenty of soup.'], // once, if the player has met Tallow
      warm: ['Stand there a minute. No, nearer the pot.', 'There. It’s never come to the boil that fast.'],
      again: ['Sixty people, one pot and one spoon. We’re getting to know each other.', 'You’ll have some more. It’s still leek.'],
    },
    lit: {
      first: ['I took a bowl out to the one by the gate. It didn’t eat it. It held it.'],
      again: ['There’s still soup.', 'I’m thinking of parsnips.'],
    },
    struck: 'Not near the pot.',
  },
  // Fishes.
  reed: {
    dark: {
      first: ['They won’t touch the lake. I rowed right past them, the first night.', 'They stood along the shore with their arms up. I waved.'],
      again: ['If it goes badly out there, get your feet wet. They can’t stand it.', 'Fish soup, I said. Marrow said, whose pot is it.'],
    },
    lit: {
      first: ['The boat goes back in the water tomorrow. Nineteen people want the seat at the front.'],
      again: ['One of them came down to the landing this morning. It looked at the boat. We both decided against it.', 'I’m still the only one who wants fish.'],
    },
    struck: 'Mind the boat.',
  },
  // Is old, and had a bedroom that the light shone into.
  eider: {
    dark: {
      first: ['It used to shine right in at my window, that light. Every night for thirty years.', 'I wrote a letter about it once.'],
      again: ['I asked for it to be turned down a bit. I never asked for it to be turned off.', 'I’ve not slept since it went out.'],
    },
    lit: {
      first: ['I’ve written another letter. It says thank you.', 'It took four goes. The first three were about the window.'],
      again: ['I’ve left the curtains open.', 'I slept like a stone.'],
    },
    struck: 'I shall write a letter about that.',
  },
  // Keeps count of rooms and blankets in the palace.
  fen: {
    dark: {
      first: [
        'Sixty-one people and forty-two blankets. Somebody always ends up with a curtain.',
        'I put the quiet ones in the big hall and kept the back room for Eider. Eider prefers the bench.',
      ],
      again: [
        'We brought two tables out of the room behind me. Now nobody remembers where the spoons went.',
        'The fire in here draws better than the one in the yard, only you don’t get any soup.',
      ],
    },
    lit: {
      first: [
        'Look at the light coming off the water through that window. Eider had this room in the old days.',
        'Three families set out for home an hour ago and came straight back. The tower light doesn’t reach the deep hollows.',
      ],
      answers: [
        {
          ask: 'Where are they?',
          say: [
            'Behind the near castle, down in the river hollow by the ruined hall, and out under the north crags.',
            'Big cold ones with flat arms, still walking where the light can’t see them. Put them to sleep and come back.',
          ],
        },
        {
          ask: 'Let them stay another night.',
          say: ['Forty-two blankets to fold, and three of them smell of leek. Ask me when you’re ready to go out.'],
        },
      ],
      again: [
        'Forty-two blankets to fold, and three of them smell of leek.',
        'I’m leaving the fire in. Stone walls hold the damp.',
      ],
    },
    struck: 'Mind the slate. I’ve just added that up.',
  },
  // Minds the hall fire while the others sleep.
  bracken: {
    dark: {
      first: [
        'Tread softly past the back. Half of them only got off to sleep an hour ago.',
        'I keep the hearth up so the draught from the yard doesn’t wake them.',
      ],
      warm: ['Don’t stand too close to the pallets with that. They’ll think it’s June and kick the blankets off.'],
      again: [
        'Eleven nights on stone flags. Even with straw under you, you learn every crack by heart.',
        'One of the little ones outside came to the back door last night. Looked at the fire and sat down.',
      ],
    },
    lit: {
      first: ['Half the hall is up already, rolling their beds. The other half won’t budge till noon.'],
      again: [
        'You can feel the stone under your boots warming up again. Right through the soles.',
        'I’m going home to my own bed, and I’m sleeping for a week.',
      ],
    },
    struck: 'Quiet. People are trying to sleep.',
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
    'Even the wind off the water feels mild. You can take a harder knock now.',
    'Even the high pass wind cannot get through your coat. You can take a harder knock now.',
    'Nothing in either valley chills your hands now. You can take a harder knock now.',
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
  lake: { label: 'Lake castle', line: 'The gate is barred. You can smell soup.', open: 'The gate is wide open. You can smell soup.' }, // `open` once the light burns
  ruins: { label: 'The ruined hall', line: 'No roof. The best window in the valley.' },
  waterfall: { label: 'The waterfall', line: 'The stones are bigger here.' },
  high: { label: 'High castle', line: 'Nobody lives here now. Somebody is feeding the fires.' },
  tower: { label: 'The light tower', line: 'Eighty-two steps.' },
  peak: { label: 'The peak', line: 'The last place the sun leaves.' },
  tarn: { label: 'The high tarn', line: 'Cold water, above the tree line.' },
  arch: { label: 'The pass arch', line: 'Half the wind stops in the vault.' },
  watch: { label: 'Watch castle', line: 'Thick stone walls above the cold water.' },
  ring: { label: 'The standing stones', line: 'Old quarry blocks, upright in a ring.' },
};

/** At the campfire, once Tallow is up on the tower. */
export const EMPTY_CAMP = 'Nobody here. One stone, asleep, close to the fire.';

/** Beside a fire: the question, what the player can say, and a line for the time of day at which they get `up` again. */
export const REST = {
  ask: 'You could stay here for a while.',
  until: { morning: 'Until the morning.', afternoon: 'Until the afternoon.', evening: 'Until the evening.', night: 'Until night.' },
  leave: 'Not now.',
  up: {
    morning: 'Morning. You slept on a stone. The ordinary kind.',
    afternoon: 'Afternoon. You have slept right through lunch.',
    evening: 'Evening. Somebody has lit the windows by the lake.',
    night: 'Night. Fires show from a long way off now.',
  },
};

/** What the key does, as in "E  Talk", and what the compass calls things. */
export const PROMPTS = {
  talk: 'Talk',
  rest: 'Rest',
  sword: 'Take the sword',
  summerstone: 'Take the summerstone',
  set: 'Set the summerstones',
  light: 'Light the lamp',
  knock: 'Knock',
  smoke: 'Smoke',
};

/** The second task, once the tower light burns: the deep hollows out of sight of the tower. */
export const DEEP = {
  title: 'Out of sight of the tower',
  offer: {
    ask: 'Tell me about those cold hollows.',
    say: [
      'Behind the near castle, down in the river hollow by the ruined hall, and out under the north crags.',
      'Big cold ones with flat arms, still walking where the light can’t see them. Put them to sleep and come back.',
    ],
  },
  later: 'Not yet.',
  left: [
    'All three roads are still blocked. Take your time. The soup isn’t going anywhere.',
    'One hollow is quiet. Two more to go before people can take the carts out.',
    'Two roads open, one left. Half the yard has their boots on already.',
  ],
  where: {
    ask: 'Where are the rest?',
    say: {
      hollow: 'Behind the near castle, in the lee of its south-west wall, right by the road.',
      gorge: 'Down in the low river bend below the ruined hall, where the bank hides the tower.',
      crags: 'Out beyond the pass, among the standing stones under the north crags.',
    },
  },
  leave: 'I’m going.',
  settled: {
    hollow: 'The lee of the near castle is quiet. The south road lies open.',
    gorge: 'The river hollow settles. Nothing stirs below the ruined hall.',
    crags: 'The great cold stone lies still in the standing stones.',
  },
  back: 'That is the last of them. Fen will want to hear.',
  done: [
    'Word came in before you did. Two families reached the south road and saw them lying quiet behind the walls.',
    'People are packing spoons and blankets already. Eider wants the front seat in the boat.',
    'Keep the hearth warm wherever you go next. There’s always soup here if the wind turns.',
  ],
  after: [
    'Half the blankets are gone already, and nobody folded a single one.',
    'The south road is clear all the way to the ledge. Even Marrow took an afternoon off.',
  ],
  tallow: 'I saw people on the south road just now, carrying bundles. Looks like you reached the places my lamp couldn’t.',
  tasks: {
    clear: 'Put the cold ones in the deep hollows back to sleep',
    report: 'Tell Fen in the lake castle that the roads are clear',
    peace: 'The roads are clear. Go where you like.',
  },
  places: {
    hollow: 'Near castle: in the lee behind its south-west wall',
    gorge: 'The ruined hall: down in the river hollow below it',
    crags: 'Beyond the pass: among the standing stones',
  },
  marks: {
    hollow: 'Near hollow',
    gorge: 'River hollow',
    crags: 'Standing stones',
  },
  end: 'The roads home are open.',
};

/** How far another saved game has come, by its summerstones, and when its lamp is lit. Shown as "Go to the other game (...)". */
export const OTHER = {
  stones: ['no summerstones yet', 'one summerstone', 'two summerstones', 'all three summerstones'],
  lit: 'the light is burning',
  deep: 'clearing the deep hollows',
  peace: 'the roads are clear',
};

/** How it is played, a little at a time. */
export const HINTS = {
  smoke: 'Smoke, below the ledge.', // after a while on the ledge
  strike: 'Click to strike.',
  guard: 'Hold Q or the right mouse button to guard.',
  timed: 'Raise the sword at the last moment, and it reels.', // after a few plain guards
  soft: 'Hold C to tread softly past those who sleep.',
  rest: 'Look into a fire to rest beside it until evening, night or morning.', // once there is time for that
  open: 'It is hard as rock until it has struck. Then it is open.', // after blows that did nothing to the big one
  slab: 'Light blows slide off its flat arms. Strike hard, guard late, or get behind it.', // after blows slide off a slab-ward
  jump: 'Jump over the ring.',
  water: 'They will not follow you into the water.', // when it goes badly and there is water near
};
