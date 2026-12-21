import { Linking, Platform } from 'react-native';
import { ClassicSportType, HeartRateReading, WorkoutLogEntry } from '../types';
import { calculateStepCalories, estimateSportCalories } from '../utils/energyCalculator';

export interface HealthConnectStatusInfo {
  available: boolean;
  sdkStatusCode?: number;
  reason?: string;
  needsProviderUpdate?: boolean;
}

export interface RealHealthConnectSyncResult {
  ok: boolean;
  errorReason?: string;
  grantedPermissionsCount: number;
  stepsToday: number;
  stepCalories: number;
  activeCaloriesHealthConnect?: number;
  restingHeartRate?: number;
  avgHeartRate?: number;
  latestHeartRate?: number;
  latestHeartRateAt?: string;
  minHeartRate?: number;
  maxHeartRate?: number;
  heartRateSamples: HeartRateReading[];
  sleepHours?: number;
  importedWorkouts: WorkoutLogEntry[];
  syncedAt: string;
}

function loadHealthConnect(): typeof import('react-native-health-connect') | null {
  if (Platform.OS !== 'android') return null;
  try {
    const dynamicRequire: (name: string) => unknown = eval('require');
    return dynamicRequire('react-native-health-connect') as typeof import('react-native-health-connect');
  } catch {
    return null;
  }
}

export async function getHealthConnectStatus(): Promise<HealthConnectStatusInfo> {
  if (Platform.OS !== 'android') {
    return {
      available: false,
      reason: 'Android Health Connect solo está disponible en dispositivos Android.',
    };
  }

  const hc = loadHealthConnect();
  if (!hc || typeof hc.getSdkStatus !== 'function') {
    return {
      available: false,
      reason: 'Módulo nativo react-native-health-connect no compilado en este entorno.',
    };
  }

  try {
    const status = await hc.getSdkStatus();
    if (status === hc.SdkAvailabilityStatus.SDK_AVAILABLE) {
      return { available: true, sdkStatusCode: status };
    }
    if (status === hc.SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) {
      return {
        available: false,
        sdkStatusCode: status,
        needsProviderUpdate: true,
        reason: 'Health Connect requiere actualización o activación desde Google Play.',
      };
    }
    return {
      available: false,
      sdkStatusCode: status,
      reason: 'Health Connect no está disponible en este dispositivo Android.',
    };
  } catch (err: any) {
    return {
      available: false,
      reason: err?.message || 'No se pudo consultar el estado de Health Connect.',
    };
  }
}

export async function openHealthConnectAppSettings(): Promise<void> {
  const hc = loadHealthConnect();
  try {
    if (hc && typeof hc.openHealthConnectSettings === 'function') {
      hc.openHealthConnectSettings();
      return;
    }
  } catch {
    // Fallback al Play Store o ajustes
  }
  await Linking.openSettings().catch(() => {});
}

export async function openZeppAppOrStore(): Promise<void> {
  const zeppPackage = 'com.huami.watch.hmwatchmanager';
  try {
    await Linking.openURL(`market://details?id=${zeppPackage}`);
  } catch {
    await Linking.openURL(
      `https://play.google.com/store/apps/details?id=${zeppPackage}`
    ).catch(() => {});
  }
}

