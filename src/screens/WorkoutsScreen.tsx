import React, { useEffect, useRef, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  Vibration,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFitness } from '../context/FitnessContext';
import {
  AvailableTime,
  BreathingModeId,
  EquipmentMode,
  ExerciseCatalogItem,
  ExerciseWorkoutLog,
  FeaturedVideoRoutine,
  MuscleGroup,
  SetLogItem,
} from '../types';
import {
  FEATURED_VIDEO_ROUTINES,
  generateSmartRoutine,
  MUSCLE_GROUP_LABELS,
  POPULAR_FITNESS_CHANNELS,
} from '../data/exercises';
import {
  getSportById,
  QUICK_SPORT_IDS,
  searchSportsCompendium,
  SPORT_CATEGORIES,
  SportCategoryId,
} from '../data/sportsCompendiumDatabase';
import { estimateSportCaloriesDetailed } from '../utils/energyCalculator';
import { RestTimerModal } from '../components/RestTimerModal';
import { HeartRateMonitorModal } from '../components/HeartRateMonitorModal';
import { BreathingGuideModal } from '../components/BreathingGuideModal';
import { NativeAdCard } from '../components/NativeAdCard';
import {
  cancelScheduledNotification,
  scheduleRestCompleteNotification,
} from '../services/notificationService';
import {
  assessRecoveryAndStress,
  triggerBreathingHaptic,
} from '../utils/mindfulnessProtocols';
import { COLORS, HIT_SLOP } from '../theme/tokens';

interface SetDraft {
  reps: number;
  weightKg: number;
  isFailure: boolean;
}

function parseDefaultReps(defaultReps: string): number {
  const nums = defaultReps.match(/\d+/g);
  if (!nums || nums.length === 0) return 10;
  const first = parseInt(nums[0], 10);
  if (nums.length > 1 && first < 10) {
    return parseInt(nums[1], 10);
  }
  return first;
}

