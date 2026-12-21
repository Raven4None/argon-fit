import { Ionicons } from '@expo/vector-icons';
import { ClassicSportType } from '../types';

export type SportCategoryId =
  | 'team'
  | 'racket'
  | 'combat'
  | 'cardio'
  | 'gym'
  | 'water'
  | 'outdoor';

export const SPORT_CATEGORIES: Array<{
  id: SportCategoryId | 'all';
  label: string;
}> = [
  { id: 'all', label: 'Todos' },
  { id: 'team', label: 'Equipo' },
  { id: 'racket', label: 'Raqueta' },
  { id: 'combat', label: 'Combate' },
  { id: 'cardio', label: 'Cardio' },
  { id: 'gym', label: 'Gym' },
  { id: 'water', label: 'Agua' },
  { id: 'outdoor', label: 'Exterior' },
];

export interface SportCompendiumItem {
  id: string;
  name: string;
  category: SportCategoryId;
  classicSportType: ClassicSportType;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  compendiumCode: string;
  mets: { low: number; moderate: number; high: number };
  keywords: string[];
  supportsSoccerFormat?: boolean;
  supportsDistance?: boolean;
  supportsSwimLaps?: boolean;
  note?: string;
}

/**
 * Catálogo offline basado en el 2024 Adult Compendium of Physical Activities
 * (Herrmann et al., 2024 — pacompendium.com).
 * 100% libre de API keys y apto para uso comercial.
 */
