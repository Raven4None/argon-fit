import { Platform, Vibration } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  BreathingModeId,
  BreathingPhaseKind,
  DailyHealthMetrics,
  FoodEntry,
  HungerReason,
} from '../types';
import { COLORS } from '../theme/tokens';

export interface BreathingPhase {
  kind: BreathingPhaseKind;
  label: string;
  seconds: number;
}

export interface BreathingProtocol {
  id: BreathingModeId;
  title: string;
  shortLabel: string;
  cadenceLabel: string;
  color: string;
  icon: keyof typeof Ionicons.glyphMap;
  defaultDurationSec: number;
  description: string;
  phases: BreathingPhase[];
}

export const BREATHING_PROTOCOLS: Record<BreathingModeId, BreathingProtocol> = {
  recovery: {
    id: 'recovery',
    title: 'Recuperación entre Series',
    shortLabel: 'Recuperación',
    cadenceLabel: '4-6',
    color: COLORS.info,
    icon: 'fitness-outline',
    defaultDurationSec: 60,
    description:
      'Exhalación prolongada para activar el tono vagal y bajar pulsaciones más rápido entre series intensas.',
    phases: [
      { kind: 'inhale', label: 'Inhala profundo', seconds: 4 },
      { kind: 'exhale', label: 'Exhala lento', seconds: 6 },
    ],
  },
  fasting_craving: {
    id: 'fasting_craving',
    title: 'Control de Antojos en Ayuno',
    shortLabel: 'SOS Ayuno',
    cadenceLabel: '4-4-4-4',
    color: COLORS.primary,
    icon: 'leaf-outline',
    defaultDurationSec: 120,
    description:
      'Respiración cuadrada (Box Breathing) para atravesar picos de grelina y ansiedad sin romper tu ventana.',
    phases: [
      { kind: 'inhale', label: 'Inhala nasal', seconds: 4 },
      { kind: 'hold', label: 'Sostén suave', seconds: 4 },
      { kind: 'exhale', label: 'Exhala lento', seconds: 4 },
      { kind: 'pause', label: 'Pausa en vacío', seconds: 4 },
    ],
  },
  pre_sleep: {
    id: 'pre_sleep',
    title: 'Relajación Pre-Sueño',
    shortLabel: 'Pre-Sueño',
    cadenceLabel: '4-7-8',
    color: COLORS.purple,
    icon: 'moon-outline',
    defaultDurationSec: 180,
    description:
      'Desacelera el sistema nervioso simpático antes de dormir para mejorar sueño profundo y recuperación muscular.',
    phases: [
      { kind: 'inhale', label: 'Inhala nasal', seconds: 4 },
      { kind: 'hold', label: 'Retén el aire', seconds: 7 },
      { kind: 'exhale', label: 'Exhala continuo', seconds: 8 },
    ],
  },
  pre_workout_focus: {
    id: 'pre_workout_focus',
    title: 'Foco Mental Pre-Entreno',
    shortLabel: 'Foco Pre',
    cadenceLabel: '3-2-3',
    color: COLORS.warning,
    icon: 'flash-outline',
    defaultDurationSec: 180,
    description:
      'Sesión breve de 3 minutos para despejar distracciones y entrar enfocado antes de entrenar o jugar.',
    phases: [
      { kind: 'inhale', label: 'Inhala firme', seconds: 3 },
      { kind: 'hold', label: 'Fija el foco', seconds: 2 },
      { kind: 'exhale', label: 'Exhala claro', seconds: 3 },
    ],
  },
  post_workout_reset: {
    id: 'post_workout_reset',
    title: 'Descompresión Post-Entreno',
    shortLabel: 'Reset Post',
    cadenceLabel: '4-2-6',
    color: COLORS.indigo,
    icon: 'body-outline',
    defaultDurationSec: 300,
    description:
      'Baja el cortisol después del esfuerzo físico y facilita el cambio a estado de recuperación y síntesis.',
    phases: [
      { kind: 'inhale', label: 'Inhala amplio', seconds: 4 },
      { kind: 'hold', label: 'Asienta el pecho', seconds: 2 },
      { kind: 'exhale', label: 'Suelta tensión', seconds: 6 },
    ],
  },
};

export const BREATHING_MODE_ORDER: BreathingModeId[] = [
  'recovery',
  'fasting_craving',
  'pre_sleep',
  'pre_workout_focus',
  'post_workout_reset',
];

