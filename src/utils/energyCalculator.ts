import {
  ActivityLevel,
  CalorieGoalOptionId,
  ClassicSportType,
  DailyHealthMetrics,
  FoodEntry,
  GoalType,
  UserProfile,
  WorkoutLogEntry,
} from '../types';

export const ACTIVITY_LEVEL_META: Record<
  ActivityLevel,
  {
    multiplier: number;
    label: string;
    shortLabel: string;
    description: string;
  }
> = {
  sedentary: {
    multiplier: 1.2,
    label: 'Sedentario',
    shortLabel: 'Sedentario (1.2x)',
    description: 'Trabajo de oficina o estudio, poco movimiento diario',
  },
  light: {
    multiplier: 1.375,
    label: 'Ligero (1–3 días/sem)',
    shortLabel: 'Ligero (1.375x)',
    description: 'Caminatas suaves o entrenamiento ligero 1 a 3 veces por semana',
  },
  moderate: {
    multiplier: 1.55,
    label: 'Moderado (3–5 días/sem)',
    shortLabel: 'Moderado (1.55x)',
    description: 'Entrenamiento regular de fuerza o deporte 3 a 5 días por semana',
  },
  active: {
    multiplier: 1.725,
    label: 'Activo (6–7 días/sem)',
    shortLabel: 'Activo (1.725x)',
    description: 'Entrenamiento intenso casi todos los días',
  },
  athlete: {
    multiplier: 1.9,
    label: 'Atleta / Físico intenso',
    shortLabel: 'Atleta (1.9x)',
    description: 'Doble turno deportivo o trabajo físico exigente + entreno',
  },
};

export interface CalorieGoalOptionMeta {
  id: CalorieGoalOptionId;
  category: GoalType;
  title: string;
  shortTitle: string;
  badge: string;
  pctDelta: number;
  proteinPerKg: number;
  weeklyRateDesc: string;
  scienceNote: string;
}

export const CALORIE_GOAL_OPTIONS: Record<CalorieGoalOptionId, CalorieGoalOptionMeta> = {
  loss_moderate: {
    id: 'loss_moderate',
    category: 'deficit',
    title: 'Pérdida Sostenible (Moderada)',
    shortTitle: 'Pérdida -15%',
    badge: 'Recomendado • -15%',
    pctDelta: -0.15,
    proteinPerKg: 2.0,
    weeklyRateDesc: '~0.5% de tu peso/sem • Preserva masa muscular (Helms et al.)',
    scienceNote: 'Déficit moderado que minimiza adaptación metabólica y fatiga.',
  },
  loss_aggressive: {
    id: 'loss_aggressive',
    category: 'deficit',
    title: 'Definición Acelerada (Intensa)',
    shortTitle: 'Pérdida -25%',
    badge: 'Mini-Cut • -25%',
    pctDelta: -0.25,
    proteinPerKg: 2.2,
    weeklyRateDesc: '~0.8–1.0% de tu peso/sem • Déficit agresivo con alta proteína',
    scienceNote: 'Para fases cortas (4–8 sem) con proteína alta para proteger músculo.',
  },
  maintenance: {
    id: 'maintenance',
    category: 'maintenance',
    title: 'Mantenimiento Energético',
    shortTitle: 'Mantenimiento',
    badge: 'Equilibrio • 0%',
    pctDelta: 0,
    proteinPerKg: 1.8,
    weeklyRateDesc: 'Estabilidad de peso y recomposición corporal progresiva',
    scienceNote: 'Iguala ingesta y gasto estimado de mantenimiento diario.',
  },
  gain_lean: {
    id: 'gain_lean',
    category: 'surplus',
    title: 'Volumen Limpio (Lean Bulk)',
    shortTitle: 'Volumen +10%',
    badge: 'Recomendado • +10%',
    pctDelta: 0.1,
    proteinPerKg: 1.8,
    weeklyRateDesc: '~0.25% de tu peso/sem • Hipertrofia minimizando grasa (Garthe et al.)',
    scienceNote: 'Superávit controlado ideal para ganar músculo evitando grasa extra.',
  },
  gain_aggressive: {
    id: 'gain_aggressive',
    category: 'surplus',
    title: 'Volumen Fuerte (Hipercalórico)',
    shortTitle: 'Volumen +18%',
    badge: 'Alto Gasto • +18%',
    pctDelta: 0.18,
    proteinPerKg: 1.9,
    weeklyRateDesc: '~0.5% de tu peso/sem • Para ectomorfos o alto volumen deportivo',
    scienceNote: 'Superávit mayor recomendado si te cuesta subir o entrenas doble.',
  },
};

