import { FastingProtocolId } from '../types';

export interface FastingProtocolOption {
  id: FastingProtocolId;
  label: string;
  fastHours: number;
  eatHours: number;
  badge: string;
  description: string;
}

export const FASTING_PROTOCOLS: FastingProtocolOption[] = [
  {
    id: '14:10',
    label: '14:10',
    fastHours: 14,
    eatHours: 10,
    badge: 'Circadiano',
    description: 'Ideal para iniciar sin estrés: 14h de ayuno y 10h de alimentación.',
  },
  {
    id: '16:8',
    label: '16:8',
    fastHours: 16,
    eatHours: 8,
    badge: 'Recomendado',
    description: 'Estándar Leangains: optimiza sensibilidad a la insulina y quema grasa.',
  },
  {
    id: '18:6',
    label: '18:6',
    fastHours: 18,
    eatHours: 6,
    badge: 'Avanzado',
    description: 'Mayor tiempo en cetosis leve y lipólisis sostenida.',
  },
  {
    id: '20:4',
    label: '20:4',
    fastHours: 20,
    eatHours: 4,
    badge: 'Warrior',
    description: 'Ventana compacta de 4h con estímulo profundo de autofagia.',
  },
  {
    id: 'custom',
    label: 'Custom',
    fastHours: 16,
    eatHours: 8,
    badge: 'Flexible',
    description: 'Ajusta manualmente tu objetivo entre 12h y 24h según tu día.',
  },
];

export interface MetabolicStageInfo {
  id: string;
  minHours: number;
  maxHours: number | null;
  title: string;
  shortTitle: string;
  color: string;
  icon:
    | 'restaurant-outline'
    | 'trending-down-outline'
    | 'flash-outline'
    | 'flame-outline'
    | 'sparkles-outline';
  description: string;
}

export const METABOLIC_STAGES: MetabolicStageInfo[] = [
  {
    id: 'digestion',
    minHours: 0,
    maxHours: 4,
    title: '1. Digestión y Absorción',
    shortTitle: 'Digestión',
    color: '#38BDF8',
    icon: 'restaurant-outline',
    description: 'Glucemia estable mientras el cuerpo absorbe los nutrientes de la última comida.',
  },
  {
    id: 'insulin_drop',
    minHours: 4,
    maxHours: 8,
    title: '2. Descenso de Insulina',
    shortTitle: 'Insulina baja',
    color: '#818CF8',
    icon: 'trending-down-outline',
    description: 'Cae la insulina basal y el organismo comienza a movilizar glucógeno hepático.',
  },
  {
    id: 'metabolic_shift',
    minHours: 8,
    maxHours: 12,
    title: '3. Transición Metabólica',
    shortTitle: 'Transición',
    color: '#F59E0B',
    icon: 'flash-outline',
    description: 'Reservas de glucógeno en descenso; aumenta la oxidación de ácidos grasos.',
  },
  {
    id: 'ketosis_lipolysis',
    minHours: 12,
    maxHours: 16,
    title: '4. Cetosis Leve y Lipólisis',
    shortTitle: 'Quema de grasa',
    color: '#10B981',
    icon: 'flame-outline',
    description: 'Quema activa de grasa corporal como combustible principal y síntesis de cetonas.',
  },
  {
    id: 'autophagy',
    minHours: 16,
    maxHours: null,
    title: '5. Autofagia y Renovación',
    shortTitle: 'Autofagia',
    color: '#A855F7',
    icon: 'sparkles-outline',
    description: 'Reciclaje celular profundo y pico fisiológico de hormona de crecimiento.',
  },
];

/**
 * Devuelve la etapa metabólica actual, la siguiente etapa y cuántas horas faltan para alcanzarla.
 */
export function getMetabolicStage(elapsedHours: number): {
  current: MetabolicStageInfo;
  next: MetabolicStageInfo | null;
  hoursToNext: number;
} {
  const safeHours = Math.max(0, elapsedHours);
  let currentIndex = 0;

  for (let i = 0; i < METABOLIC_STAGES.length; i++) {
    const stage = METABOLIC_STAGES[i];
    if (safeHours >= stage.minHours && (stage.maxHours === null || safeHours < stage.maxHours)) {
      currentIndex = i;
      break;
    }
  }

  const current = METABOLIC_STAGES[currentIndex];
  const next = currentIndex < METABOLIC_STAGES.length - 1 ? METABOLIC_STAGES[currentIndex + 1] : null;
  const hoursToNext = next ? Math.max(0, next.minHours - safeHours) : 0;

  return { current, next, hoursToNext };
}

/**
 * Formatea milisegundos a HH:MM:SS.
 */
export function formatDurationHMS(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return [hours, minutes, seconds].map((v) => String(v).padStart(2, '0')).join(':');
}

/**
 * Formatea la hora objetivo de fin de ayuno relativa a hoy/mañana (ej. "Hoy, 14:30").
 */
export function formatTargetEndTime(startedAtIso: string, targetHours: number): string {
  const start = new Date(startedAtIso);
  const end = new Date(start.getTime() + targetHours * 3600 * 1000);
  const now = new Date();

  const isSameDay =
    end.getFullYear() === now.getFullYear() &&
    end.getMonth() === now.getMonth() &&
    end.getDate() === now.getDate();

  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  const isTomorrow =
    end.getFullYear() === tomorrow.getFullYear() &&
    end.getMonth() === tomorrow.getMonth() &&
    end.getDate() === tomorrow.getDate();

  const timeStr = end.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (isSameDay) return `Hoy, ${timeStr}`;
  if (isTomorrow) return `Mañana, ${timeStr}`;
  return `${end.getDate()}/${end.getMonth() + 1}, ${timeStr}`;
}
