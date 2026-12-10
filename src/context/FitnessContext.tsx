import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import {
  DailyHealthMetrics,
  FastingProtocolId,
  FastingSession,
  FastingState,
  FoodEntry,
  MealCategory,
  UserProfile,
  WorkoutLogEntry,
} from '../types';
import { FASTING_PROTOCOLS } from '../utils/fastingCalculator';
import {
  calculateStepCalories,
  getLocalDateString,
} from '../utils/energyCalculator';
import { ParsedFoodItem } from '../services/nutritionService';
import { syncWithAmazfitHealthConnect } from '../services/healthConnectService';

const STORAGE_KEY = '@argonfit_state_v1';
const SECURE_API_KEY_STORAGE = 'argonfit_gemini_api_key';

async function readSecureApiKey(): Promise<string> {
  if (Platform.OS === 'web') return '';
  try {
    return (await SecureStore.getItemAsync(SECURE_API_KEY_STORAGE)) || '';
  } catch {
    return '';
  }
}

async function writeSecureApiKey(key: string): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    if (key) {
      await SecureStore.setItemAsync(SECURE_API_KEY_STORAGE, key);
    } else {
      await SecureStore.deleteItemAsync(SECURE_API_KEY_STORAGE);
    }
  } catch {
    // Ignorar si el almacenamiento seguro no está disponible en el entorno actual
  }
}

const DEFAULT_PROFILE: UserProfile = {
  name: 'Raven',
  age: 29,
  weightKg: 78,
  heightCm: 178,
  sex: 'male',
  activityLevel: 'moderate',
  goal: 'deficit',
  targetDeficitOrSurplus: -400,
  stepGoal: 10000,
  waterGoalMl: 2500,
  geminiApiKey: '',
  amazfitConnected: true,
  lastHealthConnectSync: 'Hoy, 09:30',
};

function buildInitialSeedData() {
  const today = new Date();
  const foods: FoodEntry[] = [];
  const workouts: WorkoutLogEntry[] = [];
  const dailyMetrics: Record<string, DailyHealthMetrics> = {};

  // Poblar últimos 6 días para que el recuento semanal y mensual tenga datos ricos desde el primer uso
  const sampleDays = [
    { offset: 6, steps: 8420, kcalIn: 2150, p: 155, c: 210, f: 68, sport: 'running' as const, sportTitle: 'Running Aeróbico 5K', sportMin: 28, sportKcal: 350 },
    { offset: 5, steps: 6900, kcalIn: 2080, p: 162, c: 195, f: 64, sport: 'weights' as const, sportTitle: 'Rutina Empuje (Pecho/Hombros)', sportMin: 45, sportKcal: 290 },
    { offset: 4, steps: 11850, kcalIn: 2450, p: 168, c: 260, f: 75, sport: 'soccer' as const, sportTitle: 'Fútbol 7 con amigos (Amazfit)', sportMin: 60, sportKcal: 640 },
    { offset: 3, steps: 7300, kcalIn: 1980, p: 158, c: 180, f: 62, sport: 'swimming' as const, sportTitle: 'Natación Crol 1200m', sportMin: 40, sportKcal: 395 },
    { offset: 2, steps: 9100, kcalIn: 2120, p: 164, c: 205, f: 66, sport: 'weights' as const, sportTitle: 'Rutina Tracción (Espalda/Bíceps)', sportMin: 45, sportKcal: 305 },
    { offset: 1, steps: 10240, kcalIn: 2050, p: 160, c: 192, f: 65, sport: 'walking' as const, sportTitle: 'Caminata Rápida Recuperación', sportMin: 40, sportKcal: 210 },
  ];

  for (const s of sampleDays) {
    const d = new Date(today);
    d.setDate(today.getDate() - s.offset);
    const dateStr = getLocalDateString(d);

    dailyMetrics[dateStr] = {
      date: dateStr,
      steps: s.steps,
      stepCalories: calculateStepCalories(s.steps, 78),
      restingHeartRate: 57,
      avgHeartRate: 74,
      sleepHours: 7.5,
      waterMl: 2250,
    };

    foods.push({
      id: `seed-food-${s.offset}`,
      date: dateStr,
      timestamp: '13:30',
      name: 'Registro Nutricional del Día',
      portionDesc: 'Desayuno, Almuerzo y Cena',
      calories: s.kcalIn,
      proteinG: s.p,
      carbsG: s.c,
      fatG: s.f,
      mealCategory: 'lunch',
      source: 'quick',
    });

    workouts.push({
      id: `seed-workout-${s.offset}`,
      date: dateStr,
      timestamp: '19:00',
      title: s.sportTitle,
      sportType: s.sport,
      durationMinutes: s.sportMin,
      caloriesBurned: s.sportKcal,
      avgHeartRate: s.sport === 'soccer' ? 156 : 138,
      intensity: s.sport === 'soccer' ? 'high' : 'moderate',
      source: 'amazfit_health_connect',
    });
  }

  const todayStr = getLocalDateString(today);
  dailyMetrics[todayStr] = {
    date: todayStr,
    steps: 6420,
    stepCalories: calculateStepCalories(6420, 78),
    restingHeartRate: 56,
    avgHeartRate: 71,
    sleepHours: 7.8,
    waterMl: 1500,
  };

  foods.push(
    {
      id: 'today-breakfast',
      date: todayStr,
      timestamp: '08:45',
      name: '3 Huevos revueltos + 2 Tostadas integrales + Café con leche',
      portionDesc: 'Desayuno proteico',
      calories: 500,
      proteinG: 33,
      carbsG: 41,
      fatG: 21,
      mealCategory: 'breakfast',
      source: 'ai_text',
    },
    {
      id: 'today-lunch',
      date: todayStr,
      timestamp: '13:20',
      name: 'Pechuga de pollo a la plancha (200g) con arroz y media palta',
      portionDesc: 'Plato principal',
      calories: 653,
      proteinG: 67,
      carbsG: 49,
      fatG: 19,
      mealCategory: 'lunch',
      source: 'ai_text',
    }
  );

  return { foods, workouts, dailyMetrics };
}

