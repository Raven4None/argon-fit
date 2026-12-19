import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import {
  AuthAccount,
  DailyHealthMetrics,
  FastingProtocolId,
  FastingSession,
  FastingState,
  FoodEntry,
  HeartRateReading,
  HungerReason,
  MealCategory,
  MindfulnessSessionEntry,
  MindfulnessSettings,
  UserProfile,
  WorkoutLogEntry,
} from '../types';
import { FASTING_PROTOCOLS } from '../utils/fastingCalculator';
import {
  calculateStepCalories,
  getLocalDateString,
} from '../utils/energyCalculator';
import { ParsedFoodItem } from '../services/nutritionService';
import { syncRealAmazfitHealthConnect } from '../services/healthConnectService';
import {
  authenticateWithFacebookOAuth,
  authenticateWithGoogleOAuth,
  clearActiveSession,
  deleteAccountRecord,
  getActiveAccount,
  loadOAuthConfig,
  loginLocalAccount,
  registerLocalAccount,
  updateAccountMetadata,
} from '../services/authService';
import { disconnectHeartRateWatch } from '../services/bleHeartRateService';
import {
  cancelScheduledNotification,
  scheduleDailyPreSleepReminder,
  scheduleFastingCravingWindowNotification,
  scheduleFastingGoalNotification,
} from '../services/notificationService';

function getAccountStorageKey(accountId: string): string {
  return `@argonfit_user_data_v2_${accountId}`;
}

function getSecureApiKeyName(accountId: string): string {
  return `argonfit_gemini_api_key_${accountId.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
}

function getSecureUsdaApiKeyName(accountId: string): string {
  return `argonfit_usda_api_key_${accountId.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
}

async function readSecureApiKey(accountId: string): Promise<string> {
  if (Platform.OS === 'web') return '';
  try {
    return (await SecureStore.getItemAsync(getSecureApiKeyName(accountId))) || '';
  } catch {
    return '';
  }
}

async function writeSecureApiKey(accountId: string, key: string): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const keyName = getSecureApiKeyName(accountId);
    if (key) {
      await SecureStore.setItemAsync(keyName, key);
    } else {
      await SecureStore.deleteItemAsync(keyName);
    }
  } catch {
    // Ignorar si SecureStore no está disponible en el entorno actual
  }
}

async function readSecureUsdaApiKey(accountId: string): Promise<string> {
  if (Platform.OS === 'web') return '';
  try {
    return (await SecureStore.getItemAsync(getSecureUsdaApiKeyName(accountId))) || '';
  } catch {
    return '';
  }
}

async function writeSecureUsdaApiKey(accountId: string, key: string): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const keyName = getSecureUsdaApiKeyName(accountId);
    if (key) {
      await SecureStore.setItemAsync(keyName, key);
    } else {
      await SecureStore.deleteItemAsync(keyName);
    }
  } catch {
    // Ignorar si SecureStore no está disponible en el entorno actual
  }
}

function buildEmptyProfile(displayName = 'Atleta'): UserProfile {
  return {
    name: displayName,
    age: 28,
    weightKg: 75,
    heightCm: 175,
    sex: 'male',
    activityLevel: 'moderate',
    goal: 'maintenance',
    goalOption: 'maintenance',
    targetDeficitOrSurplus: 0,
    greetingStyle: 'dynamic',
    stepGoal: 9000,
    waterGoalMl: 2625,
    geminiApiKey: '',
    usdaApiKey: '',
    amazfitConnected: false,
    lastHealthConnectSync: undefined,
  };
}

const DEFAULT_MINDFULNESS_SETTINGS: MindfulnessSettings = {
  hapticsEnabled: true,
  preSleepReminderEnabled: false,
  preSleepReminderHour: 22,
  preSleepReminderMinute: 30,
  fastingMilestoneNotifEnabled: true,
  fastingCravingNotifEnabled: true,
};

function buildEmptyFastingState(): FastingState {
  return {
    selectedProtocol: '16:8',
    customFastingHours: 16,
    activeSession: null,
    history: [],
  };
}