export const CALORIE_GOAL_ORDER: CalorieGoalOptionId[] = [
  'loss_moderate',
  'loss_aggressive',
  'maintenance',
  'gain_lean',
  'gain_aggressive',
];

export function resolveGoalOptionId(profile: Pick<UserProfile, 'goal' | 'goalOption'>): CalorieGoalOptionId {
  if (profile.goalOption && CALORIE_GOAL_OPTIONS[profile.goalOption]) {
    return profile.goalOption;
  }
  if (profile.goal === 'deficit') return 'loss_moderate';
  if (profile.goal === 'surplus') return 'gain_lean';
  return 'maintenance';
}

/**
 * Calcula la Tasa Metabólica Basal (TMB / BMR):
 * - Katch-McArdle si hay % de grasa corporal válido (4–60%)
 * - Mifflin-St Jeor (1990) por defecto
 */
export function calculateBMR(profile: UserProfile): number {
  const safeWeight = Math.max(30, profile.weightKg || 70);
  const safeHeight = Math.max(120, profile.heightCm || 170);
  const safeAge = Math.max(14, profile.age || 28);

  if (
    typeof profile.bodyFatPct === 'number' &&
    profile.bodyFatPct >= 4 &&
    profile.bodyFatPct <= 60
  ) {
    const leanMassKg = safeWeight * (1 - profile.bodyFatPct / 100);
    return Math.round(370 + 21.6 * leanMassKg);
  }

  const base = 10 * safeWeight + 6.25 * safeHeight - 5 * safeAge;
  const bmr = profile.sex === 'male' ? base + 5 : base - 161;
  return Math.round(bmr);
}

/**
 * Calorías de mantenimiento base (BMR x Factor de actividad PAL del cuestionario)
 */
export function calculateBaselineMaintenance(profile: UserProfile): number {
  const bmr = calculateBMR(profile);
  const meta = ACTIVITY_LEVEL_META[profile.activityLevel] || ACTIVITY_LEVEL_META.moderate;
  return Math.round(bmr * meta.multiplier);
}

export function calculateGoalTargetCalories(
  baselineMaintenance: number,
  profile: Pick<UserProfile, 'goal' | 'goalOption' | 'sex'>
): number {
  const optionId = resolveGoalOptionId(profile);
  const option = CALORIE_GOAL_OPTIONS[optionId];
  const rawTarget = Math.round(baselineMaintenance * (1 + option.pctDelta));
  if (option.category === 'deficit') {
    const floor = profile.sex === 'male' ? 1400 : 1200;
    return Math.max(floor, rawTarget);
  }
  return Math.max(1200, rawTarget);
}

/**
 * Calcula calorías quemadas por pasos (NEAT) evitando doble conteo con BMR
 */
export function calculateStepCalories(steps: number, weightKg: number): number {
  // ~0.04 kcal por paso para una persona de 75kg, escalado linealmente por peso
  const factor = (Math.max(30, weightKg) / 75) * 0.042;
  return Math.round(Math.max(0, steps) * factor);
}

/**
 * Calcula el Gasto Energético Total Diario (TDEE) dinámico sin doble conteo:
 * Combina el mantenimiento base del cuestionario con pasos/calorías activas y entrenamientos reales.
 */
