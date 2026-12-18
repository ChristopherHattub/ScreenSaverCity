// Easter egg definitions. Data only: add entries here, then a prop in world/landmarks.ts with the same id.
// mode 'near': walk within radius. mode 'spot': stand in the zone and look at it (within maxAngleDeg).
export interface EggDef {
  id: string;
  name: string;
  hint: string;
  mode: 'near' | 'spot';
  radius?: number;
  zone?: { zMax: number };
  maxAngleDeg?: number;
}

export const EGGS: EggDef[] = [
  { id: 'clock-tower', name: 'The Clock Tower', hint: 'Someone left their board on the steps at the north end.', mode: 'near', radius: 9 },
  { id: 'phone-box', name: 'Blue Phone Box', hint: 'Bigger on the inside, apparently.', mode: 'near', radius: 4 },
  { id: 'rain-bench', name: 'Rainy Day Bench', hint: 'An umbrella and a bench. Life is like a box of...', mode: 'near', radius: 4 },
  { id: 'alley-lurkers', name: 'Alley Lurkers', hint: 'Check the trash cans in the side alley. Cowabunga?', mode: 'near', radius: 5 },
  { id: 'giant-ape', name: 'Ape on the Tower', hint: 'Look at the skyline from the waterfront.', mode: 'spot', zone: { zMax: -70 }, maxAngleDeg: 6 },
  { id: 'cow-abduction', name: 'Cow Abduction', hint: 'Something is hovering over the bay.', mode: 'spot', zone: { zMax: -70 }, maxAngleDeg: 8 },
  { id: 'water-fin', name: 'Something in the Water', hint: "You're gonna need a bigger seawall.", mode: 'spot', zone: { zMax: -80 }, maxAngleDeg: 10 },
  { id: 'volcano', name: 'The Volcano', hint: 'Far shore, glowing.', mode: 'spot', zone: { zMax: -70 }, maxAngleDeg: 6 },
  { id: 'big-robot', name: 'The Big Robot', hint: 'Far shore, standing very still. For now.', mode: 'spot', zone: { zMax: -70 }, maxAngleDeg: 6 },
];