export const SPORTS_COMPENDIUM: SportCompendiumItem[] = [
  {
    id: 'soccer',
    name: 'Fútbol',
    category: 'team',
    classicSportType: 'soccer',
    icon: 'football',
    color: '#10B981',
    compendiumCode: '15605',
    mets: { low: 6.5, moderate: 7.8, high: 9.5 },
    keywords: ['futbol', 'soccer', 'picado', 'cancha', 'partido'],
    supportsSoccerFormat: true,
    note: 'Ajustado por formato 5v5/7v7/8v8/11v11 (Compendium 15605/15610).',
  },
  {
    id: 'futsal',
    name: 'Futsal / Fútbol 5',
    category: 'team',
    classicSportType: 'soccer',
    icon: 'football-outline',
    color: '#34D399',
    compendiumCode: '15195',
    mets: { low: 6.0, moderate: 7.8, high: 9.0 },
    keywords: ['futsal', 'futbol 5', 'indoor', 'papi futbol', 'cancha chica'],
  },
  {
    id: 'running',
    name: 'Correr / Running',
    category: 'cardio',
    classicSportType: 'running',
    icon: 'walk',
    color: '#F59E0B',
    compendiumCode: '12050',
    mets: { low: 7.0, moderate: 9.8, high: 12.8 },
    keywords: ['correr', 'running', 'trotar', 'jogging', 'maraton', 'sprint', 'trail'],
    supportsDistance: true,
  },
  {
    id: 'swimming',
    name: 'Natación',
    category: 'water',
    classicSportType: 'swimming',
    icon: 'water',
    color: '#38BDF8',
    compendiumCode: '18240',
    mets: { low: 5.8, moderate: 8.3, high: 10.3 },
    keywords: ['natacion', 'nadar', 'pileta', 'piscina', 'crol', 'pecho', 'espalda'],
    supportsSwimLaps: true,
  },
  {
    id: 'walking',
    name: 'Caminata',
    category: 'cardio',
    classicSportType: 'walking',
    icon: 'footsteps',
    color: '#A855F7',
    compendiumCode: '17200',
    mets: { low: 2.8, moderate: 4.3, high: 5.5 },
    keywords: ['caminar', 'caminata', 'walking', 'paseo', 'pasos'],
    supportsDistance: true,
  },
  {
    id: 'cycling_road',
    name: 'Ciclismo / Ruta',
    category: 'cardio',
    classicSportType: 'cycling',
    icon: 'bicycle',
    color: '#22D3EE',
    compendiumCode: '01040',
    mets: { low: 5.8, moderate: 8.0, high: 10.8 },
    keywords: ['bici', 'bicicleta', 'ciclismo', 'ruta', 'cycling', 'bike'],
    supportsDistance: true,
  },
  {
    id: 'spinning',
    name: 'Bicicleta Fija / Spinning',
    category: 'cardio',
    classicSportType: 'cycling',
    icon: 'bicycle-outline',
    color: '#06B6D4',
    compendiumCode: '02013',
    mets: { low: 4.8, moderate: 7.0, high: 10.5 },
    keywords: ['spinning', 'bici fija', 'estatica', 'indoor cycling', 'rodillo'],
  },
  {
    id: 'mtb',
    name: 'Mountain Bike / MTB',
    category: 'outdoor',
    classicSportType: 'cycling',
    icon: 'bicycle',
    color: '#0EA5E9',
    compendiumCode: '01009',
    mets: { low: 6.8, moderate: 8.5, high: 12.0 },
    keywords: ['mtb', 'mountain bike', 'montana', 'bmx', 'cerro'],
    supportsDistance: true,
  },
  {
    id: 'basketball',
    name: 'Básquet',
    category: 'team',
    classicSportType: 'team',
    icon: 'basketball',
    color: '#FB923C',
    compendiumCode: '15040',
    mets: { low: 5.0, moderate: 6.5, high: 8.0 },
    keywords: ['basquet', 'baloncesto', 'basketball', 'aro'],
  },
  {
    id: 'tennis',
    name: 'Tenis',
    category: 'racket',
    classicSportType: 'racket',
    icon: 'tennisball',
    color: '#A3E635',
    compendiumCode: '15690',
    mets: { low: 4.5, moderate: 6.8, high: 8.0 },
    keywords: ['tenis', 'tennis', 'singles', 'dobles', 'raqueta'],
  },
  {
    id: 'padel',
    name: 'Pádel',
    category: 'racket',
    classicSportType: 'racket',
    icon: 'tennisball-outline',
    color: '#84CC16',
    compendiumCode: 'Ref. raqueta',
    mets: { low: 5.0, moderate: 6.5, high: 7.8 },
    keywords: ['padel', 'paddle', 'pala', 'raqueta'],
    note: 'Estimado de referencia entre tenis dobles y squash suave.',
  },
  {
    id: 'badminton',
    name: 'Bádminton',
    category: 'racket',
    classicSportType: 'racket',
    icon: 'tennisball-outline',
    color: '#BEF264',
    compendiumCode: '15025',
    mets: { low: 4.5, moderate: 5.5, high: 9.0 },
    keywords: ['badminton', 'pluma', 'raqueta'],
  },
  {
    id: 'squash',
    name: 'Squash',
    category: 'racket',
    classicSportType: 'racket',
    icon: 'flame-outline',
    color: '#FACC15',
    compendiumCode: '15652',
    mets: { low: 7.0, moderate: 9.5, high: 12.0 },
    keywords: ['squash', 'racquetball', 'fronton', 'raqueta'],
  },
  {
    id: 'table_tennis',
    name: 'Ping-Pong / Tenis de Mesa',
    category: 'racket',
    classicSportType: 'racket',
    icon: 'disc-outline',
    color: '#4ADE80',
    compendiumCode: '15660',
    mets: { low: 3.0, moderate: 4.0, high: 5.5 },
    keywords: ['ping pong', 'pingpong', 'tenis de mesa', 'table tennis'],
  },
  {
    id: 'boxing',
    name: 'Boxeo',
    category: 'combat',
    classicSportType: 'combat',
    icon: 'fitness',
    color: '#EF4444',
    compendiumCode: '15110',
    mets: { low: 5.8, moderate: 7.8, high: 10.8 },
    keywords: ['boxeo', 'boxing', 'bolsa', 'saco', 'sparring', 'guantes'],
  },
  {
    id: 'martial_arts',
    name: 'Artes Marciales / MMA / Kickboxing',
    category: 'combat',
    classicSportType: 'combat',
    icon: 'flash',
    color: '#F87171',
    compendiumCode: '15430',
    mets: { low: 5.3, moderate: 7.8, high: 10.3 },
    keywords: [
      'mma',
      'kickboxing',
      'muay thai',
      'judo',
      'jiu jitsu',
      'bjj',
      'karate',
      'taekwondo',
      'artes marciales',
    ],
  },
  {
    id: 'rugby',
    name: 'Rugby',
    category: 'team',
    classicSportType: 'team',
    icon: 'american-football',
    color: '#14B8A6',
    compendiumCode: '15560',
    mets: { low: 6.3, moderate: 7.5, high: 8.3 },
    keywords: ['rugby', 'touch rugby', 'scrum'],
  },
  {
    id: 'volleyball',
    name: 'Vóley Indoor',
    category: 'team',
    classicSportType: 'team',
    icon: 'baseball-outline',
    color: '#60A5FA',
    compendiumCode: '15711',
    mets: { low: 3.0, moderate: 4.0, high: 6.0 },
    keywords: ['voley', 'voleibol', 'volleyball', 'indoor'],
  },
  {
    id: 'beach_volleyball',
    name: 'Beach Vóley',
    category: 'team',
    classicSportType: 'team',
    icon: 'sunny-outline',
    color: '#FBBF24',
    compendiumCode: '15725',
    mets: { low: 5.5, moderate: 7.0, high: 8.0 },
    keywords: ['beach voley', 'voley playa', 'arena', 'volleyball'],
  },
  {
    id: 'handball',
    name: 'Handball',
    category: 'team',
    classicSportType: 'team',
    icon: 'hand-left-outline',
    color: '#38BDF8',
    compendiumCode: '15320',
    mets: { low: 6.0, moderate: 8.0, high: 10.0 },
    keywords: ['handball', 'balonmano'],
  },
  {
    id: 'hockey',
    name: 'Hockey',
    category: 'team',
    classicSportType: 'team',
    icon: 'shield-outline',
    color: '#818CF8',
    compendiumCode: '15350',
    mets: { low: 6.0, moderate: 7.8, high: 9.5 },
    keywords: ['hockey', 'cesped', 'hielo', 'palo'],
  },
  {
    id: 'weights',
    name: 'Musculación / Pesas',
    category: 'gym',
    classicSportType: 'weights',
    icon: 'barbell',
    color: '#38BDF8',
    compendiumCode: '02054',
    mets: { low: 3.5, moderate: 5.0, high: 6.0 },
    keywords: ['pesas', 'gimnasio', 'gym', 'musculacion', 'fuerza', 'hierros'],
  },
  {
    id: 'calisthenics',
    name: 'Calistenia / Peso Corporal',
    category: 'gym',
    classicSportType: 'weights',
    icon: 'body',
    color: '#10B981',
    compendiumCode: '02030',
    mets: { low: 3.8, moderate: 5.5, high: 8.0 },
    keywords: ['calistenia', 'peso corporal', 'dominadas', 'flexiones', 'barras'],
  },
  {
    id: 'hiit_crossfit',
    name: 'HIIT / CrossFit / Funcional',
    category: 'gym',
    classicSportType: 'weights',
    icon: 'flame',
    color: '#F97316',
    compendiumCode: '02040',
    mets: { low: 6.5, moderate: 8.5, high: 10.5 },
    keywords: ['hiit', 'crossfit', 'funcional', 'circuito', 'tabata', 'burpees'],
  },
  {
    id: 'jump_rope',
    name: 'Saltar la Soga',
    category: 'cardio',
    classicSportType: 'other',
    icon: 'pulse',
    color: '#EC4899',
    compendiumCode: '15550',
    mets: { low: 8.8, moderate: 11.0, high: 12.3 },
    keywords: ['soga', 'cuerda', 'comba', 'jump rope', 'saltar'],
  },
  {
    id: 'rowing',
    name: 'Remo Ergómetro',
    category: 'gym',
    classicSportType: 'other',
    icon: 'analytics-outline',
    color: '#0EA5E9',
    compendiumCode: '02072',
    mets: { low: 4.8, moderate: 7.0, high: 10.5 },
    keywords: ['remo', 'ergometro', 'rowing', 'concept2', 'maquina de remo'],
  },
  {
    id: 'elliptical',
    name: 'Elíptico',
    category: 'gym',
    classicSportType: 'other',
    icon: 'trending-up-outline',
    color: '#818CF8',
    compendiumCode: '02048',
    mets: { low: 4.5, moderate: 5.5, high: 7.5 },
    keywords: ['eliptico', 'eliptica', 'elliptical', 'cardio'],
  },
  {
    id: 'stair_climber',
    name: 'Escaladora / Subir Escaleras',
    category: 'gym',
    classicSportType: 'other',
    icon: 'stats-chart-outline',
    color: '#FB7185',
    compendiumCode: '02065',
    mets: { low: 5.0, moderate: 7.0, high: 9.0 },
    keywords: ['escaladora', 'escaleras', 'stair', 'stepper'],
  },
  {
    id: 'yoga',
    name: 'Yoga / Movilidad',
    category: 'gym',
    classicSportType: 'other',
    icon: 'leaf-outline',
    color: '#34D399',
    compendiumCode: '02150',
    mets: { low: 2.3, moderate: 3.0, high: 4.0 },
    keywords: ['yoga', 'movilidad', 'stretching', 'estiramiento', 'elongacion'],
  },
  {
    id: 'pilates',
    name: 'Pilates',
    category: 'gym',
    classicSportType: 'other',
    icon: 'body-outline',
    color: '#C084FC',
    compendiumCode: '02105',
    mets: { low: 2.8, moderate: 3.5, high: 4.5 },
    keywords: ['pilates', 'reformer', 'core'],
  },
  {
    id: 'hiking',
    name: 'Senderismo / Trekking',
    category: 'outdoor',
    classicSportType: 'walking',
    icon: 'trail-sign-outline',
    color: '#10B981',
    compendiumCode: '17080',
    mets: { low: 5.3, moderate: 6.5, high: 7.8 },
    keywords: ['senderismo', 'trekking', 'hiking', 'montana', 'cerro', 'camino'],
    supportsDistance: true,
  },
  {
    id: 'climbing',
    name: 'Escalada / Boulder',
    category: 'outdoor',
    classicSportType: 'other',
    icon: 'arrow-up-circle-outline',
    color: '#F59E0B',
    compendiumCode: '15535',
    mets: { low: 5.8, moderate: 7.0, high: 8.0 },
    keywords: ['escalada', 'boulder', 'climbing', 'palestra', 'roca'],
  },
  {
    id: 'skating_roller',
    name: 'Patinaje / Roller / Skate',
    category: 'outdoor',
    classicSportType: 'other',
    icon: 'speedometer-outline',
    color: '#A78BFA',
    compendiumCode: '15591',
    mets: { low: 5.0, moderate: 7.0, high: 9.8 },
    keywords: ['patinaje', 'roller', 'patin', 'skate', 'skateboard'],
  },
  {
    id: 'skiing_snowboard',
    name: 'Esquí / Snowboard',
    category: 'outdoor',
    classicSportType: 'other',
    icon: 'snow-outline',
    color: '#7DD3FC',
    compendiumCode: '19160',
    mets: { low: 4.3, moderate: 6.8, high: 9.0 },
    keywords: ['esqui', 'ski', 'snowboard', 'nieve', 'montana'],
  },
  {
    id: 'dance_zumba',
    name: 'Baile / Zumba / Aeróbico',
    category: 'cardio',
    classicSportType: 'other',
    icon: 'musical-notes-outline',
    color: '#F472B6',
    compendiumCode: '03015',
    mets: { low: 4.5, moderate: 6.5, high: 7.8 },
    keywords: ['baile', 'zumba', 'danza', 'aerobico', 'salsa', 'hip hop'],
  },
  {
    id: 'golf',
    name: 'Golf caminando',
    category: 'outdoor',
    classicSportType: 'other',
    icon: 'golf-outline',
    color: '#4ADE80',
    compendiumCode: '15255',
    mets: { low: 3.5, moderate: 4.3, high: 4.8 },
    keywords: ['golf', 'palos', 'cancha'],
  },
  {
    id: 'surf_paddle',
    name: 'Surf / Paddleboard SUP / Kayak',
    category: 'water',
    classicSportType: 'swimming',
    icon: 'boat-outline',
    color: '#38BDF8',
    compendiumCode: '18360',
    mets: { low: 3.0, moderate: 5.0, high: 6.5 },
    keywords: ['surf', 'sup', 'paddleboard', 'kayak', 'remar', 'agua'],
  },
  {
    id: 'vr_active_gaming',
    name: 'Juegos Activos / VR Fitness',
    category: 'cardio',
    classicSportType: 'other',
    icon: 'game-controller-outline',
    color: '#A855F7',
    compendiumCode: '22010',
    mets: { low: 3.8, moderate: 5.5, high: 7.2 },
    keywords: ['vr', 'virtual reality', 'beat saber', 'ring fit', 'juegos activos'],
  },
];

export const QUICK_SPORT_IDS = ['soccer', 'running', 'swimming', 'walking'];

function normalizeSearchText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function getSportById(id: string): SportCompendiumItem | undefined {
  return SPORTS_COMPENDIUM.find((s) => s.id === id);
}

export function searchSportsCompendium(
  query: string,
  category: SportCategoryId | 'all' = 'all'
): SportCompendiumItem[] {
  const normalizedQuery = normalizeSearchText(query);
  return SPORTS_COMPENDIUM.filter((item) => {
    if (category !== 'all' && item.category !== category) {
      return false;
    }
    if (!normalizedQuery) return true;
    const haystack = [
      item.name,
      item.compendiumCode,
      ...item.keywords,
    ]
      .map(normalizeSearchText)
      .join(' ');
    return haystack.includes(normalizedQuery);
  });
}
