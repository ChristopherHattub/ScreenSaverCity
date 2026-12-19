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
  { id: 'clock-tower', name: 'The Clock Tower', hint: 'Someone left a glowing board on the courthouse steps.', mode: 'near', radius: 9 },
  { id: 'phone-box', name: 'The Ringing Booth', hint: 'It only rings when nobody is close enough to answer.', mode: 'near', radius: 4 },
  { id: 'rain-bench', name: 'Rainy Day Bench', hint: 'Somebody left their umbrella. It never seems to rain here.', mode: 'near', radius: 4 },
  { id: 'alley-lurkers', name: 'Alley Lurkers', hint: 'The trash cans in the side alley are watching you.', mode: 'near', radius: 5 },
  { id: 'giant-ape', name: 'Ape on the Tower', hint: 'Look at the skyline from the waterfront.', mode: 'spot', zone: { zMax: -70 }, maxAngleDeg: 6 },
  { id: 'cow-abduction', name: 'Cow Abduction', hint: 'Something is hovering over the bay.', mode: 'spot', zone: { zMax: -70 }, maxAngleDeg: 8 },
  { id: 'water-fin', name: 'Something in the Water', hint: 'That boat in the harbor has company.', mode: 'spot', zone: { zMax: -80 }, maxAngleDeg: 10 },
  { id: 'volcano', name: 'The Volcano', hint: 'Far shore, glowing.', mode: 'spot', zone: { zMax: -70 }, maxAngleDeg: 6 },
  { id: 'big-robot', name: 'The Big Robot', hint: 'Far shore, standing very still. For now.', mode: 'spot', zone: { zMax: -70 }, maxAngleDeg: 6 },
];
