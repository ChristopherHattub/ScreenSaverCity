// Lore content. Data only: add notes and resident lines here without touching game code.
// Story thread 1, "The Loop": every night the city resets to dusk. Most residents don't notice. A few keep notes.

export interface NoteDef { id: string; title: string; text: string; at: [number, number]; }
export interface NpcDef {
  id: string; name: string; at: [number, number]; facing: number; tint: number;
  lines: string[];
  /** Extra lines once the player has found at least `found` secrets. */
  later?: { found: number; lines: string[] };
}

export const NOTES: NoteDef[] = [
  { id: 'note-bus', title: 'Night 1,204', at: [13, 6],
    text: 'The bus came at 9:14 again. Same driver, same joke about the weather. I laughed again. Writing it down this time so tomorrow I will know.' },
  { id: 'note-clock', title: 'On the courthouse steps', at: [-104, 24],
    text: 'The clock never reaches midnight. It gets close, the hands shiver, and then it is dusk again. I have counted. I have stopped counting.' },
  { id: 'note-keeper', title: "Keeper's log", at: [-62, -98],
    text: 'The beam does not light the water. It lights something on the other side of the sky. I think someone out there is watching us. I think they fell asleep.' },
  { id: 'note-tower', title: 'Torn poster', at: [50, -224],
    text: 'They say the big fellow on the tower was only a picture once. Then one night the city needed something to look at, and he climbed out.' },
  { id: 'note-palm', title: 'Message in a bottle', at: [60, -134],
    text: 'If you are reading this, you remember yesterday. That makes two of us. Find the others who remember. Start at the diner.' },
  { id: 'note-bridge', title: 'Scratched into the rail', at: [219, -110],
    text: 'Drove east for an hour. The road kept going and so did I, and then I was back on Main Street with a full tank. The city does not let you leave. Not yet.' },
];

export const NPCS: NpcDef[] = [
  { id: 'mags', name: 'Mags, night cook', at: [36, 24.5], facing: Math.PI, tint: 0xffb86b,
    lines: [
      'Coffee is on. Coffee is always on. That is the thing about this place.',
      'You look new. Nobody is new. Huh.',
      'If you hear the phone booth ringing, do not let it ring out. Trust me.',
    ],
    later: { found: 6, lines: [
      'You found the notes too, didn\u2019t you. I wrote one of them. Bus one. Don\u2019t tell anybody.',
      'The Captain keeps saying the lighthouse is a camera. I think he is right.',
    ] } },
  { id: 'captain', name: 'Captain Ollo', at: [-20, -14.5], facing: Math.PI, tint: 0x5ef2ff,
    lines: [
      'Speedboat\u2019s fueled. Take her out, I won\u2019t tell.',
      'Lighthouse island, palm island, the rocks. Mind the fin by the rocks. It is friendly. Mostly.',
      'Across the bay the city is taller. Nobody over there remembers making it.',
    ],
    later: { found: 9, lines: [
      'You have seen most of it now. Notice how the beam points up, not out? It is signalling the viewer.',
      'One night I sailed straight for the moon. Woke up on this pier. Same pier. Same moon.',
    ] } },
  { id: 'projectionist', name: 'The Projectionist', at: [-35, 24.5], facing: Math.PI, tint: 0xff5fd2,
    lines: [
      'Every film ever shown in this theater left something behind. A shape. A shadow. We call them echoes.',
      'Some of the echoes are friendly. Some just stand on towers looking dramatic.',
      'Collect enough of them and the city remembers a little more. Your guidebook keeps count.',
    ],
    later: { found: 12, lines: [
      'You have nearly all of them. When the last echo is found, I think the reel runs out.',
      'And then? Then we find out what happens when the screen turns back on.',
    ] } },
];