export function calculateDynamicTDEE(
  profile: UserProfile,
  steps: number,
  workouts: WorkoutLogEntry[],
  activeCaloriesHC?: number
): {
  bmr: number;
  baselineMaintenance: number;
  neatStepsCalories: number;
  workoutCalories: number;
  bonusActiveBurn: number;
  totalBurned: number;
  dailyTargetCalories: number;
} {
  const bmr = calculateBMR(profile);
  const baselineMaintenance = calculateBaselineMaintenance(profile);
  const stepCalories =
    typeof activeCaloriesHC === 'number' && activeCaloriesHC > 0
      ? Math.round(activeCaloriesHC)
      : calculateStepCalories(steps, profile.weightKg);
  const workoutCalories = workouts.reduce((acc, w) => acc + w.caloriesBurned, 0);

  const rawTrackedBurn = Math.round(bmr * 1.15) + stepCalories + workoutCalories;
  const totalBurned = Math.max(baselineMaintenance, rawTrackedBurn);
  const bonusActiveBurn = Math.max(0, rawTrackedBurn - baselineMaintenance);
  const baseGoalCalories = calculateGoalTargetCalories(baselineMaintenance, profile);
  const dailyTargetCalories = baseGoalCalories + bonusActiveBurn;

  return {
    bmr,
    baselineMaintenance,
    neatStepsCalories: stepCalories,
    workoutCalories,
    bonusActiveBurn,
    totalBurned,
    dailyTargetCalories,
  };
}

/**
 * Calcula los objetivos diarios de macronutrientes según peso, opción calórica y meta
 */
export function calculateMacroTargets(profile: UserProfile, targetCalories: number) {
  const optionId = resolveGoalOptionId(profile);
  const option = CALORIE_GOAL_OPTIONS[optionId];
  const proteinPerKg = option.proteinPerKg;
  const proteinG = Math.round(Math.max(30, profile.weightKg) * proteinPerKg);
  const proteinCalories = proteinG * 4;

  // Grasas saludables: ~0.85g por kg
  const fatG = Math.round(Math.max(30, profile.weightKg) * 0.85);
  const fatCalories = fatG * 9;

  // El resto en carbohidratos para energía en entrenamientos/fútbol/running
  const remainingCalories = Math.max(150, targetCalories - proteinCalories - fatCalories);
  const carbsG = Math.round(remainingCalories / 4);

  return {
    proteinG,
    carbsG,
    fatG,
  };
}

/**
 * Calcula las calorías quemadas en deportes clásicos usando tablas METs oficiales (Compendium of Physical Activities)
 * ajustadas por peso, intensidad y frecuencia cardíaca opcional del Amazfit Active 2
 */
export function estimateSportCalories(params: {
  sportType: ClassicSportType;
  durationMinutes: number;
  weightKg: number;
  intensity: 'low' | 'moderate' | 'high';
  avgHeartRate?: number;
  age?: number;
}): number {
  const { sportType, durationMinutes, weightKg, intensity, avgHeartRate, age = 30 } = params;

  const metTable: Record<ClassicSportType, Record<'low' | 'moderate' | 'high', number>> = {
    running: { low: 8.0, moderate: 10.5, high: 13.5 }, // 8 km/h a 14+ km/h
    swimming: { low: 6.0, moderate: 8.3, high: 10.8 }, // Pecho recreativo a Crol intenso
    walking: { low: 3.0, moderate: 4.3, high: 5.5 }, // Paseo a caminata rápida / pendiente
    soccer: { low: 7.0, moderate: 9.0, high: 11.0 }, // Picado tranquilo a partido competitivo
    weights: { low: 3.8, moderate: 5.5, high: 7.2 }, // Musculación / Calistenia / Circuito
  };

  let met = metTable[sportType][intensity];

  // Si tenemos frecuencia cardíaca del Amazfit Active 2, refinamos el multiplicador
  if (avgHeartRate && avgHeartRate > 90) {
    const maxHr = 208 - 0.7 * age;
    const hrRatio = Math.min(1.0, Math.max(0.45, avgHeartRate / maxHr));
    const hrMultiplier = 0.75 + hrRatio * 0.45;
    met = met * hrMultiplier;
  }

  // Fórmula estándar ACSM: kcal = MET * 3.5 * pesoKg / 200 * minutos
  const kcal = ((met * 3.5 * weightKg) / 200) * durationMinutes;
  return Math.round(kcal);
}