export const WorkoutsScreen: React.FC = () => {
  const {
    profile,
    todayWorkouts,
    todayMetrics,
    todayFoods,
    todayMindfulnessMinutes,
    mindfulnessSettings,
    liveBleBpm,
    addWorkoutEntry,
    removeWorkoutEntry,
  } = useFitness();

  const readiness = assessRecoveryAndStress(
    todayMetrics,
    todayFoods,
    todayMindfulnessMinutes
  );

  const [section, setSection] = useState<'routines' | 'videos' | 'sports'>('routines');

  // Estado del Recomendador de Rutinas y Contador Interactivo de Sets/Reps
  const [timeAvailable, setTimeAvailable] = useState<AvailableTime>(30);
  const [equipment, setEquipment] = useState<EquipmentMode>('gym');
  const [muscleGroup, setMuscleGroup] = useState<MuscleGroup>('push');
  const [exerciseLogsMap, setExerciseLogsMap] = useState<Record<string, SetLogItem[]>>({});
  const [draftInputsMap, setDraftInputsMap] = useState<Record<string, SetDraft>>({});

  // Control de guía técnica y demostración visual real (sin IA)
  const [expandedExerciseId, setExpandedExerciseId] = useState<string | null>(
    'chest-bench-press'
  );
  const [animateFrames, setAnimateFrames] = useState<boolean>(false);
  const [frameIndex, setFrameIndex] = useState<0 | 1>(0);

  // Temporizador de descanso Pro (Modal + Banner minimizado + Notificación local)
  const [restTimerSec, setRestTimerSec] = useState<number>(0);
  const [restTimerTotalSec, setRestTimerTotalSec] = useState<number>(60);
  const [restModalVisible, setRestModalVisible] = useState<boolean>(false);
  const [hrModalVisible, setHrModalVisible] = useState<boolean>(false);
  const [breathingVisible, setBreathingVisible] = useState<boolean>(false);
  const [breathingMode, setBreathingMode] =
    useState<BreathingModeId>('post_workout_reset');
  const [breathingDurationSec, setBreathingDurationSec] = useState<number | undefined>(
    undefined
  );
  const [cooldownPrompt, setCooldownPrompt] = useState<{
    title: string;
    caloriesBurned: number;
    avgHeartRate?: number;
  } | null>(null);
  const [restContext, setRestContext] = useState<{
    exerciseName: string;
    lastSetSummary: string;
  }>({ exerciseName: '', lastSetSummary: '' });
  const restNotifIdRef = useRef<string | null>(null);

  const openBreathing = (mode: BreathingModeId, durationSec?: number) => {
    setBreathingMode(mode);
    setBreathingDurationSec(durationSec);
    setBreathingVisible(true);
  };

  // Estado de Deportes (Compendium 2024: +38 deportes con búsqueda y categorías)
  const [selectedSportId, setSelectedSportId] = useState<string>('soccer');
  const [sportSearchQuery, setSportSearchQuery] = useState<string>('');
  const [sportCategoryFilter, setSportCategoryFilter] = useState<
    SportCategoryId | 'all'
  >('all');
  const [sportDuration, setSportDuration] = useState('60');
  const [sportIntensity, setSportIntensity] = useState<'low' | 'moderate' | 'high'>('high');
  const [sportHeartRate, setSportHeartRate] = useState('');
  const [soccerFormat, setSoccerFormat] = useState<'5v5' | '7v7' | '8v8' | '11v11'>('7v7');
  const [runDistanceKm, setRunDistanceKm] = useState('5.0');
  const [swimLaps, setSwimLaps] = useState('40');
  const [poolLength, setPoolLength] = useState<25 | 50>(25);

  const clearRestNotification = () => {
    if (restNotifIdRef.current) {
      const idToCancel = restNotifIdRef.current;
      restNotifIdRef.current = null;
      void cancelScheduledNotification(idToCancel);
    }
  };

  const rescheduleRestNotification = (seconds: number, exerciseName: string) => {
    void (async () => {
      if (restNotifIdRef.current) {
        const oldId = restNotifIdRef.current;
        restNotifIdRef.current = null;
        await cancelScheduledNotification(oldId);
      }
      if (seconds > 0) {
        restNotifIdRef.current = await scheduleRestCompleteNotification(
          seconds,
          exerciseName || 'tu ejercicio'
        );
      }
    })();
  };

  useEffect(() => {
    return () => {
      clearRestNotification();
    };
  }, []);

  useEffect(() => {
    if (restTimerSec <= 0) return;
    const id = setInterval(() => {
      setRestTimerSec((s) => {
        if (s === 1) {
          Vibration.vibrate(400);
          triggerBreathingHaptic('complete', mindfulnessSettings.hapticsEnabled);
          clearRestNotification();
          return 0;
        }
        return Math.max(0, s - 1);
      });
    }, 1000);
    return () => clearInterval(id);
  }, [restTimerSec, mindfulnessSettings.hapticsEnabled]);

  useEffect(() => {
    if (!animateFrames) return;
    const id = setInterval(() => {
      setFrameIndex((prev) => (prev === 0 ? 1 : 0));
    }, 1100);
    return () => clearInterval(id);
  }, [animateFrames]);

  const routine = generateSmartRoutine({
    timeMinutes: timeAvailable,
    muscleGroup,
    equipment,
    weightKg: profile.weightKg,
  });

  const openYouTubeVideo = (videoId: string) => {
    Linking.openURL(`https://www.youtube.com/watch?v=${videoId}`).catch(() => {});
  };

  const openYouTubeSearch = (query: string) => {
    Linking.openURL(
      `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`
    ).catch(() => {});
  };

  const openChannelUrl = (url: string) => {
    Linking.openURL(url).catch(() => {});
  };

  const getDraftForExercise = (ex: ExerciseCatalogItem): SetDraft => {
    const existingDraft = draftInputsMap[ex.id];
    if (existingDraft) return existingDraft;
    return {
      reps: parseDefaultReps(ex.defaultReps),
      weightKg: equipment === 'calisthenics' ? 0 : 20,
      isFailure: false,
    };
  };

  const updateDraftForExercise = (
    ex: ExerciseCatalogItem,
    patch: Partial<SetDraft>
  ) => {
    const current = getDraftForExercise(ex);
    setDraftInputsMap((prev) => ({
      ...prev,
      [ex.id]: {
        ...current,
        ...patch,
        reps: Math.max(1, patch.reps ?? current.reps),
        weightKg: Math.max(0, patch.weightKg ?? current.weightKg),
      },
    }));
  };

  const handleLogSet = (ex: ExerciseCatalogItem) => {
    const draft = getDraftForExercise(ex);
    const existingSets = exerciseLogsMap[ex.id] || [];
    const setNumber = existingSets.length + 1;
    const newSet: SetLogItem = {
      id: `set-${ex.id}-${Date.now()}`,
      setNumber,
      reps: draft.reps,
      weightKg: draft.weightKg,
      isFailure: draft.isFailure,
      completedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setExerciseLogsMap((prev) => ({
      ...prev,
      [ex.id]: [...(prev[ex.id] || []), newSet],
    }));

    setDraftInputsMap((prev) => ({
      ...prev,
      [ex.id]: { ...draft, isFailure: false },
    }));

    const weightLabel = draft.weightKg > 0 ? `${draft.weightKg} kg × ` : 'Peso corporal • ';
    setRestContext({
      exerciseName: ex.name,
      lastSetSummary: `Serie ${setNumber} • ${weightLabel}${draft.reps} reps${
        draft.isFailure ? ' 🔥 Fallo' : ''
      }`,
    });
    setRestTimerTotalSec(ex.restSeconds);
    setRestTimerSec(ex.restSeconds);
    setRestModalVisible(true);
    rescheduleRestNotification(ex.restSeconds, ex.name);
  };

  const handleRemoveLastSet = (exId: string) => {
    setExerciseLogsMap((prev) => {
      const list = prev[exId] || [];
      if (list.length === 0) return prev;
      return {
        ...prev,
        [exId]: list.slice(0, -1),
      };
    });
  };

  const totalSetsCompleted = Object.values(exerciseLogsMap).reduce(
    (sum, sets) => sum + sets.length,
    0
  );
  const totalVolumeKg = Math.round(
    Object.values(exerciseLogsMap).reduce(
      (sum, sets) =>
        sum + sets.reduce((sAcc, st) => sAcc + st.reps * st.weightKg, 0),
      0
    )
  );

  const handleFinishRoutine = () => {
    const exerciseDetails: ExerciseWorkoutLog[] = routine.exercises
      .map((ex) => ({
        exerciseId: ex.id,
        exerciseName: ex.name,
        sets: exerciseLogsMap[ex.id] || [],
      }))
      .filter((item) => item.sets.length > 0);

    addWorkoutEntry({
      title: routine.title,
      sportType: 'weights',
      durationMinutes: timeAvailable,
      caloriesBurned: routine.estimatedCalories,
      intensity: timeAvailable >= 45 ? 'high' : 'moderate',
      muscleGroups: [MUSCLE_GROUP_LABELS[muscleGroup].label],
      equipmentUsed: equipment,
      setsCompleted: totalSetsCompleted || routine.exercises.length * 3,
      totalVolumeKg: totalVolumeKg > 0 ? totalVolumeKg : undefined,
      exerciseDetails: exerciseDetails.length > 0 ? exerciseDetails : undefined,
      source: 'routine',
    });
    setExerciseLogsMap({});
    setDraftInputsMap({});
    setRestTimerSec(0);
    setRestModalVisible(false);
    clearRestNotification();

    if (timeAvailable >= 30 || totalSetsCompleted >= 6) {
      setCooldownPrompt({
        title: routine.title,
        caloriesBurned: routine.estimatedCalories,
      });
    }
  };

  const handleLogVideoRoutine = (vidRoutine: FeaturedVideoRoutine) => {
    addWorkoutEntry({
      title: `${vidRoutine.title} (${vidRoutine.channelName})`,
      sportType: 'weights',
      durationMinutes: vidRoutine.durationMinutes,
      caloriesBurned: vidRoutine.estimatedCalories,
      intensity: vidRoutine.durationMinutes >= 30 ? 'high' : 'moderate',
      equipmentUsed: vidRoutine.equipment,
      source: 'routine',
    });

    if (vidRoutine.durationMinutes >= 30) {
      setCooldownPrompt({
        title: vidRoutine.title,
        caloriesBurned: vidRoutine.estimatedCalories,
      });
    }
  };

  const selectedSportItem =
    getSportById(selectedSportId) || getSportById('soccer')!;
  const filteredSports = searchSportsCompendium(
    sportSearchQuery,
    sportCategoryFilter
  );
  const quickSports = QUICK_SPORT_IDS.map((id) => getSportById(id)).filter(
    (s): s is NonNullable<typeof s> => Boolean(s)
  );

  const durationNum = Math.max(5, parseInt(sportDuration || '30', 10) || 30);
  const typedHrNum = parseInt(sportHeartRate || '0', 10) || undefined;
  const hrNum = typedHrNum ?? liveBleBpm ?? todayMetrics.avgHeartRate ?? undefined;
  const sportCalorieResult = estimateSportCaloriesDetailed({
    sportType: selectedSportItem.classicSportType,
    durationMinutes: durationNum,
    weightKg: profile.weightKg,
    intensity: sportIntensity,
    avgHeartRate: hrNum,
    age: profile.age,
    sex: profile.sex,
    bodyFatPct: profile.bodyFatPct,
    metOverride:
      selectedSportItem.id === 'soccer'
        ? undefined
        : selectedSportItem.mets[sportIntensity],
    soccerFormat: selectedSportItem.supportsSoccerFormat
      ? soccerFormat
      : undefined,
  });
  const estimatedSportKcal = sportCalorieResult.calories;

  const handleLogClassicSport = () => {
    let sportTitle = selectedSportItem.name;
    if (selectedSportItem.supportsSoccerFormat) {
      sportTitle = `${selectedSportItem.name} (${soccerFormat})`;
    } else if (selectedSportItem.supportsDistance) {
      sportTitle = `${selectedSportItem.name} (${runDistanceKm} km)`;
    } else if (selectedSportItem.supportsSwimLaps) {
      sportTitle = `${selectedSportItem.name} (${swimLaps} largos × ${poolLength}m)`;
    }

    addWorkoutEntry({
      title: sportTitle,
      sportType: selectedSportItem.classicSportType,
      durationMinutes: durationNum,
      caloriesBurned: estimatedSportKcal,
      avgHeartRate: hrNum,
      distanceKm: selectedSportItem.supportsDistance
        ? parseFloat(runDistanceKm) || undefined
        : selectedSportItem.supportsSwimLaps
        ? Number(((parseInt(swimLaps || '0', 10) * poolLength) / 1000).toFixed(2))
        : undefined,
      poolLaps: selectedSportItem.supportsSwimLaps
        ? parseInt(swimLaps || '0', 10)
        : undefined,
      poolLengthM: selectedSportItem.supportsSwimLaps ? poolLength : undefined,
      soccerFormat: selectedSportItem.supportsSoccerFormat
        ? soccerFormat
        : undefined,
      compendiumId: selectedSportItem.id,
      compendiumCode: selectedSportItem.compendiumCode,
      metUsed: sportCalorieResult.metUsed,
      intensity: sportIntensity,
      source: 'manual',
    });

    if (
      sportIntensity === 'high' ||
      (hrNum !== undefined && hrNum >= 145) ||
      durationNum >= 40
    ) {
      setCooldownPrompt({
        title: sportTitle,
        caloriesBurned: estimatedSportKcal,
        avgHeartRate: hrNum,
      });
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior="padding"
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <View style={styles.workoutHeaderRow}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.pageTitle}>Entrenamientos, Videos y Deportes</Text>
            <Text style={styles.pageSubtitle}>
              Fotos reales (sin IA), videos demostrativos de YouTube, canales top y deportes clásicos
            </Text>
          </View>
          <TouchableOpacity
            style={styles.bleHeaderBtn}
            onPress={() => setHrModalVisible(true)}
            hitSlop={HIT_SLOP}
          >
            <Ionicons name="heart" size={14} color={COLORS.danger} />
            <Text style={styles.bleHeaderBtnText}>
              {liveBleBpm !== null ? `${liveBleBpm} bpm` : 'Pulso BLE'}
            </Text>
          </TouchableOpacity>
        </View>

      {readiness.shouldEaseTraining && (
        <View style={styles.recoveryNoticeBanner}>
          <Ionicons name="leaf-outline" size={18} color={COLORS.warning} />
          <View style={{ flex: 1 }}>
            <Text style={styles.recoveryNoticeTitle}>
              {readiness.recommendationTitle}
            </Text>
            <Text style={styles.recoveryNoticeSub}>
              {readiness.recommendationBody}
            </Text>
            <View style={styles.recoveryActionRow}>
              <TouchableOpacity
                style={styles.recoveryActionBtn}
                onPress={() => openBreathing('post_workout_reset', 300)}
                hitSlop={HIT_SLOP}
              >
                <Ionicons name="leaf" size={13} color="#020617" />
                <Text style={styles.recoveryActionBtnText}>
                  Descompresión 5m (4-2-6)
                </Text>
              </TouchableOpacity>
              {section === 'routines' && timeAvailable > 15 && (
                <TouchableOpacity
                  style={styles.recoverySoftBtn}
                  onPress={() => setTimeAvailable(15)}
                  hitSlop={HIT_SLOP}
                >
                  <Text style={styles.recoverySoftBtnText}>Modo suave 15m</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>
      )}

      {/* Selector Principal de 3 Pestañas: Rutinas | Videos/Canales YouTube | Deportes Clásicos */}
      <View style={styles.topSwitch}>
        <TouchableOpacity
          style={[styles.switchBtn, section === 'routines' && styles.switchBtnActive]}
          onPress={() => setSection('routines')}
        >
          <Ionicons
            name="barbell-outline"
            size={15}
            color={section === 'routines' ? '#020617' : '#94A3B8'}
          />
          <Text
            style={[
              styles.switchBtnText,
              section === 'routines' && styles.switchBtnTextActive,
            ]}
          >
            Rutinas IA
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.switchBtn, section === 'videos' && styles.switchBtnActive]}
          onPress={() => setSection('videos')}
        >
          <Ionicons
            name="logo-youtube"
            size={15}
            color={section === 'videos' ? '#020617' : '#EF4444'}
          />
          <Text
            style={[
              styles.switchBtnText,
              section === 'videos' && styles.switchBtnTextActive,
            ]}
          >
            Videos y Canales
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.switchBtn, section === 'sports' && styles.switchBtnActive]}
          onPress={() => setSection('sports')}
        >
          <Ionicons
            name="football-outline"
            size={15}
            color={section === 'sports' ? '#020617' : '#94A3B8'}
          />
          <Text
            style={[
              styles.switchBtnText,
              section === 'sports' && styles.switchBtnTextActive,
            ]}
          >
            Deportes
          </Text>
        </TouchableOpacity>
      </View>

      {cooldownPrompt && (
        <View style={styles.cooldownBanner}>
          <View style={styles.cooldownHeaderRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
              <Ionicons name="body-outline" size={17} color={COLORS.indigo} />
              <Text style={styles.cooldownTitle}>
                Cooldown post-entreno • {cooldownPrompt.title}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => setCooldownPrompt(null)}
              hitSlop={HIT_SLOP}
              accessibilityLabel="Cerrar sugerencia de cooldown"
            >
              <Ionicons name="close" size={16} color={COLORS.textMuted} />
            </TouchableOpacity>
          </View>
          <Text style={styles.cooldownSub}>
            Quemaste {cooldownPrompt.caloriesBurned} kcal
            {cooldownPrompt.avgHeartRate ? ` (${cooldownPrompt.avgHeartRate} bpm)` : ''}.
            Haz 3 min de respiración 4-2-6 para bajar cortisol y pulsaciones.
          </Text>
          <TouchableOpacity
            style={styles.cooldownBtn}
            onPress={() => {
              openBreathing('post_workout_reset', 180);
              setCooldownPrompt(null);
            }}
          >
            <Ionicons name="play" size={14} color="#020617" />
            <Text style={styles.cooldownBtnText}>Iniciar Cooldown 3m</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* SECCIÓN 1: RECOMENDADOR DE RUTINAS POR TIEMPO, EQUIPAMIENTO Y GRUPO MUSCULAR */}
      {section === 'routines' && (
        <>

          <View style={styles.card}>
            {/* 1. Tiempo Disponible */}
            <Text style={styles.filterLabel}>1. ¿Cuánto tiempo tienes hoy?</Text>
            <View style={styles.rowChips}>
              {([15, 30, 45, 60] as AvailableTime[]).map((t) => {
                const active = timeAvailable === t;
                return (
                  <TouchableOpacity
                    key={t}
                    style={[styles.choiceChip, active && styles.choiceChipActive]}
                    onPress={() => setTimeAvailable(t)}
                  >
                    <Text
                      style={[
                        styles.choiceChipText,
                        active && styles.choiceChipTextActive,
                      ]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.75}
                    >
                      {t === 60 ? '60+ min' : `${t} min`}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* 2. Equipamiento Disponible (Gimnasio, Casa, Calistenia) */}
            <Text style={[styles.filterLabel, { marginTop: 14 }]}>
              2. Equipamiento disponible
            </Text>
            <View style={styles.rowChips}>
              {[
                {
                  key: 'gym' as EquipmentMode,
                  label: 'Gimnasio',
                  sub: 'Máquinas/Barras',
                  icon: 'barbell-outline' as const,
                },
                {
                  key: 'home' as EquipmentMode,
                  label: 'En Casa',
                  sub: 'Mancuernas/Bandas',
                  icon: 'home-outline' as const,
                },
                {
                  key: 'calisthenics' as EquipmentMode,
                  label: 'Calistenia',
                  sub: 'Peso Corporal',
                  icon: 'body-outline' as const,
                },
              ].map((eq) => {
                const active = equipment === eq.key;
                return (
                  <TouchableOpacity
                    key={eq.key}
                    style={[styles.eqCard, active && styles.eqCardActive]}
                    onPress={() => setEquipment(eq.key)}
                    accessibilityRole="button"
                  >
                    <Ionicons
                      name={eq.icon}
                      size={18}
                      color={active ? COLORS.info : COLORS.textSecondary}
                    />
                    <Text style={[styles.eqTitle, active && styles.eqTitleActive]}>
                      {eq.label}
                    </Text>
                    <Text style={styles.eqSub}>{eq.sub}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* 3. Grupo Muscular o Split */}
            <Text style={[styles.filterLabel, { marginTop: 14 }]}>
              3. Grupo Muscular o Split
            </Text>
            <View style={styles.muscleGrid}>
              {(Object.keys(MUSCLE_GROUP_LABELS) as MuscleGroup[]).map((mg) => {
                const info = MUSCLE_GROUP_LABELS[mg];
                const active = muscleGroup === mg;
                return (
                  <TouchableOpacity
                    key={mg}
                    style={[styles.muscleChip, active && styles.muscleChipActive]}
                    onPress={() => setMuscleGroup(mg)}
                  >
                    <Ionicons
                      name={info.icon as any}
                      size={15}
                      color={active ? '#10B981' : '#94A3B8'}
                    />
                    <Text
                      style={[
                        styles.muscleChipText,
                        active && styles.muscleChipTextActive,
                      ]}
                      numberOfLines={1}
                    >
                      {info.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Temporizador de Descanso Minimizado */}
          {restTimerSec > 0 && !restModalVisible && (
            <View style={styles.timerBanner}>
              <Ionicons name="timer-outline" size={22} color="#10B981" />
              <View style={{ flex: 1 }}>
                <Text style={styles.timerTitle}>
                  Descanso activo: {restTimerSec}s
                </Text>
                <Text style={styles.timerSub} numberOfLines={1}>
                  {restContext.exerciseName || 'Prepárate para la siguiente serie'}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.openTimerBtn}
                onPress={() => setRestModalVisible(true)}
              >
                <Text style={styles.openTimerText}>Abrir Reloj</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.skipTimerBtn}
                onPress={() => {
                  setRestTimerSec(0);
                  clearRestNotification();
                }}
              >
                <Text style={styles.skipTimerText}>Saltar</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Rutina Generada con Fotos Reales + Videos de YouTube por Ejercicio */}
          <View style={styles.card}>
            <View style={styles.routineHeader}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.routineTitle}>{routine.title}</Text>
                <Text style={styles.routineNote}>{routine.coachingNote}</Text>
              </View>
              <View style={styles.kcalBadge}>
                <Text
                  style={styles.kcalBadgeVal}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.72}
                >
                  ~{routine.estimatedCalories}
                </Text>
                <Text style={styles.kcalBadgeUnit}>kcal</Text>
              </View>
            </View>

            <View style={styles.demoToolbar}>
              <View style={styles.demoToolbarLabelRow}>
                <Ionicons name="images-outline" size={14} color={COLORS.textMuted} />
                <Text style={styles.demoToolbarLabel}>
                  Fotos reales + Video YouTube
                </Text>
              </View>
              <TouchableOpacity
                style={[
                  styles.animToggleBtn,
                  animateFrames && styles.animToggleBtnActive,
                ]}
                onPress={() => setAnimateFrames((v) => !v)}
                hitSlop={HIT_SLOP}
                accessibilityRole="button"
              >
                <Ionicons
                  name={animateFrames ? 'pause-circle' : 'play-circle'}
                  size={15}
                  color={animateFrames ? '#020617' : '#38BDF8'}
                />
                <Text
                  style={[
                    styles.animToggleText,
                    animateFrames && { color: '#020617' },
                  ]}
                >
                  {animateFrames ? 'Pausar Fotos' : 'Animar Fotos'}
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.routineProgressStrip}>
              <View style={styles.routineProgItem}>
                <Text
                  style={styles.routineProgLabel}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.72}
                >
                  Series Completadas
                </Text>
                <Text
                  style={styles.routineProgVal}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.72}
                >
                  {totalSetsCompleted}
                </Text>
              </View>
              <View style={styles.routineProgDivider} />
              <View style={styles.routineProgItem}>
                <Text
                  style={styles.routineProgLabel}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.72}
                >
                  Volumen Total
                </Text>
                <Text
                  style={[styles.routineProgVal, { color: '#38BDF8' }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.72}
                >
                  {totalVolumeKg.toLocaleString()} kg
                </Text>
              </View>
            </View>

            {routine.exercises.map((ex, idx) => {
              const loggedSets = exerciseLogsMap[ex.id] || [];
              const draft = getDraftForExercise(ex);
              const exVolume = Math.round(
                loggedSets.reduce((sum, st) => sum + st.reps * st.weightKg, 0)
              );
              const isAllDone = loggedSets.length >= ex.recommendedSets;
              const isExpanded = expandedExerciseId === ex.id;

              return (
                <View key={ex.id} style={styles.exerciseCard}>
                  <View style={styles.exerciseTopRow}>
                    <View style={styles.exIndexBadge}>
                      <Text style={styles.exIndexText}>{idx + 1}</Text>
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.exName}>{ex.name}</Text>
                      <Text style={styles.exMeta}>
                        {ex.recommendedSets} series × {ex.defaultReps} • Descanso {ex.restSeconds}s •{' '}
                        {ex.equipmentLabel}
                      </Text>
                    </View>
                    <View
                      style={[styles.setCounterBtn, isAllDone && styles.setCounterBtnDone]}
                    >
                      <Text
                        style={[
                          styles.setCounterText,
                          isAllDone && { color: '#020617' },
                        ]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.78}
                      >
                        {loggedSets.length}/{ex.recommendedSets} series
                      </Text>
                    </View>
                  </View>

                  {exVolume > 0 && (
                    <Text style={styles.exVolumeTag}>
                      Volumen acumulado: {exVolume.toLocaleString()} kg
                    </Text>
                  )}

                  <View style={styles.secondaryMusclesRow}>
                    {ex.secondaryMuscles.map((m, i) => (
                      <View key={i} style={styles.muscleTagPill}>
                        <Text style={styles.muscleTagText}>{m}</Text>
                      </View>
                    ))}
                  </View>

                  {/* Demostración Visual Fotográfica Real */}
                  {animateFrames ? (
                    <View style={styles.singleAnimatedWrapper}>
                      <Image
                        source={{ uri: ex.demoImages[frameIndex] }}
                        style={styles.animatedDemoImg}
                        resizeMode="cover"
                      />
                      <View style={styles.frameLabelOverlay}>
                        <Text style={styles.frameLabelText}>
                          {frameIndex === 0
                            ? '1. Posición Inicial'
                            : '2. Contracción / Esfuerzo'}
                        </Text>
                      </View>
                    </View>
                  ) : (
                    <View style={styles.dualPhotosRow}>
                      <View style={styles.photoBox}>
                        <Image
                          source={{ uri: ex.demoImages[0] }}
                          style={styles.demoPhoto}
                          resizeMode="cover"
                        />
                        <View style={styles.photoCaption}>
                          <Text style={styles.photoCaptionText}>1. Inicio</Text>
                        </View>
                      </View>

                      <View style={styles.photoBox}>
                        <Image
                          source={{ uri: ex.demoImages[1] }}
                          style={styles.demoPhoto}
                          resizeMode="cover"
                        />
                        <View
                          style={[
                            styles.photoCaption,
                            { backgroundColor: 'rgba(16, 185, 129, 0.88)' },
                          ]}
                        >
                          <Text style={[styles.photoCaptionText, { color: '#020617' }]}>
                            2. Contracción
                          </Text>
                        </View>
                      </View>
                    </View>
                  )}

                  <Text style={styles.exInstructions}>{ex.instructions}</Text>
                  <View style={styles.exTipRow}>
                    <Ionicons name="bulb-outline" size={14} color={COLORS.info} />
                    <Text style={styles.exTip}>Clave postural: {ex.proTip}</Text>
                  </View>

                  {/* Registro Interactivo de Series, Peso y Repeticiones */}
                  <View style={styles.setLoggerBox}>
                    {loggedSets.length > 0 && (
                      <View style={styles.loggedSetsList}>
                        {loggedSets.map((st, sIdx) => {
                          const isLast = sIdx === loggedSets.length - 1;
                          return (
                            <View key={st.id} style={styles.loggedSetRow}>
                              <Text style={styles.loggedSetLabel}>
                                Serie {st.setNumber}:{' '}
                                <Text style={styles.loggedSetVal}>
                                  {st.weightKg > 0 ? `${st.weightKg} kg × ` : ''}
                                  {st.reps} reps
                                </Text>
                                {st.isFailure ? ' • Fallo' : ''}
                              </Text>
                              {isLast && (
                                <TouchableOpacity
                                  onPress={() => handleRemoveLastSet(ex.id)}
                                  hitSlop={HIT_SLOP}
                                  accessibilityRole="button"
                                  accessibilityLabel="Deshacer última serie"
                                >
                                  <Ionicons name="backspace-outline" size={16} color="#F87171" />
                                </TouchableOpacity>
                              )}
                            </View>
                          );
                        })}
                      </View>
                    )}

                    <View style={styles.draftHeaderRow}>
                      <Text style={styles.draftTitle}>
                        Registrar Serie #{loggedSets.length + 1}
                      </Text>
                      <TouchableOpacity
                        style={[
                          styles.failureChip,
                          draft.isFailure && styles.failureChipActive,
                        ]}
                        onPress={() =>
                          updateDraftForExercise(ex, { isFailure: !draft.isFailure })
                        }
                        hitSlop={HIT_SLOP}
                        accessibilityRole="button"
                      >
                        <Ionicons
                          name="flame-outline"
                          size={13}
                          color={draft.isFailure ? COLORS.energy : COLORS.textMuted}
                        />
                        <Text
                          style={[
                            styles.failureChipText,
                            draft.isFailure && styles.failureChipTextActive,
                          ]}
                        >
                          Fallo
                        </Text>
                      </TouchableOpacity>
                    </View>

                    <View style={styles.steppersRow}>
                      {/* Control de Peso (kg) */}
                      <View style={styles.stepperBlock}>
                        <Text style={styles.stepperLabel}>
                          Peso (kg){draft.weightKg === 0 ? ' • Corporal' : ''}
                        </Text>
                        <View style={styles.stepperControls}>
                          <TouchableOpacity
                            style={styles.stepperBtn}
                            onPress={() =>
                              updateDraftForExercise(ex, {
                                weightKg: Math.max(0, draft.weightKg - 2.5),
                              })
                            }
                          >
                            <Text style={styles.stepperBtnText}>-2.5</Text>
                          </TouchableOpacity>

                          <TextInput
                            style={styles.stepperInput}
                            keyboardType="decimal-pad"
                            value={String(draft.weightKg)}
                            onChangeText={(txt) => {
                              const val = parseFloat(txt.replace(',', '.'));
                              updateDraftForExercise(ex, {
                                weightKg: Number.isNaN(val) ? 0 : val,
                              });
                            }}
                          />

                          <TouchableOpacity
                            style={styles.stepperBtn}
                            onPress={() =>
                              updateDraftForExercise(ex, {
                                weightKg: draft.weightKg + 2.5,
                              })
                            }
                          >
                            <Text style={styles.stepperBtnText}>+2.5</Text>
                          </TouchableOpacity>
                        </View>
                      </View>

                      {/* Control de Repeticiones */}
                      <View style={styles.stepperBlock}>
                        <Text style={styles.stepperLabel}>Repeticiones</Text>
                        <View style={styles.stepperControls}>
                          <TouchableOpacity
                            style={styles.stepperBtn}
                            onPress={() =>
                              updateDraftForExercise(ex, {
                                reps: Math.max(1, draft.reps - 1),
                              })
                            }
                          >
                            <Text style={styles.stepperBtnText}>-1</Text>
                          </TouchableOpacity>

                          <TextInput
                            style={styles.stepperInput}
                            keyboardType="numeric"
                            value={String(draft.reps)}
                            onChangeText={(txt) => {
                              const val = parseInt(txt, 10);
                              updateDraftForExercise(ex, {
                                reps: Number.isNaN(val) ? 1 : Math.max(1, val),
                              });
                            }}
                          />

                          <TouchableOpacity
                            style={styles.stepperBtn}
                            onPress={() =>
                              updateDraftForExercise(ex, { reps: draft.reps + 1 })
                            }
                          >
                            <Text style={styles.stepperBtnText}>+1</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    </View>

                    <TouchableOpacity
                      style={styles.logSetPrimaryBtn}
                      onPress={() => handleLogSet(ex)}
                      activeOpacity={0.85}
                    >
                      <Ionicons name="checkmark-circle" size={17} color="#020617" />
                      <Text style={styles.logSetPrimaryText}>
                        Completar Serie #{loggedSets.length + 1} + Descanso ({ex.restSeconds}s)
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {/* Botones de Video Demostrativo en YouTube */}
                  <View style={styles.youtubeRow}>
                    <TouchableOpacity
                      style={styles.ytWatchBtn}
                      onPress={() => openYouTubeVideo(ex.youtubeVideoId)}
                      activeOpacity={0.85}
                    >
                      <Ionicons name="logo-youtube" size={17} color="#EF4444" />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.ytWatchTitle} numberOfLines={1}>
                          Ver Video: {ex.youtubeTitle}
                        </Text>
                        <Text style={styles.ytWatchChannel}>
                          Canal: {ex.youtubeChannel}
                        </Text>
                      </View>
                      <Ionicons name="open-outline" size={15} color="#94A3B8" />
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.ytSearchEsBtn}
                      onPress={() =>
                        openYouTubeSearch(`${ex.name} tecnica correcta español`)
                      }
                    >
                      <Ionicons name="search" size={14} color="#38BDF8" />
                      <Text style={styles.ytSearchEsText}>+ES</Text>
                    </TouchableOpacity>
                  </View>

                  {/* Botón para abrir/cerrar el Paso a Paso completo y Errores Comunes */}
                  <TouchableOpacity
                    style={styles.expandGuideBtn}
                    onPress={() =>
                      setExpandedExerciseId(isExpanded ? null : ex.id)
                    }
                  >
                    <Ionicons
                      name={
                        isExpanded
                          ? 'chevron-up-circle-outline'
                          : 'information-circle-outline'
                      }
                      size={16}
                      color="#10B981"
                    />
                    <Text style={styles.expandGuideText}>
                      {isExpanded
                        ? 'Ocultar guía técnica detallada'
                        : 'Ver técnica paso a paso y errores a evitar'}
                    </Text>
                  </TouchableOpacity>

                  {isExpanded && (
                    <View style={styles.guideExpandedBox}>
                      <View style={styles.guideHeaderRow}>
                        <Ionicons
                          name="checkmark-circle-outline"
                          size={15}
                          color="#34D399"
                        />
                        <Text style={styles.guideSubHeader}>
                          Cómo realizarlo correctamente (Paso a Paso):
                        </Text>
                      </View>
                      {ex.stepByStep.map((step, sIdx) => (
                        <View key={sIdx} style={styles.stepRow}>
                          <Text style={styles.stepNumber}>{sIdx + 1}.</Text>
                          <Text style={styles.stepText}>{step}</Text>
                        </View>
                      ))}

                      <View style={[styles.guideHeaderRow, { marginTop: 10 }]}>
                        <Ionicons name="warning-outline" size={15} color="#F87171" />
                        <Text style={[styles.guideSubHeader, { color: '#F87171' }]}>
                          Errores comunes a evitar:
                        </Text>
                      </View>
                      {ex.commonMistakes.map((mistake, mIdx) => (
                        <View key={mIdx} style={styles.stepRow}>
                          <Text style={[styles.stepNumber, { color: '#F87171' }]}>
                            •
                          </Text>
                          <Text style={styles.mistakeText}>{mistake}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              );
            })}

            <TouchableOpacity style={styles.finishWorkoutBtn} onPress={handleFinishRoutine}>
              <Ionicons name="checkmark-done-circle" size={20} color="#020617" />
              <Text
                style={styles.finishWorkoutText}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.74}
              >
                Completar Rutina y Sumar +{routine.estimatedCalories} kcal al Gasto
              </Text>
            </TouchableOpacity>
          </View>
        </>
      )}

      {/* SECCIÓN 2: VIDEOS DE RUTINAS SIMPLIFICADAS Y CANALES POPULARES DE YOUTUBE */}
      {section === 'videos' && (
        <>
          <View style={styles.card}>
            <View style={styles.sectionTitleIconRow}>
              <Ionicons name="videocam-outline" size={18} color={COLORS.info} />
              <Text style={styles.filterLabel}>
                Rutinas Guiadas en Video (&quot;Sígueme / Paso a Paso&quot;)
              </Text>
            </View>
            <Text style={styles.routineNote}>
              Toca cualquier miniatura para abrir la rutina en YouTube desde tu dispositivo, o registra sus calorías al terminar.
            </Text>

            {FEATURED_VIDEO_ROUTINES.map((vid) => (
              <View key={vid.id} style={styles.videoRoutineCard}>
                <TouchableOpacity
                  style={styles.videoThumbContainer}
                  onPress={() => openYouTubeVideo(vid.videoId)}
                  activeOpacity={0.88}
                >
                  <Image
                    source={{
                      uri: `https://img.youtube.com/vi/${vid.videoId}/hqdefault.jpg`,
                    }}
                    style={styles.videoThumbImage}
                    resizeMode="cover"
                  />
                  <View style={styles.playOverlayButton}>
                    <Ionicons name="logo-youtube" size={28} color="#EF4444" />
                  </View>
                  <View style={styles.durationBadge}>
                    <Text style={styles.durationBadgeText}>
                      {vid.durationMinutes} min • ~{vid.estimatedCalories} kcal
                    </Text>
                  </View>
                </TouchableOpacity>

                <View style={styles.videoInfoBody}>
                  <Text style={styles.videoChannelTag}>{vid.channelName}</Text>
                  <Text style={styles.videoRoutineTitle}>{vid.title}</Text>
                  <Text style={styles.videoRoutineMeta}>{vid.level}</Text>

                  <View style={styles.videoActionsRow}>
                    <TouchableOpacity
                      style={styles.watchYoutubePrimaryBtn}
                      onPress={() => openYouTubeVideo(vid.videoId)}
                    >
                      <Ionicons name="play" size={15} color="#F8FAFC" />
                      <Text
                        style={styles.watchYoutubePrimaryText}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.74}
                      >
                        Ver en YouTube
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.logVideoWorkoutBtn}
                      onPress={() => handleLogVideoRoutine(vid)}
                    >
                      <Ionicons name="flame" size={15} color="#020617" />
                      <Text
                        style={styles.logVideoWorkoutText}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.74}
                      >
                        Sumar +{vid.estimatedCalories} kcal
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ))}
          </View>

          <View style={styles.card}>
            <View style={styles.sectionTitleIconRow}>
              <Ionicons name="trophy-outline" size={18} color={COLORS.warning} />
              <Text style={styles.filterLabel}>Canales de Fitness Recomendados</Text>
            </View>
            <Text style={styles.routineNote}>
              Seleccionados por su calidad biomecánica, claridad al explicar la técnica y rutinas sin humo.
            </Text>

            {POPULAR_FITNESS_CHANNELS.map((ch) => (
              <TouchableOpacity
                key={ch.id}
                style={styles.channelRowCard}
                onPress={() => openChannelUrl(ch.channelUrl)}
                activeOpacity={0.85}
              >
                <View style={styles.channelAvatar}>
                  <Ionicons name="logo-youtube" size={22} color="#EF4444" />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.channelTitleRow}>
                    <Text style={styles.channelName}>{ch.name}</Text>
                    <View style={styles.langPill}>
                      <Text style={styles.langPillText}>{ch.language}</Text>
                    </View>
                  </View>
                  <Text style={styles.channelSpecialty}>{ch.specialty}</Text>
                </View>
                <Ionicons name="open-outline" size={18} color="#38BDF8" />
              </TouchableOpacity>
            ))}
          </View>

          <NativeAdCard placement="feed" />
        </>
      )}

      {/* SECCIÓN 3: DEPORTES (COMPENDIUM 2024: +38 DEPORTES CON BÚSQUEDA) */}
      {section === 'sports' && (
        <View style={styles.card}>
          <Text style={styles.filterLabel}>Deportes Rápidos</Text>
          <View style={styles.sportSelectorGrid}>
            {quickSports.map((sp) => {
              const active = selectedSportId === sp.id;
              return (
                <TouchableOpacity
                  key={sp.id}
                  style={[
                    styles.sportTile,
                    active && { borderColor: sp.color, backgroundColor: '#1E293B' },
                  ]}
                  onPress={() => setSelectedSportId(sp.id)}
                >
                  <Ionicons name={sp.icon} size={24} color={sp.color} />
                  <Text
                    style={styles.sportTileName}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.75}
                  >
                    {sp.name.split(' / ')[0]}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.compendiumBox}>
            <Text style={styles.fieldLabel}>
              Explorar +38 Deportes (Compendium 2024)
            </Text>
            <View style={styles.sportSearchRow}>
              <Ionicons name="search-outline" size={16} color={COLORS.textMuted} />
              <TextInput
                style={styles.sportSearchInput}
                value={sportSearchQuery}
                onChangeText={setSportSearchQuery}
                placeholder="Buscar (ej. pádel, boxeo, bici, básquet, yoga)..."
                placeholderTextColor="#64748B"
              />
              {sportSearchQuery.length > 0 && (
                <TouchableOpacity
                  onPress={() => setSportSearchQuery('')}
                  hitSlop={HIT_SLOP}
                >
                  <Ionicons name="close-circle" size={16} color={COLORS.textMuted} />
                </TouchableOpacity>
              )}
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categoryChipRow}
            >
              {SPORT_CATEGORIES.map((cat) => {
                const active = sportCategoryFilter === cat.id;
                return (
                  <TouchableOpacity
                    key={cat.id}
                    style={[
                      styles.categoryChip,
                      active && styles.categoryChipActive,
                    ]}
                    onPress={() => setSportCategoryFilter(cat.id)}
                  >
                    <Text
                      style={[
                        styles.categoryChipText,
                        active && styles.categoryChipTextActive,
                      ]}
                    >
                      {cat.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.sportResultsRow}
            >
              {filteredSports.length === 0 ? (
                <Text style={styles.sportEmptyText}>
                  No encontramos deportes para &quot;{sportSearchQuery}&quot;.
                </Text>
              ) : (
                filteredSports.map((sp) => {
                  const active = selectedSportId === sp.id;
                  return (
                    <TouchableOpacity
                      key={sp.id}
                      style={[
                        styles.sportResultChip,
                        active && {
                          borderColor: sp.color,
                          backgroundColor: `${sp.color}20`,
                        },
                      ]}
                      onPress={() => setSelectedSportId(sp.id)}
                    >
                      <Ionicons name={sp.icon} size={15} color={sp.color} />
                      <View style={{ maxWidth: 145 }}>
                        <Text
                          style={[
                            styles.sportResultName,
                            active && { color: '#F8FAFC' },
                          ]}
                          numberOfLines={1}
                        >
                          {sp.name}
                        </Text>
                        <Text style={styles.sportResultMet}>
                          {sp.mets.moderate} MET • #{sp.compendiumCode}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
          </View>

          {selectedSportItem.supportsSoccerFormat && (
            <View style={styles.sportFieldGroup}>
              <Text style={styles.fieldLabel}>Formato de Cancha (Fútbol)</Text>
              <View style={styles.rowChips}>
                {(['5v5', '7v7', '8v8', '11v11'] as const).map((fmt) => (
                  <TouchableOpacity
                    key={fmt}
                    style={[
                      styles.choiceChip,
                      soccerFormat === fmt && styles.choiceChipActive,
                    ]}
                    onPress={() => setSoccerFormat(fmt)}
                  >
                    <Text
                      style={[
                        styles.choiceChipText,
                        soccerFormat === fmt && styles.choiceChipTextActive,
                      ]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.75}
                    >
                      Fútbol {fmt.split('v')[0]}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {selectedSportItem.supportsDistance && (
            <View style={styles.sportFieldGroup}>
              <Text style={styles.fieldLabel}>Distancia recorrida (km)</Text>
              <TextInput
                style={styles.sportInput}
                value={runDistanceKm}
                onChangeText={setRunDistanceKm}
                keyboardType="decimal-pad"
                placeholder="Ej. 5.0"
                placeholderTextColor="#64748B"
              />
            </View>
          )}

          {selectedSportItem.supportsSwimLaps && (
            <View style={styles.sportFieldGroup}>
              <Text style={styles.fieldLabel}>Largos de Pileta y Medida</Text>
              <View style={styles.rowChips}>
                <TextInput
                  style={[styles.sportInput, { flex: 1 }]}
                  value={swimLaps}
                  onChangeText={setSwimLaps}
                  keyboardType="numeric"
                  placeholder="Largos (ej. 40)"
                  placeholderTextColor="#64748B"
                />
                {([25, 50] as const).map((len) => (
                  <TouchableOpacity
                    key={len}
                    style={[
                      styles.choiceChip,
                      poolLength === len && styles.choiceChipActive,
                    ]}
                    onPress={() => setPoolLength(len)}
                  >
                    <Text
                      style={[
                        styles.choiceChipText,
                        poolLength === len && styles.choiceChipTextActive,
                      ]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.75}
                    >
                      {len}m
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          <View style={styles.twoInputsRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.fieldLabel}>Duración (minutos)</Text>
              <TextInput
                style={styles.sportInput}
                value={sportDuration}
                onChangeText={setSportDuration}
                keyboardType="numeric"
              />
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.fieldLabel}>FC Media Amazfit (bpm)</Text>
              <TextInput
                style={styles.sportInput}
                value={sportHeartRate}
                onChangeText={setSportHeartRate}
                keyboardType="numeric"
                placeholder="Opcional (ej. 150)"
                placeholderTextColor="#64748B"
              />
            </View>
          </View>

          <Text style={[styles.fieldLabel, { marginTop: 12 }]}>Intensidad de la Sesión</Text>
          <View style={styles.rowChips}>
            {[
              { key: 'low' as const, label: 'Suave / Recreativo' },
              { key: 'moderate' as const, label: 'Moderado / Sostenido' },
              { key: 'high' as const, label: 'Intenso / Competitivo' },
            ].map((intObj) => (
              <TouchableOpacity
                key={intObj.key}
                style={[
                  styles.choiceChip,
                  sportIntensity === intObj.key && styles.choiceChipActive,
                ]}
                onPress={() => setSportIntensity(intObj.key)}
              >
                <Text
                  style={[
                    styles.choiceChipText,
                    sportIntensity === intObj.key && styles.choiceChipTextActive,
                  ]}
                >
                  {intObj.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.sportSummaryBox}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.sportSummaryLabel} numberOfLines={2}>
                {selectedSportItem.name} ({profile.weightKg} kg)
              </Text>
              <Text style={styles.sportSummarySub}>
                {sportCalorieResult.method === 'keytel_hr'
                  ? `Keytel FC Real (${hrNum} bpm • Neto)`
                  : `Compendium 2024 (#${selectedSportItem.compendiumCode}) • ${sportCalorieResult.metUsed} METs (Neto)`}
              </Text>
              {selectedSportItem.note && (
                <Text style={styles.sportSummaryNote}>{selectedSportItem.note}</Text>
              )}
            </View>
            <View style={styles.sportSummaryKcalRow}>
              <Ionicons name="flame" size={18} color={COLORS.energy} />
              <Text
                style={styles.sportSummaryKcal}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.72}
              >
                {estimatedSportKcal} kcal
              </Text>
            </View>
          </View>

          <TouchableOpacity style={styles.finishWorkoutBtn} onPress={handleLogClassicSport}>
            <Ionicons name="add-circle" size={20} color="#020617" />
            <Text
              style={styles.finishWorkoutText}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.74}
            >
              Registrar Sesión Deportiva (+{estimatedSportKcal} kcal)
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Historial de Entrenamientos de Hoy */}
      <View style={styles.card}>
        <Text style={styles.filterLabel}>Sesiones Registradas Hoy</Text>
        {todayWorkouts.length === 0 ? (
          <Text style={styles.routineNote}>
            Todavía no hay sesiones registradas en el día de hoy.
          </Text>
        ) : (
          todayWorkouts.map((w) => (
            <View key={w.id} style={styles.historyRow}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.exName}>{w.title}</Text>
                <View style={styles.historyMetaRow}>
                  <Text style={styles.exMeta}>
                    {w.durationMinutes} min •{' '}
                    {w.setsCompleted ? `${w.setsCompleted} series • ` : ''}
                    {w.totalVolumeKg ? `${w.totalVolumeKg.toLocaleString()} kg • ` : ''}
                    {w.avgHeartRate ? `${w.avgHeartRate} bpm • ` : ''}
                  </Text>
                  <Ionicons
                    name={
                      w.source === 'amazfit_health_connect'
                        ? 'watch-outline'
                        : 'phone-portrait-outline'
                    }
                    size={12}
                    color={COLORS.textMuted}
                  />
                  <Text style={styles.exMeta}>
                    {w.source === 'amazfit_health_connect' ? 'Health Sync' : 'App'}
                  </Text>
                </View>
              </View>
              <Text
                style={styles.historyKcal}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.74}
              >
                -{w.caloriesBurned} kcal
              </Text>
              <TouchableOpacity
                onPress={() => removeWorkoutEntry(w.id)}
                hitSlop={HIT_SLOP}
                accessibilityRole="button"
                accessibilityLabel={`Eliminar ${w.title}`}
              >
                <Ionicons name="trash-outline" size={18} color="#EF4444" />
              </TouchableOpacity>
            </View>
          ))
        )}
      </View>
    </ScrollView>

    <RestTimerModal
      visible={restModalVisible}
      remainingSec={restTimerSec}
      totalSec={restTimerTotalSec}
      exerciseName={restContext.exerciseName}
      lastSetSummary={restContext.lastSetSummary}
      onAdjustSeconds={(delta) => {
        const nextSec = Math.max(0, restTimerSec + delta);
        setRestTimerSec(nextSec);
        setRestTimerTotalSec((t) => Math.max(15, t + delta));
        rescheduleRestNotification(nextSec, restContext.exerciseName);
      }}
      onSelectPreset={(sec) => {
        setRestTimerTotalSec(sec);
        setRestTimerSec(sec);
        rescheduleRestNotification(sec, restContext.exerciseName);
      }}
      onMinimize={() => setRestModalVisible(false)}
      onSkipOrFinish={() => {
        setRestTimerSec(0);
        setRestModalVisible(false);
        clearRestNotification();
      }}
    />

    <HeartRateMonitorModal
      visible={hrModalVisible}
      onClose={() => setHrModalVisible(false)}
    />

    <BreathingGuideModal
      visible={breathingVisible}
      initialMode={breathingMode}
      initialDurationSec={breathingDurationSec}
      onClose={() => setBreathingVisible(false)}
    />
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#020617',
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  pageTitle: {
    color: '#F8FAFC',
    fontSize: 22,
    fontWeight: '800',
  },
  pageSubtitle: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 2,
    marginBottom: 14,
  },
  topSwitch: {
    flexDirection: 'row',
    backgroundColor: '#0F172A',
    padding: 4,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1E293B',
    marginBottom: 14,
  },
  switchBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    gap: 5,
  },
  switchBtnActive: {
    backgroundColor: '#10B981',
  },
  switchBtnText: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '700',
  },
  switchBtnTextActive: {
    color: '#020617',
    fontWeight: '800',
  },
  card: {
    backgroundColor: '#0F172A',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1E293B',
    marginBottom: 14,
  },
  filterLabel: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 8,
  },
  rowChips: {
    flexDirection: 'row',
    gap: 8,
  },
  choiceChip: {
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 12,
    backgroundColor: '#020617',
    borderWidth: 1,
    borderColor: '#1E293B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceChipActive: {
    backgroundColor: '#10B981',
    borderColor: '#10B981',
  },
  choiceChipText: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  choiceChipTextActive: {
    color: '#020617',
    fontWeight: '800',
  },
  eqCard: {
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
    backgroundColor: '#020617',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#1E293B',
    alignItems: 'center',
  },
  eqCardActive: {
    borderColor: '#38BDF8',
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
  },
  eqTitle: {
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '700',
  },
  eqTitleActive: {
    color: '#38BDF8',
  },
  eqSub: {
    color: COLORS.textMuted,
    fontSize: 10,
    marginTop: 2,
    textAlign: 'center',
  },
  muscleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  muscleChip: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#020617',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1E293B',
    gap: 6,
  },
  muscleChipActive: {
    borderColor: '#10B981',
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
  },
  muscleChipText: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  muscleChipTextActive: {
    color: '#10B981',
    fontWeight: '700',
  },
  timerBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#064E3B',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#10B981',
    marginBottom: 14,
    gap: 10,
  },
  timerTitle: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '800',
  },
  timerSub: {
    color: '#A7F3D0',
    fontSize: 11,
  },
  skipTimerBtn: {
    backgroundColor: '#020617',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  skipTimerText: {
    color: '#F8FAFC',
    fontSize: 11,
    fontWeight: '700',
  },
  routineHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    gap: 10,
  },
  routineTitle: {
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '800',
  },
  routineNote: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 3,
    lineHeight: 17,
  },
  kcalBadge: {
    backgroundColor: 'rgba(249, 115, 22, 0.15)',
    borderWidth: 1,
    borderColor: '#F97316',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: 'center',
    flexShrink: 0,
    maxWidth: '34%',
    overflow: 'hidden',
  },
  kcalBadgeVal: {
    color: '#FB923C',
    fontSize: 15,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  kcalBadgeUnit: {
    color: '#FDBA74',
    fontSize: 10,
  },
  demoToolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#020617',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  demoToolbarLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    minWidth: 0,
    paddingRight: 8,
  },
  demoToolbarLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '600',
    flexShrink: 1,
  },
  animToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    gap: 5,
    flexShrink: 0,
  },
  animToggleBtnActive: {
    backgroundColor: '#38BDF8',
  },
  animToggleText: {
    color: '#38BDF8',
    fontSize: 11,
    fontWeight: '700',
  },
  exerciseCard: {
    backgroundColor: '#020617',
    borderRadius: 14,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  exerciseTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  exIndexBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#1E293B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  exIndexText: {
    color: '#38BDF8',
    fontSize: 12,
    fontWeight: '800',
  },
  exName: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '700',
  },
  exMeta: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  setCounterBtn: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    flexShrink: 0,
  },
  setCounterBtnDone: {
    backgroundColor: '#10B981',
  },
  setCounterText: {
    color: '#E2E8F0',
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  secondaryMusclesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  muscleTagPill: {
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#1E293B',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  muscleTagText: {
    color: '#94A3B8',
    fontSize: 10,
    fontWeight: '600',
  },
  dualPhotosRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  photoBox: {
    flex: 1,
    height: 128,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  demoPhoto: {
    width: '100%',
    height: '100%',
  },
  photoCaption: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    backgroundColor: 'rgba(2, 6, 23, 0.82)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  photoCaptionText: {
    color: '#F8FAFC',
    fontSize: 10,
    fontWeight: '700',
  },
  singleAnimatedWrapper: {
    height: 175,
    borderRadius: 10,
    overflow: 'hidden',
    marginTop: 10,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#38BDF866',
  },
  animatedDemoImg: {
    width: '100%',
    height: '100%',
  },
  frameLabelOverlay: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    backgroundColor: 'rgba(2, 6, 23, 0.85)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  frameLabelText: {
    color: '#38BDF8',
    fontSize: 11,
    fontWeight: '700',
  },
  exInstructions: {
    color: '#CBD5E1',
    fontSize: 12,
    marginTop: 10,
    lineHeight: 17,
  },
  exTipRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 5,
    marginTop: 5,
  },
  exTip: {
    flex: 1,
    color: '#38BDF8',
    fontSize: 11,
    fontWeight: '600',
  },
  youtubeRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  ytWatchBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#EF444455',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 8,
  },
  ytWatchTitle: {
    color: '#F8FAFC',
    fontSize: 11,
    fontWeight: '700',
  },
  ytWatchChannel: {
    color: '#94A3B8',
    fontSize: 10,
    marginTop: 1,
  },
  ytSearchEsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#1E293B',
    borderRadius: 10,
    paddingHorizontal: 10,
    gap: 3,
  },
  ytSearchEsText: {
    color: '#38BDF8',
    fontSize: 11,
    fontWeight: '800',
  },
  expandGuideBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
  },
  expandGuideText: {
    color: '#10B981',
    fontSize: 12,
    fontWeight: '700',
  },
  guideExpandedBox: {
    backgroundColor: '#0F172A',
    borderRadius: 10,
    padding: 11,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  guideHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  guideSubHeader: {
    color: '#34D399',
    fontSize: 12,
    fontWeight: '800',
  },
  stepRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 5,
  },
  stepNumber: {
    color: '#10B981',
    fontSize: 12,
    fontWeight: '800',
    width: 14,
  },
  stepText: {
    color: '#E2E8F0',
    fontSize: 12,
    lineHeight: 17,
    flex: 1,
  },
  mistakeText: {
    color: '#FCA5A5',
    fontSize: 12,
    lineHeight: 17,
    flex: 1,
  },
  videoRoutineCard: {
    backgroundColor: '#020617',
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#1E293B',
    marginTop: 12,
  },
  videoThumbContainer: {
    height: 155,
    backgroundColor: '#0F172A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoThumbImage: {
    width: '100%',
    height: '100%',
  },
  playOverlayButton: {
    position: 'absolute',
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(2, 6, 23, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#EF4444',
  },
  durationBadge: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    backgroundColor: 'rgba(2, 6, 23, 0.9)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  durationBadgeText: {
    color: '#F8FAFC',
    fontSize: 11,
    fontWeight: '700',
  },
  videoInfoBody: {
    padding: 12,
  },
  videoChannelTag: {
    color: '#EF4444',
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  videoRoutineTitle: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '800',
    marginTop: 2,
  },
  videoRoutineMeta: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 3,
  },
  videoActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  watchYoutubePrimaryBtn: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EF4444',
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: 10,
    gap: 6,
  },
  watchYoutubePrimaryText: {
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '800',
  },
  logVideoWorkoutBtn: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#10B981',
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: 10,
    gap: 5,
  },
  logVideoWorkoutText: {
    color: '#020617',
    fontSize: 12,
    fontWeight: '800',
  },
  channelRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#020617',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1E293B',
    marginTop: 10,
    gap: 10,
  },
  channelAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  channelTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  channelName: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '800',
  },
  langPill: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  langPillText: {
    color: '#38BDF8',
    fontSize: 9,
    fontWeight: '800',
  },
  channelSpecialty: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 2,
  },
  finishWorkoutBtn: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#10B981',
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: 12,
    gap: 8,
  },
  finishWorkoutText: {
    color: '#020617',
    fontSize: 13,
    fontWeight: '800',
    flexShrink: 1,
    textAlign: 'center',
  },
  sportSelectorGrid: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  sportTile: {
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
    backgroundColor: '#020617',
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1E293B',
    alignItems: 'center',
    gap: 6,
  },
  sportTileName: {
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '700',
  },
  sportFieldGroup: {
    marginBottom: 12,
  },
  fieldLabel: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
  },
  sportInput: {
    backgroundColor: '#020617',
    color: '#F8FAFC',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#1E293B',
    fontSize: 14,
    fontWeight: '600',
  },
  twoInputsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  sportSummaryBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    overflow: 'hidden',
    backgroundColor: '#020617',
    padding: 14,
    borderRadius: 14,
    marginTop: 14,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  sportSummaryLabel: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '700',
  },
  sportSummarySub: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  sportSummaryNote: {
    color: '#64748B',
    fontSize: 10,
    marginTop: 3,
  },
  compendiumBox: {
    backgroundColor: '#020617',
    borderRadius: 14,
    padding: 11,
    borderWidth: 1,
    borderColor: '#1E293B',
    marginBottom: 14,
    gap: 8,
  },
  sportSearchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#0F172A',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#1E293B',
    paddingHorizontal: 10,
    minHeight: 40,
  },
  sportSearchInput: {
    flex: 1,
    color: '#F8FAFC',
    fontSize: 12.5,
    paddingVertical: 6,
  },
  categoryChipRow: {
    gap: 6,
  },
  categoryChip: {
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#1E293B',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  categoryChipActive: {
    backgroundColor: '#10B98122',
    borderColor: '#10B981',
  },
  categoryChipText: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '700',
  },
  categoryChipTextActive: {
    color: '#10B981',
  },
  sportResultsRow: {
    gap: 8,
    paddingVertical: 2,
  },
  sportResultChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#1E293B',
    borderRadius: 11,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  sportResultName: {
    color: '#CBD5E1',
    fontSize: 11.5,
    fontWeight: '700',
  },
  sportResultMet: {
    color: '#64748B',
    fontSize: 9.5,
    fontWeight: '600',
    marginTop: 1,
  },
  sportEmptyText: {
    color: '#94A3B8',
    fontSize: 11.5,
    paddingVertical: 6,
  },
  sportSummaryKcalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 0,
    maxWidth: '44%',
  },
  sportSummaryKcal: {
    color: '#FB923C',
    fontSize: 18,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
    flexShrink: 1,
  },
  sectionTitleIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  historyMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexWrap: 'wrap',
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
    gap: 10,
  },
  historyKcal: {
    color: '#10B981',
    fontSize: 13,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    flexShrink: 0,
    maxWidth: '30%',
    marginRight: 6,
  },
  openTimerBtn: {
    backgroundColor: '#10B981',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  openTimerText: {
    color: '#020617',
    fontSize: 11,
    fontWeight: '800',
  },
  recoveryNoticeBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderWidth: 1,
    borderColor: '#F59E0B66',
    borderRadius: 14,
    padding: 12,
    marginBottom: 14,
    gap: 10,
  },
  recoveryNoticeTitle: {
    color: '#FBBF24',
    fontSize: 12,
    fontWeight: '800',
  },
  recoveryNoticeSub: {
    color: '#E2E8F0',
    fontSize: 11,
    lineHeight: 16,
    marginTop: 2,
  },
  recoveryActionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  recoveryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F59E0B',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
  },
  recoveryActionBtnText: {
    color: '#020617',
    fontSize: 11,
    fontWeight: '800',
  },
  recoverySoftBtn: {
    backgroundColor: '#020617',
    borderWidth: 1,
    borderColor: '#F59E0B66',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
  },
  recoverySoftBtnText: {
    color: '#FBBF24',
    fontSize: 11,
    fontWeight: '700',
  },
  cooldownBanner: {
    backgroundColor: 'rgba(99, 102, 241, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(99, 102, 241, 0.45)',
    borderRadius: 14,
    padding: 12,
    marginBottom: 14,
    gap: 8,
  },
  cooldownHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cooldownTitle: {
    color: '#A5B4FC',
    fontSize: 12.5,
    fontWeight: '800',
    flexShrink: 1,
  },
  cooldownSub: {
    color: '#E2E8F0',
    fontSize: 11,
    lineHeight: 16,
  },
  cooldownBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#818CF8',
    paddingVertical: 8,
    borderRadius: 10,
  },
  cooldownBtnText: {
    color: '#020617',
    fontSize: 12,
    fontWeight: '800',
  },
  routineProgressStrip: {
    flexDirection: 'row',
    backgroundColor: '#020617',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#1E293B',
    alignItems: 'center',
  },
  routineProgItem: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 4,
    overflow: 'hidden',
    alignItems: 'center',
  },
  routineProgDivider: {
    width: 1,
    height: 24,
    backgroundColor: '#1E293B',
  },
  routineProgLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '600',
  },
  routineProgVal: {
    color: '#10B981',
    fontSize: 16,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  exVolumeTag: {
    color: '#38BDF8',
    fontSize: 11,
    fontWeight: '700',
    marginTop: 6,
  },
  setLoggerBox: {
    backgroundColor: '#0F172A',
    borderRadius: 12,
    padding: 11,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  loggedSetsList: {
    gap: 6,
    marginBottom: 10,
  },
  loggedSetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#020617',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  loggedSetLabel: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '600',
  },
  loggedSetVal: {
    color: '#10B981',
    fontWeight: '800',
  },
  draftHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  draftTitle: {
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '800',
  },
  failureChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#020617',
    borderWidth: 1,
    borderColor: '#334155',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  failureChipActive: {
    backgroundColor: 'rgba(249, 115, 22, 0.18)',
    borderColor: '#F97316',
  },
  failureChipText: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '700',
  },
  failureChipTextActive: {
    color: '#FB923C',
  },
  steppersRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  stepperBlock: {
    flex: 1,
  },
  stepperLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '700',
    marginBottom: 5,
  },
  stepperControls: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#020617',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#1E293B',
    padding: 3,
    gap: 4,
  },
  stepperBtn: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 9,
    minHeight: 36,
    justifyContent: 'center',
    borderRadius: 7,
  },
  stepperBtnText: {
    color: '#38BDF8',
    fontSize: 11,
    fontWeight: '800',
  },
  stepperInput: {
    flex: 1,
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'center',
    paddingVertical: 4,
  },
  logSetPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#10B981',
    paddingVertical: 10,
    borderRadius: 10,
    gap: 6,
  },
  logSetPrimaryText: {
    color: '#020617',
    fontSize: 12,
    fontWeight: '800',
  },
  workoutHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  bleHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 0,
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.45)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginTop: 2,
  },
  bleHeaderBtnText: {
    color: '#FCA5A5',
    fontSize: 11.5,
    fontWeight: '800',
  },
});
