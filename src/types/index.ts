export type AppTabKey =
  | 'dashboard'
  | 'nutrition'
  | 'fasting'
  | 'workouts'
  | 'mindfulness'
  | 'analytics';

export type GoalType = 'deficit' | 'maintenance' | 'surplus';
export type CalorieGoalOptionId =
  | 'loss_moderate'
  | 'loss_aggressive'
  | 'maintenance'
  | 'gain_lean'
  | 'gain_aggressive';
export type SexType = 'male' | 'female';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'athlete';

export type AuthProviderType = 'local' | 'google' | 'facebook';

export interface AuthAccount {
  id: string;
  provider: AuthProviderType;
  email: string;
  displayName: string;
  passwordHash?: string;
  avatarUrl?: string;
  onboardingCompleted: boolean;
  createdAt: string;
}

export interface OAuthClientConfig {
  googleAndroidClientId?: string;
  googleWebClientId?: string;
  facebookAppId?: string;
}

export type EquipmentMode = 'gym' | 'home' | 'calisthenics';
export type MuscleGroup =
  | 'chest'
  | 'back'
  | 'legs'
  | 'shoulders_arms'
  | 'core'
  | 'push'
  | 'pull'
  | 'full_body';

export type AvailableTime = 15 | 30 | 45 | 60;

export type ClassicSportType =
  | 'running'
  | 'swimming'
  | 'walking'
  | 'soccer'
  | 'weights'
  | 'cycling'
  | 'racket'
  | 'combat'
  | 'team'
  | 'other';

export type MealCategory = 'breakfast' | 'lunch' | 'snack' | 'dinner';
export type HungerReason = 'physical' | 'post_workout' | 'stress_craving' | 'social_routine';

export interface UserProfile {
  name: string;
  age: number;
  weightKg: number;
  heightCm: number;
  sex: SexType;
  activityLevel: ActivityLevel;
  goal: GoalType;
  goalOption?: CalorieGoalOptionId;
  targetDeficitOrSurplus: number; // Diferencia calórica respecto al mantenimiento base
  bodyFatPct?: number; // Opcional (habilita Katch-McArdle si se ingresa)
  greetingStyle?: 'dynamic' | 'casual';
  stepGoal: number;
  waterGoalMl: number;
  geminiApiKey?: string;
  usdaApiKey?: string;
  aiConsentGranted?: boolean;
  medicalDisclaimerAccepted?: boolean;
  amazfitConnected: boolean;
  lastHealthConnectSync?: string;
}

export interface FoodEntry {
  id: string;
  date: string; // YYYY-MM-DD
  timestamp: string;
  name: string;
  portionDesc: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  mealCategory: MealCategory;
  hungerReason?: HungerReason;
  satietyScore?: number; // 1 a 5 (Alimentación consciente)
  source: 'ai_text' | 'ai_photo' | 'barcode' | 'quick' | 'manual';
  barcode?: string;
}

export interface ExerciseCatalogItem {
  id: string;
  name: string;
  muscleGroup: 'chest' | 'back' | 'legs' | 'shoulders_arms' | 'core';
  secondaryMuscles: string[];
  equipment: EquipmentMode[];
  equipmentLabel: string;
  defaultSets: number;
  defaultReps: string;
  restSeconds: number;
  caloriesPerSet: number;
  instructions: string;
  proTip: string;
  demoImages: [string, string]; // [Posición inicial, Posición final/contracción] (Fotografías reales de free-exercise-db)
  stepByStep: string[];
  commonMistakes: string[];
  youtubeVideoId: string;
  youtubeChannel: string;
  youtubeTitle: string;
}

export interface FitnessChannelInfo {
  id: string;
  name: string;
  specialty: string;
  language: 'ES' | 'EN';
  equipmentFocus: EquipmentMode[];
  channelUrl: string;
}

export interface FeaturedVideoRoutine {
  id: string;
  title: string;
  channelName: string;
  videoId: string;
  durationMinutes: AvailableTime;
  equipment: EquipmentMode;
  muscleGroup: MuscleGroup;
  estimatedCalories: number;
  level: string;
}

export interface SetLogItem {
  id: string;
  setNumber: number;
  reps: number;
  weightKg: number;
  isFailure?: boolean;
  completedAt: string;
}

export interface ExerciseWorkoutLog {
  exerciseId: string;
  exerciseName: string;
  sets: SetLogItem[];
}

export interface WorkoutLogEntry {
  id: string;
  date: string; // YYYY-MM-DD
  timestamp: string;
  title: string;
  sportType: ClassicSportType;
  durationMinutes: number;
  caloriesBurned: number;
  avgHeartRate?: number;
  maxHeartRate?: number;
  distanceKm?: number;
  poolLaps?: number;
  poolLengthM?: 25 | 50;
  soccerFormat?: '5v5' | '7v7' | '8v8' | '11v11';
  compendiumId?: string;
  compendiumCode?: string;
  metUsed?: number;
  intensity: 'low' | 'moderate' | 'high';
  muscleGroups?: string[];
  equipmentUsed?: EquipmentMode;
  setsCompleted?: number;
  totalVolumeKg?: number;
  exerciseDetails?: ExerciseWorkoutLog[];
  source: 'manual' | 'routine' | 'amazfit_health_connect';
  externalId?: string; // For deduplication with Health Connect / Zepp
}

export interface HeartRateReading {
  timestamp: string; // HH:mm
  bpm: number;
  source: 'health_connect' | 'ble_live';
}

export interface DailyHealthMetrics {
  date: string; // YYYY-MM-DD
  steps: number;
  stepCalories: number;
  activeCaloriesHealthConnect?: number;
  restingHeartRate?: number;
  avgHeartRate?: number;
  latestHeartRate?: number;
  latestHeartRateAt?: string;
  minHeartRate?: number;
  maxHeartRate?: number;
  heartRateSamples?: HeartRateReading[];
  sleepHours?: number;
  waterMl: number;
  weightKg?: number;
}

export type FastingProtocolId = '14:10' | '16:8' | '18:6' | '20:4' | 'custom';

export interface FastingSession {
  id: string;
  protocol: FastingProtocolId;
  targetHours: number;
  eatingWindowHours: number;
  startedAt: string;
  endedAt?: string;
  durationHours?: number;
  completedGoal: boolean;
}

export interface FastingState {
  selectedProtocol: FastingProtocolId;
  customFastingHours: number;
  activeSession: FastingSession | null;
  history: FastingSession[];
}

export type BreathingModeId =
  | 'recovery'
  | 'fasting_craving'
  | 'pre_sleep'
  | 'pre_workout_focus'
  | 'post_workout_reset';

export type BreathingPhaseKind = 'inhale' | 'hold' | 'exhale' | 'pause';

export type MindfulnessMoodTag = 'calm' | 'focused' | 'anxious' | 'tired' | 'energized';

export interface MindfulnessSessionEntry {
  id: string;
  date: string; // YYYY-MM-DD
  timestamp: string;
  mode: BreathingModeId;
  modeLabel: string;
  durationSeconds: number;
  cyclesCompleted: number;
  startBpm?: number;
  endBpm?: number;
  bpmDelta?: number;
  stressBefore?: 1 | 2 | 3 | 4 | 5;
  stressAfter?: 1 | 2 | 3 | 4 | 5;
  moodTag?: MindfulnessMoodTag;
}

export interface MindfulnessSettings {
  hapticsEnabled: boolean;
  preSleepReminderEnabled: boolean;
  preSleepReminderHour: number;
  preSleepReminderMinute: number;
  fastingMilestoneNotifEnabled: boolean;
  fastingCravingNotifEnabled?: boolean;
}
