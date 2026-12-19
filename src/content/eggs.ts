// Easter egg definitions. Data only: add entries here, then a prop in world/landmarks.ts with the same id.
// mode 'near': walk within radius. mode 'spot': look at it (within maxAngleDeg) from closer than maxDist.
export interface EggDef {
  id: string;
  name: string;
  hint: string;
  mode: 'near' | 'spot';
  radius?: number;
  maxDist?: number;
  maxAngleDeg?: number;
}

export const EGGS: EggDef[] = [
  { id: 'clock-tower', name: 'The Clock Tower', hint: 'Someone left a glowing board on the courthouse steps, west Main Street.', mode: 'near', radius: 9 },
  { id: 'phone-box', name: 'The Ringing Booth', hint: 'It only rings when nobody is close enough to answer.', mode: 'near', radius: 4 },
  { id: 'rain-bench', name: 'Rainy Day Bench', hint: 'Somebody left their umbrella. It never seems to rain here.', mode: 'near', radius: 4 },
  { id: 'alley-lurkers', name: 'Alley Lurkers', hint: 'The trash cans in the side alley are watching you.', mode: 'near', radius: 5 },
  { id: 'giant-ape', name: 'Ape on the Tower', hint: 'Something big is climbing a tower across the bay.', mode: 'spot', maxDist: 320, maxAngleDeg: 6 },
  { id: 'cow-abduction', name: 'Cow Abduction', hint: 'Something is hovering over the lighthouse island.', mode: 'spot', maxDist: 200, maxAngleDeg: 8 },
  { id: 'water-fin', name: 'Something in the Water', hint: 'That boat circling the rocky island has company.', mode: 'spot', maxDist: 110, maxAngleDeg: 10 },
  { id: 'volcano', name: 'The Volcano', hint: 'Beyond the far shore, glowing.', mode: 'spot', maxDist: 900, maxAngleDeg: 6 },
  { id: 'big-robot', name: 'The Big Robot', hint: 'Beyond the far shore, standing very still. For now.', mode: 'spot', maxDist: 700, maxAngleDeg: 6 },
  { id: 'theater', name: 'The Movie Palace', hint: 'Find out what is now showing on Main Street.', mode: 'near', radius: 12 },
  { id: 'diner', name: 'Night Owl Diner', hint: 'Open all night. Nobody remembers it closing.', mode: 'near', radius: 10 },
  { id: 'lighthouse', name: 'The Lighthouse', hint: 'Take a boat out to the island with the sweeping light.', mode: 'near', radius: 14 },
  { id: 'bridge', name: 'Halfway Across', hint: 'Cross the bridge at the east end of the bay.', mode: 'near', radius: 10 },
];