export const HUNGER_REASON_META: Record<
  HungerReason,
  {
    label: string;
    shortLabel: string;
    color: string;
    icon: keyof typeof Ionicons.glyphMap;
  }
> = {
  physical: {
    label: 'Hambre física real',
    shortLabel: 'Física',
    color: COLORS.primary,
    icon: 'nutrition-outline',
  },
  post_workout: {
    label: 'Recuperación post-entreno',
    shortLabel: 'Post-entreno',
    color: COLORS.info,
    icon: 'barbell-outline',
  },
  stress_craving: {
    label: 'Estrés / Antojo emocional',
    shortLabel: 'Estrés/Antojo',
    color: COLORS.warning,
    icon: 'pulse-outline',
  },
  social_routine: {
    label: 'Rutina o encuentro social',
    shortLabel: 'Rutina/Social',
    color: COLORS.indigo,
    icon: 'people-outline',
  },
};

interface HapticsLikeModule {
  impactAsync: (style: unknown) => Promise<void>;
  selectionAsync: () => Promise<void>;
  notificationAsync: (type: unknown) => Promise<void>;
  ImpactFeedbackStyle: { Light: unknown; Medium: unknown; Soft?: unknown };
  NotificationFeedbackType: { Success: unknown };
}

function loadHapticsSafe(): HapticsLikeModule | null {
  if (Platform.OS === 'web') return null;
  try {
    const dynamicRequire: (name: string) => unknown = eval('require');
    return dynamicRequire('expo-haptics') as HapticsLikeModule;
  } catch {
    return null;
  }
}

/**
 * Dispara feedback háptico suave sincronizado con cada fase respiratoria.
 */
export function triggerBreathingHaptic(
  kind: BreathingPhaseKind | 'complete',
  enabled: boolean
): void {
  if (!enabled || Platform.OS === 'web') return;
  const haptics = loadHapticsSafe();
  if (!haptics) {
    Vibration.vibrate(kind === 'complete' ? 120 : 35);
    return;
  }

  try {
    if (kind === 'inhale') {
      void haptics.impactAsync(haptics.ImpactFeedbackStyle.Light);
    } else if (kind === 'hold') {
      void haptics.selectionAsync();
    } else if (kind === 'exhale') {
      void haptics.impactAsync(haptics.ImpactFeedbackStyle.Medium);
    } else if (kind === 'pause') {
      void haptics.impactAsync(
        haptics.ImpactFeedbackStyle.Soft ?? haptics.ImpactFeedbackStyle.Light
      );
    } else if (kind === 'complete') {
      void haptics.notificationAsync(haptics.NotificationFeedbackType.Success);
    }
  } catch {
    Vibration.vibrate(35);
  }
}

export interface RecoveryReadinessAssessment {
  hasWatchData: boolean;
  score: number | null; // 0..100 cuando hay datos reales del reloj
  statusLabel: 'Óptima' | 'Moderada' | 'Carga Alta / Estrés' | 'Sin datos del reloj';
  accentColor: string;
  recommendationTitle: string;
  recommendationBody: string;
  suggestedBreathingMode: BreathingModeId;
  shouldEaseTraining: boolean;
  sleepHoursUsed: number | null;
  restingHrUsed: number | null;
}

/**
 * Evalúa recuperación y carga de estrés únicamente con datos reales del reloj o sueño.
 * Si no hay datos sincronizados aún, no inventa valores mockup.
 */