interface FitnessContextValue {
  currentAccount: AuthAccount | null;
  authLoading: boolean;
  onboardingModalOpen: boolean;
  registerLocal: (params: {
    displayName: string;
    email: string;
    password: string;
  }) => Promise<void>;
  loginLocal: (params: { email: string; password: string }) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  loginWithFacebook: () => Promise<void>;
  logout: () => Promise<void>;
  completeOnboarding: (updatedProfile: UserProfile) => Promise<void>;
  openOnboardingEditor: () => void;
  closeOnboardingEditor: () => void;

  profile: UserProfile;
  foods: FoodEntry[];
  workouts: WorkoutLogEntry[];
  dailyMetrics: Record<string, DailyHealthMetrics>;
  fasting: FastingState;
  mindfulnessSessions: MindfulnessSessionEntry[];
  mindfulnessSettings: MindfulnessSettings;
  todayDate: string;
  todayFoods: FoodEntry[];
  todayWorkouts: WorkoutLogEntry[];
  todayMetrics: DailyHealthMetrics;
  todayMindfulnessMinutes: number;
  liveBleBpm: number | null;
  bleConnectedDeviceName: string | null;
  setLiveBleState: (bpm: number | null, deviceName: string | null) => void;
  updateProfile: (partial: Partial<UserProfile>) => void;
  addFoodEntries: (
    items: ParsedFoodItem[],
    category: MealCategory,
    source: FoodEntry['source'],
    mindfulMeta?: { hungerReason?: HungerReason; satietyScore?: number }
  ) => void;
  removeFoodEntry: (id: string) => void;
  addWorkoutEntry: (entry: Omit<WorkoutLogEntry, 'id' | 'date' | 'timestamp'>) => void;
  removeWorkoutEntry: (id: string) => void;
  addWater: (mlDelta: number) => void;
  updateStepsManually: (steps: number) => void;
  triggerAmazfitSync: () => Promise<{ ok: boolean; message: string }>;
  setFastingProtocol: (protocol: FastingProtocolId, customHours?: number) => void;
  startFasting: (offsetMinutesAgo?: number) => void;
  endFasting: () => FastingSession | null;
  addMindfulnessSession: (
    session: Omit<MindfulnessSessionEntry, 'id' | 'date' | 'timestamp'>
  ) => string;
  updateMindfulnessSession: (
    id: string,
    partial: Partial<MindfulnessSessionEntry>
  ) => void;
  updateMindfulnessSettings: (partial: Partial<MindfulnessSettings>) => Promise<void>;
  disconnectHealthConnect: (deleteSyncedWorkouts: boolean) => void;
  resetAllUserData: () => Promise<void>;
}

const FitnessContext = createContext<FitnessContextValue | undefined>(undefined);