function buildDefaultFastingState(): FastingState {
  const now = Date.now();
  const oneDayAgoEnd = new Date(now - 24 * 3600 * 1000);
  const oneDayAgoStart = new Date(oneDayAgoEnd.getTime() - 16.5 * 3600 * 1000);

  const twoDaysAgoEnd = new Date(now - 48 * 3600 * 1000);
  const twoDaysAgoStart = new Date(twoDaysAgoEnd.getTime() - 15.8 * 3600 * 1000);

  return {
    selectedProtocol: '16:8',
    customFastingHours: 16,
    activeSession: null,
    history: [
      {
        id: 'seed-fast-1',
        protocol: '16:8',
        targetHours: 16,
        eatingWindowHours: 8,
        startedAt: oneDayAgoStart.toISOString(),
        endedAt: oneDayAgoEnd.toISOString(),
        durationHours: 16.5,
        completedGoal: true,
      },
      {
        id: 'seed-fast-2',
        protocol: '16:8',
        targetHours: 16,
        eatingWindowHours: 8,
        startedAt: twoDaysAgoStart.toISOString(),
        endedAt: twoDaysAgoEnd.toISOString(),
        durationHours: 15.8,
        completedGoal: false,
      },
    ],
  };
}

interface FitnessContextValue {
  profile: UserProfile;
  foods: FoodEntry[];
  workouts: WorkoutLogEntry[];
  dailyMetrics: Record<string, DailyHealthMetrics>;
  fasting: FastingState;
  todayDate: string;
  todayFoods: FoodEntry[];
  todayWorkouts: WorkoutLogEntry[];
  todayMetrics: DailyHealthMetrics;
  updateProfile: (partial: Partial<UserProfile>) => void;
  addFoodEntries: (items: ParsedFoodItem[], category: MealCategory, source: FoodEntry['source']) => void;
  removeFoodEntry: (id: string) => void;
  addWorkoutEntry: (entry: Omit<WorkoutLogEntry, 'id' | 'date' | 'timestamp'>) => void;
  removeWorkoutEntry: (id: string) => void;
  addWater: (mlDelta: number) => void;
  updateStepsManually: (steps: number) => void;
  triggerAmazfitSync: (preset?: 'daily_steps' | 'soccer_match' | 'morning_run' | 'swim_session') => Promise<string>;
  setFastingProtocol: (protocol: FastingProtocolId, customHours?: number) => void;
  startFasting: (offsetMinutesAgo?: number) => void;
  endFasting: () => FastingSession | null;
  disconnectHealthConnect: (deleteSyncedWorkouts: boolean) => void;
  resetAllUserData: () => Promise<void>;
}

