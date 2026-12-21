import {
  ActivityLevel,
  CalorieGoalOptionId,
  ClassicSportType,
  DailyHealthMetrics,
  FoodEntry,
  GoalType,
  SexType,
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
    title: 'Pérdida Moderada (Sostenible)',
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
    title: 'Pérdida Acelerada (Intensa)',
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
    title: 'Volumen Moderado (Limpio)',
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
    title: 'Volumen Acelerado (Hipercalórico)',
    shortTitle: 'Volumen +18%',
    badge: 'Alto Gasto • +18%',
    pctDelta: 0.18,
    proteinPerKg: 1.9,
    weeklyRateDesc: '~0.5% de tu peso/sem • Para ectomorfos o alto volumen deportivo',
    scienceNote: 'Superávit mayor recomendado si te cuesta subir o entrenas doble.',
  },
};

export const CALORIE_GOAL_ORDER: CalorieGoalOptionId[] = [
  'maintenance',
  'loss_moderate',
  'gain_lean',
  'loss_aggressive',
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

export interface SportCalorieEstimateResult {
  calories: number;
  metUsed: number;
  method: 'keytel_hr' | 'compendium_net_met';
}

const COMPENDIUM_MET_TABLE: Record<
  ClassicSportType,
  Record<'low' | 'moderate' | 'high', number>
> = {
  running: { low: 7.0, moderate: 9.8, high: 12.8 },
  swimming: { low: 5.8, moderate: 8.3, high: 10.3 },
  walking: { low: 2.8, moderate: 4.3, high: 5.5 },
  soccer: { low: 6.5, moderate: 7.8, high: 9.5 },
  weights: { low: 3.5, moderate: 5.0, high: 6.0 },
  cycling: { low: 5.8, moderate: 8.0, high: 10.8 },
  racket: { low: 4.5, moderate: 6.5, high: 8.0 },
  combat: { low: 5.5, moderate: 7.8, high: 10.5 },
  team: { low: 5.0, moderate: 6.5, high: 8.3 },
  other: { low: 3.5, moderate: 5.5, high: 7.5 },
};

/**
 * Estima calorías activas netas de deporte usando:
 * - Ecuación de Keytel et al. (2005) menos reposo cuando hay frecuencia cardíaca real (>= 95 bpm).
 * - 2024 Adult Compendium of Physical Activities (MET neto = MET - 1.0) cuando no hay pulso.
 * Incluye ajuste de peso efectivo en pesos elevados o con % de grasa corporal conocido.
 */
export function estimateSportCaloriesDetailed(params: {
  sportType: ClassicSportType;
  durationMinutes: number;
  weightKg: number;
  intensity: 'low' | 'moderate' | 'high';
  avgHeartRate?: number;
  age?: number;
  sex?: SexType;
  bodyFatPct?: number;
  metOverride?: number;
  soccerFormat?: '5v5' | '7v7' | '8v8' | '11v11';
}): SportCalorieEstimateResult {
  const {
    sportType,
    durationMinutes,
    weightKg,
    intensity,
    avgHeartRate,
    age = 30,
    sex = 'male',
    bodyFatPct,
    metOverride,
    soccerFormat,
  } = params;

  const safeMinutes = Math.max(0, durationMinutes);
  let baseMet = metOverride ?? COMPENDIUM_MET_TABLE[sportType][intensity];

  if (sportType === 'soccer' && !metOverride && soccerFormat) {
    if (soccerFormat === '5v5') {
      baseMet = intensity === 'low' ? 6.0 : intensity === 'moderate' ? 7.8 : 8.8;
    } else if (soccerFormat === '7v7' || soccerFormat === '8v8') {
      baseMet = intensity === 'low' ? 6.5 : intensity === 'moderate' ? 7.8 : 9.0;
    } else {
      baseMet = intensity === 'low' ? 6.5 : intensity === 'moderate' ? 8.0 : 9.5;
    }
  }

  const safeWeight = Math.max(30, weightKg);
  let effectiveWeightKg = safeWeight;
  if (typeof bodyFatPct === 'number' && bodyFatPct >= 4 && bodyFatPct <= 60) {
    const leanRatio = 1 - bodyFatPct / 100;
    effectiveWeightKg =
      safeWeight * Math.min(1.05, Math.max(0.68, 0.45 + 0.6875 * leanRatio));
  } else if (safeWeight > 105) {
    effectiveWeightKg = 105 + (safeWeight - 105) * 0.65;
  }

  // Modo A: Keytel et al. (2005) menos gasto en reposo (calorías activas netas)
  if (avgHeartRate && avgHeartRate >= 95) {
    const hr = Math.min(210, Math.max(95, avgHeartRate));
    const safeAge = Math.max(14, age);
    const grossPerMin =
      sex === 'female'
        ? (-20.4022 + 0.4472 * hr - 0.1263 * effectiveWeightKg + 0.074 * safeAge) / 4.184
        : (-55.0969 + 0.6309 * hr + 0.1988 * effectiveWeightKg + 0.2017 * safeAge) / 4.184;
    const restPerMin = (3.5 * effectiveWeightKg) / 200;
    const calories = Math.round(Math.max(2.0, grossPerMin - restPerMin) * safeMinutes);
    return { calories, metUsed: baseMet, method: 'keytel_hr' };
  }

  // Modo B: Compendium 2024 MET neto (evita doble conteo con TMB)
  const netMet = Math.max(1.0, baseMet - 1.0);
  const calories = Math.round(((netMet * 3.5 * effectiveWeightKg) / 200) * safeMinutes);
  return { calories, metUsed: baseMet, method: 'compendium_net_met' };
}

/**
 * Wrapper compatible con la firma histórica (devuelve únicamente kcal enteras).
 */
export function estimateSportCalories(params: {
  sportType: ClassicSportType;
  durationMinutes: number;
  weightKg: number;
  intensity: 'low' | 'moderate' | 'high';
  avgHeartRate?: number;
  age?: number;
  sex?: SexType;
  bodyFatPct?: number;
  metOverride?: number;
  soccerFormat?: '5v5' | '7v7' | '8v8' | '11v11';
}): number {
  return estimateSportCaloriesDetailed(params).calories;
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