function mapExerciseTypeToSport(
  exerciseType: number,
  ExerciseTypeMap: typeof import('react-native-health-connect').ExerciseType
): { sportType: ClassicSportType; label: string } {
  switch (exerciseType) {
    case ExerciseTypeMap.RUNNING:
    case ExerciseTypeMap.RUNNING_TREADMILL:
      return { sportType: 'running', label: 'Running' };
    case ExerciseTypeMap.SWIMMING_POOL:
    case ExerciseTypeMap.SWIMMING_OPEN_WATER:
      return { sportType: 'swimming', label: 'Natación' };
    case ExerciseTypeMap.SOCCER:
      return { sportType: 'soccer', label: 'Fútbol' };
    case ExerciseTypeMap.WALKING:
    case ExerciseTypeMap.HIKING:
      return { sportType: 'walking', label: 'Caminata' };
    case ExerciseTypeMap.BIKING:
    case ExerciseTypeMap.BIKING_STATIONARY:
      return { sportType: 'cycling', label: 'Ciclismo' };
    case ExerciseTypeMap.TENNIS:
    case ExerciseTypeMap.BADMINTON:
    case ExerciseTypeMap.SQUASH:
    case ExerciseTypeMap.TABLE_TENNIS:
      return { sportType: 'racket', label: 'Deporte de raqueta' };
    case ExerciseTypeMap.BOXING:
    case ExerciseTypeMap.MARTIAL_ARTS:
      return { sportType: 'combat', label: 'Combate' };
    case ExerciseTypeMap.BASKETBALL:
    case ExerciseTypeMap.VOLLEYBALL:
    case ExerciseTypeMap.RUGBY:
    case ExerciseTypeMap.HANDBALL:
      return { sportType: 'team', label: 'Deporte de equipo' };
    default:
      return { sportType: 'weights', label: 'Entrenamiento' };
  }
}

/**
 * Sincronización 100% real con Android Health Connect (Zepp / Amazfit).
 * No devuelve valores inventados ni mockups si no hay registros o permisos.
 */