const FitnessContext = createContext<FitnessContextValue | undefined>(undefined);

export const FitnessProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [initialSeed] = useState(() => buildInitialSeedData());
  const [defaultFasting] = useState(() => buildDefaultFastingState());
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [foods, setFoods] = useState<FoodEntry[]>(() => initialSeed.foods);
  const [workouts, setWorkouts] = useState<WorkoutLogEntry[]>(() => initialSeed.workouts);
  const [dailyMetrics, setDailyMetrics] = useState<Record<string, DailyHealthMetrics>>(
    () => initialSeed.dailyMetrics
  );
  const [fasting, setFasting] = useState<FastingState>(() => defaultFasting);
  const [hydrated, setHydrated] = useState(false);
  const [todayDate, setTodayDate] = useState(() => getLocalDateString());

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        const current = getLocalDateString();
        setTodayDate((prev) => (prev !== current ? current : prev));
      }
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const [raw, secureKey] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEY),
          readSecureApiKey(),
        ]);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed.profile) {
            const legacyKey = parsed.profile.geminiApiKey || '';
            if (legacyKey && !secureKey && Platform.OS !== 'web') {
              await writeSecureApiKey(legacyKey);
            }
            setProfile({
              ...parsed.profile,
              geminiApiKey: Platform.OS === 'web' ? legacyKey : secureKey || legacyKey,
            });
          }
          if (Array.isArray(parsed.foods)) setFoods(parsed.foods);
          if (Array.isArray(parsed.workouts)) setWorkouts(parsed.workouts);
          if (parsed.dailyMetrics) setDailyMetrics(parsed.dailyMetrics);
          if (parsed.fasting) {
            setFasting({
              ...defaultFasting,
              ...parsed.fasting,
              history: Array.isArray(parsed.fasting.history)
                ? parsed.fasting.history
                : defaultFasting.history,
            });
          }
        } else if (secureKey) {
          setProfile((prev) => ({ ...prev, geminiApiKey: secureKey }));
        }
      } catch {
        // Usar seed por defecto
      } finally {
        setHydrated(true);
      }
    })();
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    if (Platform.OS !== 'web') {
      void writeSecureApiKey(profile.geminiApiKey || '');
    }
    const profileToPersist =
      Platform.OS === 'web' ? profile : { ...profile, geminiApiKey: '' };
    AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ profile: profileToPersist, foods, workouts, dailyMetrics, fasting })
    ).catch(() => {});
  }, [profile, foods, workouts, dailyMetrics, fasting, hydrated]);

  const todayFoods = useMemo(
    () => foods.filter((f) => f.date === todayDate),
    [foods, todayDate]
  );
  const todayWorkouts = useMemo(
    () => workouts.filter((w) => w.date === todayDate),
    [workouts, todayDate]
  );
  const todayMetrics: DailyHealthMetrics = useMemo(
    () =>
      dailyMetrics[todayDate] || {
        date: todayDate,
        steps: 0,
        stepCalories: 0,
        waterMl: 0,
      },
    [dailyMetrics, todayDate]
  );

  const updateProfile = (partial: Partial<UserProfile>) => {
    setProfile((prev) => ({ ...prev, ...partial }));
  };

  const addFoodEntries = (
    items: ParsedFoodItem[],
    category: MealCategory,
    source: FoodEntry['source']
  ) => {
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const newEntries: FoodEntry[] = items.map((item, idx) => ({
      id: `food-${Date.now()}-${idx}`,
      date: todayDate,
      timestamp: nowTime,
      name: item.name,
      portionDesc: item.portionDesc,
      calories: item.calories,
      proteinG: item.proteinG,
      carbsG: item.carbsG,
      fatG: item.fatG,
      mealCategory: category,
      source,
      barcode: item.barcode,
    }));
    setFoods((prev) => [...newEntries, ...prev]);
  };

  const removeFoodEntry = (id: string) => {
    setFoods((prev) => prev.filter((f) => f.id !== id));
  };

  const addWorkoutEntry = (entry: Omit<WorkoutLogEntry, 'id' | 'date' | 'timestamp'>) => {
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const newWorkout: WorkoutLogEntry = {
      ...entry,
      id: `workout-${Date.now()}`,
      date: todayDate,
      timestamp: nowTime,
    };
    setWorkouts((prev) => [newWorkout, ...prev]);
  };

  const removeWorkoutEntry = (id: string) => {
    setWorkouts((prev) => prev.filter((w) => w.id !== id));
  };

  const addWater = (mlDelta: number) => {
    setDailyMetrics((prev) => {
      const current = prev[todayDate] || {
        date: todayDate,
        steps: 0,
        stepCalories: 0,
        waterMl: 0,
      };
      return {
        ...prev,
        [todayDate]: {
          ...current,
          waterMl: Math.max(0, current.waterMl + mlDelta),
        },
      };
    });
  };

  const updateStepsManually = (steps: number) => {
    setDailyMetrics((prev) => {
      const current = prev[todayDate] || {
        date: todayDate,
        steps: 0,
        stepCalories: 0,
        waterMl: 0,
      };
      return {
        ...prev,
        [todayDate]: {
          ...current,
          steps: Math.max(0, steps),
          stepCalories: calculateStepCalories(Math.max(0, steps), profile.weightKg),
        },
      };
    });
  };

  const triggerAmazfitSync = async (
    preset: 'daily_steps' | 'soccer_match' | 'morning_run' | 'swim_session' = 'daily_steps'
  ): Promise<string> => {
    const payload = await syncWithAmazfitHealthConnect({
      weightKg: profile.weightKg,
      currentSteps: todayMetrics.steps,
      simulatedPreset: preset,
    });

    setDailyMetrics((prev) => {
      const current = prev[todayDate] || {
        date: todayDate,
        steps: 0,
        stepCalories: 0,
        waterMl: 0,
      };
      return {
        ...prev,
        [todayDate]: {
          ...current,
          steps: payload.stepsToday,
          stepCalories: payload.stepCalories,
          restingHeartRate: payload.restingHeartRate,
          avgHeartRate: payload.avgHeartRate,
          sleepHours: payload.sleepHours,
        },
      };
    });

    if (payload.importedWorkouts.length > 0) {
      setWorkouts((prev) => {
        const existingExternalIds = new Set(prev.map((w) => w.externalId).filter(Boolean));
        const deduplicated = payload.importedWorkouts.filter(
          (w) => !w.externalId || !existingExternalIds.has(w.externalId)
        );
        return [...deduplicated, ...prev];
      });
    }

    setProfile((prev) => ({
      ...prev,
      amazfitConnected: true,
      lastHealthConnectSync: `Hoy, ${payload.syncedAt}`,
    }));

    return payload.importedWorkouts.length > 0
      ? `Sincronizado con Amazfit Active 2: ${payload.stepsToday.toLocaleString()} pasos y sesión "${payload.importedWorkouts[0].title}" importada.`
      : `Sincronizado con Amazfit Active 2 vía Health Connect: ${payload.stepsToday.toLocaleString()} pasos (${payload.stepCalories} kcal).`;
  };

  const setFastingProtocol = (protocol: FastingProtocolId, customHours?: number) => {
    setFasting((prev) => {
      const clampedCustom =
        typeof customHours === 'number'
          ? Math.min(24, Math.max(12, Math.round(customHours)))
          : prev.customFastingHours;
      return {
        ...prev,
        selectedProtocol: protocol,
        customFastingHours: clampedCustom,
      };
    });
  };

  const startFasting = (offsetMinutesAgo = 0) => {
    setFasting((prev) => {
      const proto = FASTING_PROTOCOLS.find((p) => p.id === prev.selectedProtocol);
      const targetHours =
        prev.selectedProtocol === 'custom'
          ? prev.customFastingHours
          : proto?.fastHours ?? 16;
      const eatingWindowHours = Math.max(0, 24 - targetHours);
      const startedAt = new Date(Date.now() - Math.max(0, offsetMinutesAgo) * 60000).toISOString();

      const activeSession: FastingSession = {
        id: `fast-${Date.now()}`,
        protocol: prev.selectedProtocol,
        targetHours,
        eatingWindowHours,
        startedAt,
        completedGoal: false,
      };

      return {
        ...prev,
        activeSession,
      };
    });
  };

  const endFasting = (): FastingSession | null => {
    if (!fasting.activeSession) return null;
    const now = new Date();
    const startMs = new Date(fasting.activeSession.startedAt).getTime();
    const durationHours = Number(
      Math.max(0.05, (now.getTime() - startMs) / (3600 * 1000)).toFixed(2)
    );
    const closedSession: FastingSession = {
      ...fasting.activeSession,
      endedAt: now.toISOString(),
      durationHours,
      completedGoal: durationHours >= fasting.activeSession.targetHours,
    };

    setFasting((prev) => ({
      ...prev,
      activeSession: null,
      history: [closedSession, ...prev.history].slice(0, 30),
    }));

    return closedSession;
  };

  const disconnectHealthConnect = (deleteSyncedWorkouts: boolean) => {
    setProfile((prev) => ({
      ...prev,
      amazfitConnected: false,
      lastHealthConnectSync: undefined,
    }));

    if (deleteSyncedWorkouts) {
      setWorkouts((prev) =>
        prev.filter((w) => w.source !== 'amazfit_health_connect')
      );
      setDailyMetrics((prev) => {
        const current = prev[todayDate];
        if (!current) return prev;
        return {
          ...prev,
          [todayDate]: {
            ...current,
            steps: 0,
            stepCalories: 0,
            restingHeartRate: undefined,
            avgHeartRate: undefined,
            sleepHours: undefined,
          },
        };
      });
    }
  };

  const resetAllUserData = async () => {
    try {
      await AsyncStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignorar si falla la limpieza de AsyncStorage
    }
    if (Platform.OS !== 'web') {
      await writeSecureApiKey('');
    }
    setProfile({
      ...DEFAULT_PROFILE,
      geminiApiKey: '',
      aiConsentGranted: false,
      medicalDisclaimerAccepted: false,
      amazfitConnected: false,
      lastHealthConnectSync: undefined,
    });
    setFoods([]);
    setWorkouts([]);
    setDailyMetrics({});
    setFasting({
      selectedProtocol: '16:8',
      customFastingHours: 16,
      activeSession: null,
      history: [],
    });
  };

  return (
    <FitnessContext.Provider
      value={{
        profile,
        foods,
        workouts,
        dailyMetrics,
        fasting,
        todayDate,
        todayFoods,
        todayWorkouts,
        todayMetrics,
        updateProfile,
        addFoodEntries,
        removeFoodEntry,
        addWorkoutEntry,
        removeWorkoutEntry,
        addWater,
        updateStepsManually,
        triggerAmazfitSync,
        setFastingProtocol,
        startFasting,
        endFasting,
        disconnectHealthConnect,
        resetAllUserData,
      }}
    >
      {children}
    </FitnessContext.Provider>
  );
};

export function useFitness() {
  const ctx = useContext(FitnessContext);
  if (!ctx) {
    throw new Error('useFitness debe usarse dentro de un FitnessProvider');
  }
  return ctx;
}