export const FitnessProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentAccount, setCurrentAccount] = useState<AuthAccount | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [onboardingModalOpen, setOnboardingModalOpen] = useState(false);

  const [profile, setProfile] = useState<UserProfile>(() => buildEmptyProfile());
  const [foods, setFoods] = useState<FoodEntry[]>([]);
  const [workouts, setWorkouts] = useState<WorkoutLogEntry[]>([]);
  const [dailyMetrics, setDailyMetrics] = useState<Record<string, DailyHealthMetrics>>({});
  const [fasting, setFasting] = useState<FastingState>(() => buildEmptyFastingState());
  const [mindfulnessSessions, setMindfulnessSessions] = useState<MindfulnessSessionEntry[]>([]);
  const [mindfulnessSettings, setMindfulnessSettings] = useState<MindfulnessSettings>(
    DEFAULT_MINDFULNESS_SETTINGS
  );

  const [hydratedAccountId, setHydratedAccountId] = useState<string | null>(null);
  const [todayDate, setTodayDate] = useState(() => getLocalDateString());
  const [liveBleBpm, setLiveBleBpm] = useState<number | null>(null);
  const [bleConnectedDeviceName, setBleConnectedDeviceName] = useState<string | null>(null);

  const fastingNotifIdRef = useRef<string | null>(null);
  const fastingCravingNotifIdRef = useRef<string | null>(null);
  const preSleepNotifIdRef = useRef<string | null>(null);
  const lastSavedBleTsRef = useRef<number>(0);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        const current = getLocalDateString();
        setTodayDate((prev) => (prev !== current ? current : prev));
      }
    });
    return () => sub.remove();
  }, []);

  // Cargar sesión activa al arrancar
  useEffect(() => {
    (async () => {
      try {
        const account = await getActiveAccount();
        setCurrentAccount(account);
      } finally {
        setAuthLoading(false);
      }
    })();
  }, []);

  // Cargar datos reales (en 0 inicialmente) correspondientes a la cuenta activa
  useEffect(() => {
    if (!currentAccount) {
      setHydratedAccountId(null);
      setProfile(buildEmptyProfile());
      setFoods([]);
      setWorkouts([]);
      setDailyMetrics({});
      setFasting(buildEmptyFastingState());
      setMindfulnessSessions([]);
      setMindfulnessSettings(DEFAULT_MINDFULNESS_SETTINGS);
      return;
    }

    const accountId = currentAccount.id;
    let cancelled = false;

    (async () => {
      try {
        const [raw, secureKey, secureUsdaKey] = await Promise.all([
          AsyncStorage.getItem(getAccountStorageKey(accountId)),
          readSecureApiKey(accountId),
          readSecureUsdaApiKey(accountId),
        ]);
        if (cancelled) return;

        if (raw) {
          const parsed = JSON.parse(raw);
          const loadedProfile: UserProfile = parsed.profile
            ? {
                ...buildEmptyProfile(currentAccount.displayName),
                ...parsed.profile,
                geminiApiKey:
                  Platform.OS === 'web'
                    ? parsed.profile.geminiApiKey || ''
                    : secureKey || parsed.profile.geminiApiKey || '',
                usdaApiKey:
                  Platform.OS === 'web'
                    ? parsed.profile.usdaApiKey || ''
                    : secureUsdaKey || parsed.profile.usdaApiKey || '',
              }
            : {
                ...buildEmptyProfile(currentAccount.displayName),
                geminiApiKey: secureKey,
                usdaApiKey: secureUsdaKey,
              };

          setProfile(loadedProfile);
          setFoods(Array.isArray(parsed.foods) ? parsed.foods : []);
          setWorkouts(Array.isArray(parsed.workouts) ? parsed.workouts : []);
          setDailyMetrics(
            parsed.dailyMetrics && typeof parsed.dailyMetrics === 'object'
              ? parsed.dailyMetrics
              : {}
          );
          setFasting(
            parsed.fasting
              ? {
                  ...buildEmptyFastingState(),
                  ...parsed.fasting,
                  history: Array.isArray(parsed.fasting.history)
                    ? parsed.fasting.history
                    : [],
                }
              : buildEmptyFastingState()
          );
          setMindfulnessSessions(
            Array.isArray(parsed.mindfulnessSessions) ? parsed.mindfulnessSessions : []
          );
          setMindfulnessSettings(
            parsed.mindfulnessSettings
              ? { ...DEFAULT_MINDFULNESS_SETTINGS, ...parsed.mindfulnessSettings }
              : DEFAULT_MINDFULNESS_SETTINGS
          );
          if (parsed.notificationIds) {
            fastingNotifIdRef.current = parsed.notificationIds.fasting || null;
            fastingCravingNotifIdRef.current = parsed.notificationIds.fastingCraving || null;
            preSleepNotifIdRef.current = parsed.notificationIds.preSleep || null;
          }
        } else {
          // Cuenta nueva: TODOS los datos y mediciones inician estrictamente en 0
          setProfile({
            ...buildEmptyProfile(currentAccount.displayName),
            geminiApiKey: secureKey,
            usdaApiKey: secureUsdaKey,
          });
          setFoods([]);
          setWorkouts([]);
          setDailyMetrics({});
          setFasting(buildEmptyFastingState());
          setMindfulnessSessions([]);
          setMindfulnessSettings(DEFAULT_MINDFULNESS_SETTINGS);
          fastingNotifIdRef.current = null;
          fastingCravingNotifIdRef.current = null;
          preSleepNotifIdRef.current = null;
        }
      } catch {
        if (!cancelled) {
          setProfile(buildEmptyProfile(currentAccount.displayName));
          setFoods([]);
          setWorkouts([]);
          setDailyMetrics({});
        }
      } finally {
        if (!cancelled) {
          setHydratedAccountId(accountId);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [currentAccount?.id]);

  // Persistir cambios de la cuenta activa
  useEffect(() => {
    if (!currentAccount || hydratedAccountId !== currentAccount.id) return;
    if (Platform.OS !== 'web') {
      void writeSecureApiKey(currentAccount.id, profile.geminiApiKey || '');
      void writeSecureUsdaApiKey(currentAccount.id, profile.usdaApiKey || '');
    }
    const profileToPersist =
      Platform.OS === 'web'
        ? profile
        : { ...profile, geminiApiKey: '', usdaApiKey: '' };

    AsyncStorage.setItem(
      getAccountStorageKey(currentAccount.id),
      JSON.stringify({
        profile: profileToPersist,
        foods,
        workouts,
        dailyMetrics,
        fasting,
        mindfulnessSessions,
        mindfulnessSettings,
        notificationIds: {
          fasting: fastingNotifIdRef.current,
          fastingCraving: fastingCravingNotifIdRef.current,
          preSleep: preSleepNotifIdRef.current,
        },
      })
    ).catch(() => {});
  }, [
    currentAccount,
    hydratedAccountId,
    profile,
    foods,
    workouts,
    dailyMetrics,
    fasting,
    mindfulnessSessions,
    mindfulnessSettings,
  ]);

  const registerLocal = async (params: {
    displayName: string;
    email: string;
    password: string;
  }) => {
    const account = await registerLocalAccount(params);
    setCurrentAccount(account);
  };

  const loginLocal = async (params: { email: string; password: string }) => {
    const account = await loginLocalAccount(params);
    setCurrentAccount(account);
  };

  const loginWithGoogle = async () => {
    const config = await loadOAuthConfig();
    const account = await authenticateWithGoogleOAuth(config);
    setCurrentAccount(account);
  };

  const loginWithFacebook = async () => {
    const config = await loadOAuthConfig();
    const account = await authenticateWithFacebookOAuth(config);
    setCurrentAccount(account);
  };

  const logout = async () => {
    await disconnectHeartRateWatch();
    setLiveBleBpm(null);
    setBleConnectedDeviceName(null);
    await clearActiveSession();
    setOnboardingModalOpen(false);
    setCurrentAccount(null);
  };

  const completeOnboarding = async (updatedProfile: UserProfile) => {
    setProfile(updatedProfile);
    if (currentAccount) {
      const updatedAcc = await updateAccountMetadata(currentAccount.id, {
        displayName: updatedProfile.name,
        onboardingCompleted: true,
      });
      if (updatedAcc) {
        setCurrentAccount(updatedAcc);
      }
    }
    setOnboardingModalOpen(false);
  };

  const openOnboardingEditor = () => setOnboardingModalOpen(true);
  const closeOnboardingEditor = () => setOnboardingModalOpen(false);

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

  const todayMindfulnessMinutes = useMemo(() => {
    const totalSeconds = mindfulnessSessions
      .filter((s) => s.date === todayDate)
      .reduce((sum, s) => sum + s.durationSeconds, 0);
    return Math.round(totalSeconds / 60);
  }, [mindfulnessSessions, todayDate]);

  const setLiveBleState = (bpm: number | null, deviceName: string | null) => {
    setLiveBleBpm(bpm);
    setBleConnectedDeviceName(deviceName);

    // Registrar muestra en las métricas reales de hoy (como máximo 1 punto cada 15s para no saturar AsyncStorage)
    if (bpm !== null && bpm > 25) {
      const nowMs = Date.now();
      if (nowMs - lastSavedBleTsRef.current >= 15000) {
        lastSavedBleTsRef.current = nowMs;
        const ts = new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        });
        setDailyMetrics((prev) => {
          const current = prev[todayDate] || {
            date: todayDate,
            steps: 0,
            stepCalories: 0,
            waterMl: 0,
          };
          const prevSamples = current.heartRateSamples || [];
          const nextReading: HeartRateReading = {
            timestamp: ts,
            bpm,
            source: 'ble_live',
          };
          const nextSamples = [...prevSamples.slice(-23), nextReading];
          const bpms = nextSamples.map((s) => s.bpm);
          return {
            ...prev,
            [todayDate]: {
              ...current,
              latestHeartRate: bpm,
              latestHeartRateAt: ts,
              minHeartRate: Math.min(...bpms),
              maxHeartRate: Math.max(...bpms),
              avgHeartRate: Math.round(
                bpms.reduce((a, b) => a + b, 0) / bpms.length
              ),
              heartRateSamples: nextSamples,
            },
          };
        });
      }
      setProfile((prev) =>
        prev.amazfitConnected ? prev : { ...prev, amazfitConnected: true }
      );
    }
  };

  const updateProfile = (partial: Partial<UserProfile>) => {
    setProfile((prev) => ({ ...prev, ...partial }));
  };

  const addFoodEntries = (
    items: ParsedFoodItem[],
    category: MealCategory,
    source: FoodEntry['source'],
    mindfulMeta?: { hungerReason?: HungerReason; satietyScore?: number }
  ) => {
    const nowTime = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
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
      hungerReason: mindfulMeta?.hungerReason,
      satietyScore: mindfulMeta?.satietyScore,
      source,
      barcode: item.barcode,
    }));
    setFoods((prev) => [...newEntries, ...prev]);
  };

  const removeFoodEntry = (id: string) => {
    setFoods((prev) => prev.filter((f) => f.id !== id));
  };

  const addWorkoutEntry = (
    entry: Omit<WorkoutLogEntry, 'id' | 'date' | 'timestamp'>
  ) => {
    const nowTime = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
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
      const safeSteps = Math.max(0, Math.round(steps));
      return {
        ...prev,
        [todayDate]: {
          ...current,
          steps: safeSteps,
          stepCalories: calculateStepCalories(safeSteps, profile.weightKg),
        },
      };
    });
  };

  const triggerAmazfitSync = async (): Promise<{ ok: boolean; message: string }> => {
    const res = await syncRealAmazfitHealthConnect(profile.weightKg);
    if (!res.ok) {
      return {
        ok: false,
        message:
          res.errorReason ||
          'No se pudo leer Health Connect. Verifica que Zepp y los permisos estén activos.',
      };
    }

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
          steps: res.stepsToday,
          stepCalories: res.stepCalories,
          activeCaloriesHealthConnect: res.activeCaloriesHealthConnect,
          restingHeartRate: res.restingHeartRate,
          avgHeartRate: res.avgHeartRate,
          latestHeartRate: res.latestHeartRate ?? current.latestHeartRate,
          latestHeartRateAt: res.latestHeartRateAt ?? current.latestHeartRateAt,
          minHeartRate: res.minHeartRate ?? current.minHeartRate,
          maxHeartRate: res.maxHeartRate ?? current.maxHeartRate,
          heartRateSamples:
            res.heartRateSamples.length > 0
              ? res.heartRateSamples
              : current.heartRateSamples,
          sleepHours: res.sleepHours,
        },
      };
    });

    if (res.importedWorkouts.length > 0) {
      setWorkouts((prev) => {
        const existingExternalIds = new Set(
          prev.map((w) => w.externalId).filter(Boolean)
        );
        const deduplicated = res.importedWorkouts.filter(
          (w) => !w.externalId || !existingExternalIds.has(w.externalId)
        );
        return [...deduplicated, ...prev];
      });
    }

    setProfile((prev) => ({
      ...prev,
      amazfitConnected: true,
      lastHealthConnectSync: `Hoy, ${res.syncedAt}`,
    }));

    const parts = [`${res.stepsToday.toLocaleString()} pasos`];
    if (res.latestHeartRate) parts.push(`último pulso ${res.latestHeartRate} bpm`);
    if (res.sleepHours) parts.push(`sueño ${res.sleepHours}h`);
    if (res.importedWorkouts.length > 0) {
      parts.push(`${res.importedWorkouts.length} entreno(s)`);
    }

    return {
      ok: true,
      message: `Sincronizado desde Health Connect: ${parts.join(' • ')}.`,
    };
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
    const proto = FASTING_PROTOCOLS.find((p) => p.id === fasting.selectedProtocol);
    const targetHours =
      fasting.selectedProtocol === 'custom'
        ? fasting.customFastingHours
        : proto?.fastHours ?? 16;
    const eatingWindowHours = Math.max(0, 24 - targetHours);
    const startedAt = new Date(
      Date.now() - Math.max(0, offsetMinutesAgo) * 60000
    ).toISOString();

    const activeSession: FastingSession = {
      id: `fast-${Date.now()}`,
      protocol: fasting.selectedProtocol,
      targetHours,
      eatingWindowHours,
      startedAt,
      completedGoal: false,
    };

    setFasting((prev) => ({
      ...prev,
      activeSession,
    }));

    if (mindfulnessSettings.fastingMilestoneNotifEnabled) {
      void (async () => {
        if (fastingNotifIdRef.current) {
          await cancelScheduledNotification(fastingNotifIdRef.current);
        }
        fastingNotifIdRef.current = await scheduleFastingGoalNotification(
          targetHours,
          startedAt
        );
        if (fastingCravingNotifIdRef.current) {
          await cancelScheduledNotification(fastingCravingNotifIdRef.current);
          fastingCravingNotifIdRef.current = null;
        }
        if ((mindfulnessSettings.fastingCravingNotifEnabled ?? true) && targetHours >= 14) {
          fastingCravingNotifIdRef.current = await scheduleFastingCravingWindowNotification(
            targetHours,
            startedAt
          );
        }
      })();
    }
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

    if (fastingNotifIdRef.current) {
      const idToCancel = fastingNotifIdRef.current;
      fastingNotifIdRef.current = null;
      void cancelScheduledNotification(idToCancel);
    }
    if (fastingCravingNotifIdRef.current) {
      const cravingIdToCancel = fastingCravingNotifIdRef.current;
      fastingCravingNotifIdRef.current = null;
      void cancelScheduledNotification(cravingIdToCancel);
    }

    return closedSession;
  };

  const addMindfulnessSession = (
    session: Omit<MindfulnessSessionEntry, 'id' | 'date' | 'timestamp'>
  ): string => {
    const nowTime = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    const entry: MindfulnessSessionEntry = {
      ...session,
      id: `mind-${Date.now()}`,
      date: todayDate,
      timestamp: nowTime,
    };
    setMindfulnessSessions((prev) => [entry, ...prev].slice(0, 60));
    return entry.id;
  };

  const updateMindfulnessSession = (
    id: string,
    partial: Partial<MindfulnessSessionEntry>
  ) => {
    setMindfulnessSessions((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...partial } : item))
    );
  };

  const updateMindfulnessSettings = async (partial: Partial<MindfulnessSettings>) => {
    const nextSettings: MindfulnessSettings = {
      ...mindfulnessSettings,
      ...partial,
    };
    setMindfulnessSettings(nextSettings);

    const scheduleChanged =
      partial.preSleepReminderEnabled !== undefined ||
      partial.preSleepReminderHour !== undefined ||
      partial.preSleepReminderMinute !== undefined;

    if (scheduleChanged) {
      if (preSleepNotifIdRef.current) {
        await cancelScheduledNotification(preSleepNotifIdRef.current);
        preSleepNotifIdRef.current = null;
      }
      if (nextSettings.preSleepReminderEnabled) {
        preSleepNotifIdRef.current = await scheduleDailyPreSleepReminder(
          nextSettings.preSleepReminderHour,
          nextSettings.preSleepReminderMinute
        );
      }
    }

    if (partial.fastingMilestoneNotifEnabled === false && fastingNotifIdRef.current) {
      await cancelScheduledNotification(fastingNotifIdRef.current);
      fastingNotifIdRef.current = null;
    } else if (
      partial.fastingMilestoneNotifEnabled === true &&
      fasting.activeSession &&
      !fastingNotifIdRef.current
    ) {
      fastingNotifIdRef.current = await scheduleFastingGoalNotification(
        fasting.activeSession.targetHours,
        fasting.activeSession.startedAt
      );
    }

    const cravingShouldBeActive =
      nextSettings.fastingMilestoneNotifEnabled &&
      (nextSettings.fastingCravingNotifEnabled ?? true);

    if (!cravingShouldBeActive && fastingCravingNotifIdRef.current) {
      await cancelScheduledNotification(fastingCravingNotifIdRef.current);
      fastingCravingNotifIdRef.current = null;
    } else if (
      cravingShouldBeActive &&
      fasting.activeSession &&
      fasting.activeSession.targetHours >= 14 &&
      !fastingCravingNotifIdRef.current
    ) {
      fastingCravingNotifIdRef.current = await scheduleFastingCravingWindowNotification(
        fasting.activeSession.targetHours,
        fasting.activeSession.startedAt
      );
    }
  };

  const disconnectHealthConnect = (deleteSyncedWorkouts: boolean) => {
    void disconnectHeartRateWatch();
    setLiveBleBpm(null);
    setBleConnectedDeviceName(null);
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
            activeCaloriesHealthConnect: undefined,
            restingHeartRate: undefined,
            avgHeartRate: undefined,
            latestHeartRate: undefined,
            latestHeartRateAt: undefined,
            minHeartRate: undefined,
            maxHeartRate: undefined,
            heartRateSamples: undefined,
            sleepHours: undefined,
          },
        };
      });
    }
  };

  const resetAllUserData = async () => {
    await disconnectHeartRateWatch();
    setLiveBleBpm(null);
    setBleConnectedDeviceName(null);

    if (fastingNotifIdRef.current) {
      await cancelScheduledNotification(fastingNotifIdRef.current);
      fastingNotifIdRef.current = null;
    }
    if (fastingCravingNotifIdRef.current) {
      await cancelScheduledNotification(fastingCravingNotifIdRef.current);
      fastingCravingNotifIdRef.current = null;
    }
    if (preSleepNotifIdRef.current) {
      await cancelScheduledNotification(preSleepNotifIdRef.current);
      preSleepNotifIdRef.current = null;
    }

    if (currentAccount) {
      await AsyncStorage.removeItem(getAccountStorageKey(currentAccount.id)).catch(
        () => {}
      );
      if (Platform.OS !== 'web') {
        await writeSecureApiKey(currentAccount.id, '');
      }
      await deleteAccountRecord(currentAccount.id);
    }

    setFoods([]);
    setWorkouts([]);
    setDailyMetrics({});
    setFasting(buildEmptyFastingState());
    setMindfulnessSessions([]);
    setMindfulnessSettings(DEFAULT_MINDFULNESS_SETTINGS);
    setProfile(buildEmptyProfile());
    setOnboardingModalOpen(false);
    setCurrentAccount(null);
  };

  return (
    <FitnessContext.Provider
      value={{
        currentAccount,
        authLoading,
        onboardingModalOpen,
        registerLocal,
        loginLocal,
        loginWithGoogle,
        loginWithFacebook,
        logout,
        completeOnboarding,
        openOnboardingEditor,
        closeOnboardingEditor,
        profile,
        foods,
        workouts,
        dailyMetrics,
        fasting,
        mindfulnessSessions,
        mindfulnessSettings,
        todayDate,
        todayFoods,
        todayWorkouts,
        todayMetrics,
        todayMindfulnessMinutes,
        liveBleBpm,
        bleConnectedDeviceName,
        setLiveBleState,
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
        addMindfulnessSession,
        updateMindfulnessSession,
        updateMindfulnessSettings,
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