export async function syncRealAmazfitHealthConnect(
  weightKg: number
): Promise<RealHealthConnectSyncResult> {
  const now = new Date();
  const syncedAt = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const emptyFail = (errorReason: string): RealHealthConnectSyncResult => ({
    ok: false,
    errorReason,
    grantedPermissionsCount: 0,
    stepsToday: 0,
    stepCalories: 0,
    heartRateSamples: [],
    importedWorkouts: [],
    syncedAt,
  });

  const statusInfo = await getHealthConnectStatus();
  if (!statusInfo.available) {
    return emptyFail(statusInfo.reason || 'Health Connect no disponible.');
  }

  const hc = loadHealthConnect();
  if (!hc) {
    return emptyFail('No se encontró el módulo nativo de Health Connect.');
  }

  try {
    const initialized = await hc.initialize();
    if (!initialized) {
      return emptyFail('No se pudo inicializar Health Connect en este teléfono.');
    }

    const granted = await hc.requestPermission([
      { accessType: 'read', recordType: 'Steps' },
      { accessType: 'read', recordType: 'ActiveCaloriesBurned' },
      { accessType: 'read', recordType: 'TotalCaloriesBurned' },
      { accessType: 'read', recordType: 'HeartRate' },
      { accessType: 'read', recordType: 'RestingHeartRate' },
      { accessType: 'read', recordType: 'SleepSession' },
      { accessType: 'read', recordType: 'ExerciseSession' },
    ]);

    const grantedTypes = new Set<string>(
      (granted || [])
        .map((p) => ('recordType' in p ? String(p.recordType) : ''))
        .filter(Boolean)
    );

    if (grantedTypes.size === 0) {
      return emptyFail(
        'No otorgaste permisos en Health Connect. Abre Health Connect y permite lectura para ArgonFit.'
      );
    }

    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);
    const sleepStart = new Date(startOfDay.getTime() - 12 * 3600 * 1000);

    const todayFilter = {
      operator: 'between' as const,
      startTime: startOfDay.toISOString(),
      endTime: now.toISOString(),
    };
    const sleepFilter = {
      operator: 'between' as const,
      startTime: sleepStart.toISOString(),
      endTime: now.toISOString(),
    };

    const [
      stepsAgg,
      stepsRecs,
      activeCalAgg,
      heartRateRecs,
      restingHrRecs,
      sleepRecs,
      exerciseRecs,
    ] = await Promise.all([
      grantedTypes.has('Steps')
        ? hc
            .aggregateRecord({ recordType: 'Steps', timeRangeFilter: todayFilter })
            .catch(() => null)
        : Promise.resolve(null),
      grantedTypes.has('Steps')
        ? hc.readRecords('Steps', { timeRangeFilter: todayFilter }).catch(() => null)
        : Promise.resolve(null),
      grantedTypes.has('ActiveCaloriesBurned')
        ? hc
            .aggregateRecord({
              recordType: 'ActiveCaloriesBurned',
              timeRangeFilter: todayFilter,
            })
            .catch(() => null)
        : Promise.resolve(null),
      grantedTypes.has('HeartRate')
        ? hc.readRecords('HeartRate', { timeRangeFilter: todayFilter }).catch(() => null)
        : Promise.resolve(null),
      grantedTypes.has('RestingHeartRate')
        ? hc
            .readRecords('RestingHeartRate', { timeRangeFilter: todayFilter })
            .catch(() => null)
        : Promise.resolve(null),
      grantedTypes.has('SleepSession')
        ? hc.readRecords('SleepSession', { timeRangeFilter: sleepFilter }).catch(() => null)
        : Promise.resolve(null),
      grantedTypes.has('ExerciseSession')
        ? hc
            .readRecords('ExerciseSession', { timeRangeFilter: todayFilter })
            .catch(() => null)
        : Promise.resolve(null),
    ]);

    // 1. Pasos reales: priorizar origen Zepp/Amazfit si existe para evitar duplicar con pasos del celular
    const rawStepRecords = stepsRecs?.records || [];
    const zeppStepRecords = rawStepRecords.filter((rec) => {
      const origin = String(rec?.metadata?.dataOrigin || '').toLowerCase();
      return origin.includes('huami') || origin.includes('zepp') || origin.includes('amazfit');
    });

    let stepsToday = 0;
    if (zeppStepRecords.length > 0) {
      stepsToday = Math.round(
        zeppStepRecords.reduce((sum, r) => sum + (Number(r.count) || 0), 0)
      );
    } else if (typeof stepsAgg?.COUNT_TOTAL === 'number') {
      stepsToday = Math.round(stepsAgg.COUNT_TOTAL);
    } else {
      stepsToday = Math.round(
        rawStepRecords.reduce((sum, r) => sum + (Number(r.count) || 0), 0)
      );
    }

    // 2. Calorías activas reales
    const activeKcalRaw = activeCalAgg?.ACTIVE_CALORIES_TOTAL?.inKilocalories;
    const activeCaloriesHealthConnect =
      typeof activeKcalRaw === 'number' && activeKcalRaw > 0
        ? Math.round(activeKcalRaw)
        : undefined;
    const stepCalories =
      activeCaloriesHealthConnect ?? calculateStepCalories(stepsToday, weightKg);

    // 3. Frecuencia cardíaca real (BPM)
    const rawSamples = (heartRateRecs?.records || [])
      .flatMap((rec) =>
        Array.isArray(rec.samples)
          ? rec.samples.map((s) => ({
              timeMs: s?.time ? new Date(s.time).getTime() : 0,
              timeIso: s?.time || '',
              bpm: Math.round(Number(s?.beatsPerMinute) || 0),
            }))
          : []
      )
      .filter((s) => s.bpm > 25 && s.bpm < 245 && s.timeMs > 0)
      .sort((a, b) => a.timeMs - b.timeMs);

    const heartRateSamples: HeartRateReading[] = rawSamples.slice(-24).map((s) => ({
      timestamp: new Date(s.timeMs).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
      bpm: s.bpm,
      source: 'health_connect',
    }));

    const latestSample = rawSamples[rawSamples.length - 1];
    const avgHeartRate =
      rawSamples.length > 0
        ? Math.round(rawSamples.reduce((sum, s) => sum + s.bpm, 0) / rawSamples.length)
        : undefined;
    const minHeartRate =
      rawSamples.length > 0 ? Math.min(...rawSamples.map((s) => s.bpm)) : undefined;
    const maxHeartRate =
      rawSamples.length > 0 ? Math.max(...rawSamples.map((s) => s.bpm)) : undefined;

    const rhrRecords = restingHrRecs?.records || [];
    const latestRhrRecord = rhrRecords[rhrRecords.length - 1];
    const restingHeartRate =
      latestRhrRecord && typeof latestRhrRecord.beatsPerMinute === 'number'
        ? Math.round(latestRhrRecord.beatsPerMinute)
        : undefined;

    // 4. Sueño real
    const sleepMs = (sleepRecs?.records || []).reduce((sum, rec) => {
      if (!rec?.startTime || !rec?.endTime) return sum;
      const diff = new Date(rec.endTime).getTime() - new Date(rec.startTime).getTime();
      return sum + Math.max(0, diff);
    }, 0);
    const sleepHours =
      sleepMs > 0 ? Number((sleepMs / (3600 * 1000)).toFixed(1)) : undefined;

    // 5. Entrenamientos reales (ExerciseSession)
    const todayIsoDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(now.getDate()).padStart(2, '0')}`;

    const importedWorkouts: WorkoutLogEntry[] = (exerciseRecs?.records || [])
      .map((ex, idx) => {
        const startMs = new Date(ex.startTime).getTime();
        const endMs = new Date(ex.endTime).getTime();
        const durationMinutes = Math.max(1, Math.round((endMs - startMs) / 60000));
        const { sportType, label } = mapExerciseTypeToSport(
          ex.exerciseType,
          hc.ExerciseType
        );

        const sessionHrSamples = rawSamples.filter(
          (s) => s.timeMs >= startMs && s.timeMs <= endMs
        );
        const sessionAvgHr =
          sessionHrSamples.length > 0
            ? Math.round(
                sessionHrSamples.reduce((sum, s) => sum + s.bpm, 0) /
                  sessionHrSamples.length
              )
            : undefined;
        const sessionMaxHr =
          sessionHrSamples.length > 0
            ? Math.max(...sessionHrSamples.map((s) => s.bpm))
            : undefined;

        const caloriesBurned = estimateSportCalories({
          sportType,
          durationMinutes,
          weightKg,
          intensity:
            sessionAvgHr && sessionAvgHr >= 145
              ? 'high'
              : durationMinutes >= 25
              ? 'moderate'
              : 'low',
          avgHeartRate: sessionAvgHr,
        });

        const origin = String(ex?.metadata?.dataOrigin || '');
        const isZepp =
          origin.toLowerCase().includes('huami') ||
          origin.toLowerCase().includes('zepp') ||
          origin.toLowerCase().includes('amazfit');

        return {
          id: `hc-${ex.metadata?.id || `${startMs}-${idx}`}`,
          externalId: ex.metadata?.id || `hc-session-${ex.startTime}`,
          date: todayIsoDate,
          timestamp: new Date(startMs).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
          title: ex.title?.trim() || `${label} (${isZepp ? 'Amazfit' : 'Health Connect'})`,
          sportType,
          durationMinutes,
          caloriesBurned,
          avgHeartRate: sessionAvgHr,
          maxHeartRate: sessionMaxHr,
          intensity:
            sessionAvgHr && sessionAvgHr >= 145 ? ('high' as const) : ('moderate' as const),
          source: 'amazfit_health_connect' as const,
        };
      })
      .filter((w) => w.durationMinutes >= 3);

    return {
      ok: true,
      grantedPermissionsCount: grantedTypes.size,
      stepsToday,
      stepCalories,
      activeCaloriesHealthConnect,
      restingHeartRate,
      avgHeartRate,
      latestHeartRate: latestSample?.bpm,
      latestHeartRateAt: latestSample
        ? new Date(latestSample.timeMs).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })
        : undefined,
      minHeartRate,
      maxHeartRate,
      heartRateSamples,
      sleepHours,
      importedWorkouts,
      syncedAt,
    };
  } catch (err: any) {
    return emptyFail(err?.message || 'Error leyendo registros de Android Health Connect.');
  }
}