export function assessRecoveryAndStress(
  todayMetrics: DailyHealthMetrics,
  recentFoods: FoodEntry[],
  todayMindfulnessMinutes: number
): RecoveryReadinessAssessment {
  const sleepHours =
    typeof todayMetrics.sleepHours === 'number' ? todayMetrics.sleepHours : null;
  const restingHr =
    typeof todayMetrics.restingHeartRate === 'number'
      ? todayMetrics.restingHeartRate
      : typeof todayMetrics.latestHeartRate === 'number'
      ? todayMetrics.latestHeartRate
      : null;

  const hasWatchData = sleepHours !== null || restingHr !== null;

  if (!hasWatchData) {
    return {
      hasWatchData: false,
      score: null,
      statusLabel: 'Sin datos del reloj',
      accentColor: COLORS.textMuted,
      recommendationTitle: 'Conecta tu Amazfit vía Zepp / Health Connect para ver recuperación',
      recommendationBody:
        'Aún no recibimos horas de sueño ni pulsaciones de hoy. Puedes usar igualmente cualquiera de las sesiones de respiración guiada.',
      suggestedBreathingMode: 'pre_workout_focus',
      shouldEaseTraining: false,
      sleepHoursUsed: null,
      restingHrUsed: null,
    };
  }

  const stressMealsRecent = recentFoods.filter(
    (f) => f.hungerReason === 'stress_craving'
  ).length;

  let score = 82;
  if (sleepHours !== null) {
    if (sleepHours < 6.0) score -= 24;
    else if (sleepHours < 7.0) score -= 12;
    else if (sleepHours >= 7.8) score += 8;
  }

  if (restingHr !== null) {
    if (restingHr >= 66) score -= 20;
    else if (restingHr >= 61) score -= 10;
    else if (restingHr <= 56) score += 6;
  }

  score -= Math.min(18, stressMealsRecent * 6);
  score += Math.min(10, Math.round(todayMindfulnessMinutes * 1.5));
  score = Math.max(25, Math.min(99, score));

  if (
    score < 62 ||
    (sleepHours !== null && sleepHours < 6.5) ||
    (restingHr !== null && restingHr >= 64)
  ) {
    return {
      hasWatchData: true,
      score,
      statusLabel: 'Carga Alta / Estrés',
      accentColor: COLORS.warning,
      recommendationTitle: 'Prioriza descompresión de 5-10 min antes de entrenar al fallo',
      recommendationBody: `Sueño (${
        sleepHours !== null ? `${sleepHours.toFixed(1)}h` : '--'
      }) o FC reposo (${
        restingHr !== null ? `${restingHr} bpm` : '--'
      }) sugieren fatiga acumulada. Haz movilidad suave y respiración 4-2-6 o 4-7-8.`,
      suggestedBreathingMode: 'post_workout_reset',
      shouldEaseTraining: true,
      sleepHoursUsed: sleepHours,
      restingHrUsed: restingHr,
    };
  }

  if (score < 78) {
    return {
      hasWatchData: true,
      score,
      statusLabel: 'Moderada',
      accentColor: COLORS.info,
      recommendationTitle: 'Buen margen: usa respiración 4-6 entre series pesadas',
      recommendationBody:
        'Tu recuperación es estable. Activa el pacer 4-6 en el Rest Timer para controlar pulsaciones y evitar fatiga simpática.',
      suggestedBreathingMode: 'recovery',
      shouldEaseTraining: false,
      sleepHoursUsed: sleepHours,
      restingHrUsed: restingHr,
    };
  }

  return {
    hasWatchData: true,
    score,
    statusLabel: 'Óptima',
    accentColor: COLORS.primary,
    recommendationTitle: 'Recuperación alta: ideal para sobrecarga progresiva o partido intenso',
    recommendationBody:
      'Tu descanso y pulso están equilibrados. Haz 3 minutos de foco pre-entreno para rendir al máximo.',
    suggestedBreathingMode: 'pre_workout_focus',
    shouldEaseTraining: false,
    sleepHoursUsed: sleepHours,
    restingHrUsed: restingHr,
  };
}

/**
 * Cruza calorías consumidas según motivo consciente (física/post-entreno vs estrés/antojo).
 */
export function buildMindfulEatingStats(foods: FoodEntry[]) {
  const checkedFoods = foods.filter((f) => f.hungerReason !== undefined);
  const stressFoods = foods.filter((f) => f.hungerReason === 'stress_craving');
  const physicalFoods = foods.filter(
    (f) => f.hungerReason === 'physical' || f.hungerReason === 'post_workout'
  );
  const socialFoods = foods.filter((f) => f.hungerReason === 'social_routine');

  const stressCalories = stressFoods.reduce((sum, f) => sum + f.calories, 0);
  const physicalCalories = physicalFoods.reduce((sum, f) => sum + f.calories, 0);
  const socialCalories = socialFoods.reduce((sum, f) => sum + f.calories, 0);

  const satietyEntries = foods.filter((f) => typeof f.satietyScore === 'number');
  const avgSatiety =
    satietyEntries.length > 0
      ? Number(
          (
            satietyEntries.reduce((sum, f) => sum + (f.satietyScore || 0), 0) /
            satietyEntries.length
          ).toFixed(1)
        )
      : null;

  return {
    totalCheckedCount: checkedFoods.length,
    stressCount: stressFoods.length,
    stressCalories,
    physicalCalories,
    socialCalories,
    avgSatiety,
  };
}