/**
 * Formatea una fecha a YYYY-MM-DD local
 */
export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Genera el resumen semanal (últimos 7 días) y mensual (últimos 30 días)
 */
export function buildPeriodAnalytics(
  daysCount: 7 | 30,
  profile: UserProfile,
  foods: FoodEntry[],
  workouts: WorkoutLogEntry[],
  dailyMetrics: Record<string, DailyHealthMetrics>
) {
  const days: {
    date: string;
    shortLabel: string;
    consumed: number;
    burned: number;
    netBalance: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    steps: number;
    workoutMinutes: number;
  }[] = [];

  const today = new Date();
  const dayNames = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

  for (let i = daysCount - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const dateStr = getLocalDateString(d);
    const shortLabel =
      daysCount === 7 ? dayNames[d.getDay()] : `${d.getDate()}/${d.getMonth() + 1}`;

    const dayFoods = foods.filter((f) => f.date === dateStr);
    const dayWorkouts = workouts.filter((w) => w.date === dateStr);
    const metrics = dailyMetrics[dateStr] || {
      date: dateStr,
      steps: 0,
      stepCalories: 0,
      waterMl: 0,
    };

    const consumed = dayFoods.reduce((sum, f) => sum + f.calories, 0);
    const proteinG = dayFoods.reduce((sum, f) => sum + f.proteinG, 0);
    const carbsG = dayFoods.reduce((sum, f) => sum + f.carbsG, 0);
    const fatG = dayFoods.reduce((sum, f) => sum + f.fatG, 0);

    const tdee = calculateDynamicTDEE(
      profile,
      metrics.steps,
      dayWorkouts,
      metrics.activeCaloriesHealthConnect
    );
    const burned = tdee.totalBurned;
    const netBalance = consumed - burned;
    const workoutMinutes = dayWorkouts.reduce((sum, w) => sum + w.durationMinutes, 0);

    days.push({
      date: dateStr,
      shortLabel,
      consumed,
      burned,
      netBalance,
      proteinG,
      carbsG,
      fatG,
      steps: metrics.steps,
      workoutMinutes,
    });
  }

  // Filtramos días que tuvieron algún registro o pasos para promedios reales
  const loggedDays = days.filter((d) => d.consumed > 0 || d.steps > 0 || d.workoutMinutes > 0);
  const divisor = Math.max(1, loggedDays.length);

  const totalConsumed = loggedDays.reduce((s, d) => s + d.consumed, 0);
  const totalBurned = loggedDays.reduce((s, d) => s + d.burned, 0);
  const totalNet = totalConsumed - totalBurned;

  // 7700 kcal equivalen aproximadamente a 1 kg de tejido adiposo/corporal
  const estimatedWeightDeltaKg = Number((totalNet / 7700).toFixed(2));

  return {
    days,
    loggedDaysCount: loggedDays.length,
    avgConsumed: Math.round(totalConsumed / divisor),
    avgBurned: Math.round(totalBurned / divisor),
    totalNetBalance: totalNet,
    estimatedWeightDeltaKg,
    totalSteps: days.reduce((s, d) => s + d.steps, 0),
    totalWorkoutMinutes: days.reduce((s, d) => s + d.workoutMinutes, 0),
  };
}
