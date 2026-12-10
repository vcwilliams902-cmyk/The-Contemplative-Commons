export type ZoneId =
  | 'threshold'
  | 'oculus'
  | 'gathering'
  | 'study'
  | 'library'
  | 'hearth';

export interface TourStop {
  id: ZoneId;
  label: string;
  subtitle: string;
  position: [number, number, number];
  lookAt: [number, number, number];
}

export interface BookEntry {
  title: string;
  author: string;
  year: string;
  note: string;
}

export interface InspectableItem {
  id: string;
  kind: 'library' | 'architecture';
  zone: ZoneId;
  title: string;
  kicker: string;
  summary: string;
  architecturalNote: string;
  acousticProfile: string;
  books?: BookEntry[];
  /** World-space position of the hotspot beacon / proxy center */
  position: [number, number, number];
}

/**
 * Core architectural dimensions (in meters, Y-up right-handed coordinates).
 * Rotunda center sits at (0, 0, 0).
 * Entry vestibule opens at South (+Z, angle = +PI/2).
 * Adjacent Hearth wing opens at East (+X, angle = 0).
 */
export const ARCH = {
  eyeHeight: 1.65,
  rotundaRadius: 16.0,
  wallHeight: 7.6,
  domeApexY: 14.2,
  oculusRadius: 3.3,
  pendulumPitRadius: 2.35,
  gatheringInnerRadius: 4.1,
  gatheringOuterRadius: 6.2,
  studyRingRadius: 9.8,
  libraryInnerRadius: 13.8,
  // Adjacent Hearth & Kitchen Wing extending along +X
  hearthStartX: 15.0,
  hearthEndX: 29.0,
  hearthHalfWidthZ: 5.4,
  hearthCeilingY: 5.4,
  archwayHalfWidthZ: 2.45,
} as const;

export const ZONE_LABELS: Record<ZoneId, { name: string; acoustics: string }> = {
  threshold: {
    name: 'Entry Vestibule',
    acoustics: 'Acoustic Baffle · Quiet Transition',
  },
  oculus: {
    name: 'Oculus & Cosmic Anchor',
    acoustics: 'Live Dome Resonance · 2.4 s Decay',
  },
  gathering: {
    name: 'Inner Gathering Ring',
    acoustics: 'Balanced Collective Voice · Level Floor',
  },
  study: {
    name: 'The Study Commons',
    acoustics: 'Soft Timber Absorption · Focused Co-Regulation',
  },
  library: {
    name: 'The Living Library',
    acoustics: 'Shelved Perimeter Hush · Reading Alcoves',
  },
  hearth: {
    name: 'Adjacent Commons & Hearth',
    acoustics: 'Isolated Social Wing · Tea & Conversation',
  },
};

export function getZoneAt(x: number, z: number): ZoneId {
  if (x > ARCH.hearthStartX - 0.3) {
    return 'hearth';
  }
  const r = Math.hypot(x, z);
  if (z > 13.2 && Math.abs(x) < 3.2) {
    return 'threshold';
  }
  if (r < 3.6) return 'oculus';
  if (r < 7.6) return 'gathering';
  if (r < 12.2) return 'study';
  return 'library';
}

export const TOUR_STOPS: TourStop[] = [
  {
    id: 'threshold',
    label: 'Threshold',
    subtitle: 'Stepping in from the vestibule toward the sunlit oculus',
    position: [0, ARCH.eyeHeight, 14.2],
    lookAt: [0, 3.6, 0],
  },
  {
    id: 'oculus',
    label: 'Oculus & Pendulum',
    subtitle: 'Foucault pendulum tracing Earth’s rotation beneath the open sky',
    position: [-3.4, ARCH.eyeHeight, 3.1],
    lookAt: [0, 2.2, 0],
  },
  {
    id: 'gathering',
    label: 'Gathering Ring',
    subtitle: 'Egalitarian wool cushions and curved oak benches on a single level',
    position: [5.4, ARCH.eyeHeight, 5.2],
    lookAt: [-1.5, 1.8, -1.5],
  },
  {
    id: 'study',
    label: 'Study Commons',
    subtitle: 'Warm cedar tables, brass task lamps, and quiet everyday presence',
    position: [-8.6, ARCH.eyeHeight, 6.2],
    lookAt: [-10.0, 1.2, -1.8],
  },
  {
    id: 'library',
    label: 'Living Library',
    subtitle: 'Floor-to-ceiling perimeter shelves framing hushed reading alcoves',
    position: [-12.6, ARCH.eyeHeight, -5.0],
    lookAt: [-14.8, 2.1, -6.2],
  },
  {
    id: 'hearth',
    label: 'Adjacent Hearth',
    subtitle: 'Sunlit kitchen and communal table for tea, meals, and mutual aid',
    position: [17.8, ARCH.eyeHeight, 2.2],
    lookAt: [23.6, 1.35, -0.4],
  },
];

/**
 * Six Living Library discipline alcoves arranged around the outer perimeter,
 * plus four architectural blueprint inspection stations.
 */
export const INSPECTABLES: InspectableItem[] = [
  // --- Living Library Alcoves (placed cleanly between threshold (+Z) and hearth (+X)) ---
  {
    id: 'lib-cosmology',
    kind: 'library',
    zone: 'library',
    title: 'Cosmology & Physics',
    kicker: 'Living Library · Northwest Alcove',
    summary:
      'Works tracing deep time, orbital mechanics, and the physical laws that give rise to conscious observers—framing scientific inquiry as a practice of awe rather than mastery.',
    architecturalNote:
      'Recessed white-oak shelving reaches 6.8 meters along the rammed-earth perimeter, dampening stray reflections while framing a wool-upholstered reading nook.',
    acousticProfile: 'Deep book-mass absorption (NRC 0.72)',
    position: [-10.8, 1.9, -10.4],
    books: [
      {
        title: 'Cosmos',
        author: 'Carl Sagan',
        year: '1980',
        note: 'Scientific literacy held with poetic humility.',
      },
      {
        title: 'Seven Brief Lessons on Physics',
        author: 'Carlo Rovelli',
        year: '2014',
        note: 'Relativity, quanta, and our place in the fabric of time.',
      },
      {
        title: 'The End of Everything (Astrophysically Speaking)',
        author: 'Katie Mack',
        year: '2020',
        note: 'Facing cosmic impermanence with curiosity and wonder.',
      },
      {
        title: 'The Varieties of Scientific Experience',
        author: 'Carl Sagan (ed. Ann Druyan)',
        year: '2006',
        note: 'Gifford Lectures bridging empirical rigor and reverence.',
      },
    ],
  },
  {
    id: 'lib-mysticism',
    kind: 'library',
    zone: 'library',
    title: 'Mysticism & Contemplation',
    kicker: 'Living Library · North Alcove',
    summary:
      'Contemplative traditions studied without demanding doctrinal assent—holding Quaker silence, Zen attention, Sufi poetry, and apophatic wonder in shared dialogue.',
    architecturalNote:
      'Directly opposite the entry vestibule so a visitor’s sightline runs through the Foucault pendulum straight to the North reading bay.',
    acousticProfile: 'Slatted cedar baffles above eye level',
    position: [0.0, 1.9, -14.8],
    books: [
      {
        title: 'Zen Mind, Beginner’s Mind',
        author: 'Shunryu Suzuki',
        year: '1970',
        note: 'The open posture of not-knowing as daily practice.',
      },
      {
        title: 'The Cloud of Unknowing',
        author: 'Anonymous (14th c.)',
        year: 'c. 1375',
        note: 'Apophatic contemplation beyond conceptual certainty.',
      },
      {
        title: 'Tao Te Ching',
        author: 'Laozi (trans. Ursula K. Le Guin)',
        year: '1997',
        note: 'A luminous, grounded rendering of stillness and flow.',
      },
      {
        title: 'A Testament of Devotion',
        author: 'Thomas R. Kelly',
        year: '1941',
        note: 'Quaker reflections on inward quiet and communal care.',
      },
    ],
  },
  {
    id: 'lib-poetry',
    kind: 'library',
    zone: 'library',
    title: 'Poetry & Attention',
    kicker: 'Living Library · Northeast Alcove',
    summary:
      'Lyric voices that slow perception to the pace of breath, weather, and ordinary domestic grace—bridging the silent library and the neighboring Hearth.',
    architecturalNote:
      'Positioned beside the acoustic timber bulkhead separating the quiet hall from the warm social life of the Hearth kitchen.',
    acousticProfile: 'Warm plaster return + wool drapery',
    position: [10.4, 1.9, -10.6],
    books: [
      {
        title: 'Devotions',
        author: 'Mary Oliver',
        year: '2017',
        note: 'Attention as the beginning of devotion.',
      },
      {
        title: 'Letters to a Young Poet',
        author: 'Rainer Maria Rilke',
        year: '1929',
        note: 'Living the questions patiently without forcing answers.',
      },
      {
        title: 'Selected Poems',
        author: 'Wisława Szymborska',
        year: '1995',
        note: 'Astonishment, irony, and tenderness toward small facts.',
      },
      {
        title: 'The Essential Rumi',
        author: 'Jalal al-Din Rumi',
        year: '1995',
        note: 'Ecstatic longing translated into hospitable verse.',
      },
    ],
  },
  {
    id: 'lib-philosophy',
    kind: 'library',
    zone: 'library',
    title: 'Philosophy & Epistemic Humility',
    kicker: 'Living Library · West Alcove',
    summary:
      'Skepticism, pragmatism, phenomenology, and ethics—exploring how human beings build meaning, dignity, and solidarity without requiring absolute certainty.',
    architecturalNote:
      'Soft indirect bounce light from the curved dome washes across the western rammed-earth piers during morning hours.',
    acousticProfile: 'Curved timber bay shielding the study ring',
    position: [-14.8, 1.9, 0.0],
    books: [
      {
        title: 'The Complete Essays',
        author: 'Michel de Montaigne',
        year: '1580',
        note: '“Que sais-je?” — What do I know?',
      },
      {
        title: 'Meditations',
        author: 'Marcus Aurelius',
        year: 'c. 175',
        note: 'Private morning reminders of finitude and civic duty.',
      },
      {
        title: 'The Varieties of Religious Experience',
        author: 'William James',
        year: '1902',
        note: 'Empirical curiosity toward human spiritual states.',
      },
      {
        title: 'At the Existentialist Café',
        author: 'Sarah Bakewell',
        year: '2016',
        note: 'Lived freedom, ambiguity, and phenomenology.',
      },
    ],
  },
  {
    id: 'lib-psychology',
    kind: 'library',
    zone: 'library',
    title: 'Psychology & Co-Regulation',
    kicker: 'Living Library · Southwest Alcove',
    summary:
      'Human nervous systems, grief, attachment, and shared stillness—grounding why calm, non-transactional third places restore individual and civic health.',
    architecturalNote:
      'Flanks the southern threshold with low oak reading benches where visitors pause before entering the study tables.',
    acousticProfile: 'Hushed vestibule flank · Wool seating',
    position: [-10.4, 1.9, 10.6],
    books: [
      {
        title: 'Man’s Search for Meaning',
        author: 'Viktor E. Frankl',
        year: '1946',
        note: 'Responsiveness to life’s questions in every season.',
      },
      {
        title: 'Awe: The New Science of Everyday Wonder',
        author: 'Dacher Keltner',
        year: '2023',
        note: 'How collective wonder quiets the self and deepens kindness.',
      },
      {
        title: 'The Body Keeps the Score',
        author: 'Bessel van der Kolk',
        year: '2014',
        note: 'Breath, rhythm, and safe communal presence.',
      },
      {
        title: 'Bittersweet',
        author: 'Susan Cain',
        year: '2022',
        note: 'Longing and sorrow as portals to connection.',
      },
    ],
  },
  {
    id: 'lib-ecology',
    kind: 'library',
    zone: 'library',
    title: 'Natural History & Ecology',
    kicker: 'Living Library · Southeast Alcove',
    summary:
      'Field guides, forest reciprocity, and watershed stewardship—anchoring reverence directly in the living biosphere right outside these rammed-earth walls.',
    architecturalNote:
      'Sits along the quiet corridor linking the South vestibule and the East Hearth doorway, adorned with clay vessels and botanical specimens.',
    acousticProfile: 'Transition alcove near Hearth portal',
    position: [10.4, 1.9, 10.6],
    books: [
      {
        title: 'Braiding Sweetgrass',
        author: 'Robin Wall Kimmerer',
        year: '2013',
        note: 'Reciprocity between botanical science and gratitude.',
      },
      {
        title: 'A Sand County Almanac',
        author: 'Aldo Leopold',
        year: '1949',
        note: 'A land ethic rooted in close seasonal observation.',
      },
      {
        title: 'The Overstory',
        author: 'Richard Powers',
        year: '2018',
        note: 'Slow arboreal time reshaping human perspective.',
      },
      {
        title: 'Entangled Life',
        author: 'Merlin Sheldrake',
        year: '2020',
        note: 'Mycelial networks challenging solitary notions of self.',
      },
    ],
  },

  // --- Architectural & Spatial Blueprint Stations ---
  {
    id: 'arch-pendulum',
    kind: 'architecture',
    zone: 'oculus',
    title: 'The Oculus & Foucault Pendulum',
    kicker: 'Centerpiece · Cosmic Anchor',
    summary:
      'A 6.6-meter circular oculus opens directly to the sky while a brushed-brass Foucault pendulum hangs 12.6 meters from the timber compression ring. As hours pass, the floor beneath visibly turns with Earth’s rotation.',
    architecturalNote:
      'Instead of an altar or pulpit, the center holds an empirical instrument—reminding every visitor that we stand together on a rotating planet under a shared sky.',
    acousticProfile: 'Focused overhead dome bloom · Ideal for resonant group humming',
    position: [0, 1.35, 0],
  },
  {
    id: 'arch-gathering',
    kind: 'architecture',
    zone: 'gathering',
    title: 'The Inner Gathering Ring',
    kicker: 'Concentric Ring 01 · Egalitarian Seating',
    summary:
      'Two concentric rings of woven wool floor cushions, low cedar meditation benches, and curved Quaker-style oak seating surround the pendulum on an unbroken level floor.',
    architecturalNote:
      'No raised stage or privileged front row exists. Facilitators, speakers, and quiet listeners sit eye-to-eye for breathwork, shared silence, mantra, and open dialogue.',
    acousticProfile: 'Clear spoken intelligibility across the 12 m circle',
    position: [0, 0.85, 5.1],
  },
  {
    id: 'arch-study',
    kind: 'architecture',
    zone: 'study',
    title: 'The Study Commons',
    kicker: 'Concentric Ring 02 · Everyday Third Space',
    summary:
      'Curved unfinished cedar reading tables follow the rotunda’s arc, each outfitted with warm brass-and-linen task lamps and recessed power strips for unhurried reading, journaling, and quiet work.',
    architecturalNote:
      'Zero purchase is required to linger all day. Neighbors work side by side in peaceful co-regulation, warmed by natural wood grain and gentle dusk lighting.',
    acousticProfile: 'Warm timber diffusion · Low ambient voice floor',
    position: [-9.8, 1.25, 0.0],
  },
  {
    id: 'arch-hearth',
    kind: 'architecture',
    zone: 'hearth',
    title: 'Adjacent Commons & Hearth',
    kicker: 'East Wing · Tea, Meals & Mutual Aid',
    summary:
      'Separated from the hushed rotunda by a thick rammed-earth acoustic baffle archway, the sunlit Hearth invites conversation, brewing tea, shared potluck meals, and neighborhood mutual aid.',
    architecturalNote:
      'High clerestory windows wash the long communal oak table in daylight while shelves hold ceramic mugs, loose-leaf tea jars, and community pantry provisions.',
    acousticProfile: 'Warm conversational liveliness · Acoustically decoupled from hall',
    position: [22.4, 1.35, 0.0],
  },
];
