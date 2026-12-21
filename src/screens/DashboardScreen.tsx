import React, { useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ActivityIndicator,
} from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { useFitness } from '../context/FitnessContext';
import { AppTabKey, BreathingModeId } from '../types';
import {
  CALORIE_GOAL_OPTIONS,
  calculateDynamicTDEE,
  calculateMacroTargets,
  resolveGoalOptionId,
} from '../utils/energyCalculator';
import {
  FASTING_PROTOCOLS,
  formatDurationHMS,
  getMetabolicStage,
} from '../utils/fastingCalculator';
import {
  assessRecoveryAndStress,
  BREATHING_PROTOCOLS,
} from '../utils/mindfulnessProtocols';
import {
  openHealthConnectAppSettings,
  openZeppAppOrStore,
} from '../services/healthConnectService';
import { BreathingGuideModal } from '../components/BreathingGuideModal';
import { HeartRateMonitorModal } from '../components/HeartRateMonitorModal';
import { COLORS, HIT_SLOP } from '../theme/tokens';

interface Props {
  onNavigate: (tab: AppTabKey) => void;
}

export const DashboardScreen: React.FC<Props> = ({ onNavigate }) => {
  const {
    profile,
    foods,
    todayFoods,
    todayWorkouts,
    todayMetrics,
    fasting,
    todayMindfulnessMinutes,
    liveBleBpm,
    bleConnectedDeviceName,
    addWater,
    triggerAmazfitSync,
  } = useFitness();

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [breathingModalVisible, setBreathingModalVisible] = useState(false);
  const [breathingMode, setBreathingMode] = useState<BreathingModeId>('recovery');
  const [hrModalVisible, setHrModalVisible] = useState(false);

  const readiness = assessRecoveryAndStress(
    todayMetrics,
    foods.slice(0, 20),
    todayMindfulnessMinutes
  );

  useEffect(() => {
    if (!fasting.activeSession) return;
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [fasting.activeSession]);

  const activeFast = fasting.activeSession;
  const fastElapsedMs = activeFast
    ? Math.max(0, nowMs - new Date(activeFast.startedAt).getTime())
    : 0;
  const fastStage = getMetabolicStage(fastElapsedMs / (3600 * 1000)).current;
  const selectedProto =
    FASTING_PROTOCOLS.find((p) => p.id === fasting.selectedProtocol) || FASTING_PROTOCOLS[1];
  const fastTargetHours = activeFast
    ? activeFast.targetHours
    : fasting.selectedProtocol === 'custom'
    ? fasting.customFastingHours
    : selectedProto.fastHours;

  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [showWatchMenu, setShowWatchMenu] = useState(false);

  const consumedCalories = todayFoods.reduce((sum, f) => sum + f.calories, 0);
  const consumedProtein = todayFoods.reduce((sum, f) => sum + f.proteinG, 0);
  const consumedCarbs = todayFoods.reduce((sum, f) => sum + f.carbsG, 0);
  const consumedFat = todayFoods.reduce((sum, f) => sum + f.fatG, 0);

  const tdee = calculateDynamicTDEE(
    profile,
    todayMetrics.steps,
    todayWorkouts,
    todayMetrics.activeCaloriesHealthConnect
  );
  const macroTargets = calculateMacroTargets(profile, tdee.dailyTargetCalories);
  const activeGoalMeta = CALORIE_GOAL_OPTIONS[resolveGoalOptionId(profile)];

  const currentHour = new Date().getHours();
  const timeGreeting =
    currentHour < 12 ? 'Buenos días' : currentHour < 19 ? 'Buenas tardes' : 'Buenas noches';

  const remainingCalories = tdee.dailyTargetCalories - consumedCalories;
  const netEnergyBalance = consumedCalories - tdee.totalBurned;

  // Configuración del anillo SVG
  const size = 172;
  const strokeWidth = 14;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.min(1.15, Math.max(0, consumedCalories / tdee.dailyTargetCalories));
  const strokeDashoffset = circumference - Math.min(1, progress) * circumference;

  const handleAmazfitSync = async () => {
    setSyncing(true);
    setSyncMessage(null);
    try {
      const res = await triggerAmazfitSync();
      setSyncMessage(res.message);
      if (res.ok) {
        setShowWatchMenu(false);
      }
    } finally {
      setSyncing(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Top Header + Smartwatch Status */}
      <View style={styles.headerRow}>
        <View style={{ flex: 1, minWidth: 0, paddingRight: 8 }}>
          <Text style={styles.greeting}>
            {timeGreeting}, {profile.name}
          </Text>
          <Text style={styles.subtitle}>
            {activeGoalMeta.shortTitle} • Mantenimiento {tdee.baselineMaintenance} kcal
          </Text>
        </View>

        <TouchableOpacity
          style={styles.watchBadge}
          onPress={() => setShowWatchMenu((v) => !v)}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="Configurar sincronización con reloj y Health Connect"
          accessibilityState={{ expanded: showWatchMenu }}
        >
          <View
            style={[
              styles.watchDot,
              !profile.amazfitConnected && { backgroundColor: COLORS.textMuted },
            ]}
          />
          <Ionicons
            name="watch-outline"
            size={16}
            color={profile.amazfitConnected ? COLORS.primary : COLORS.textMuted}
          />
          <Text style={styles.watchBadgeText}>
            {profile.amazfitConnected ? 'Health Sync' : 'Desconectado'}
          </Text>
          <Ionicons
            name={showWatchMenu ? 'chevron-up' : 'chevron-down'}
            size={14}
            color={COLORS.textMuted}
          />
        </TouchableOpacity>
      </View>

      {/* Panel Desplegable de Sincronización con Smartwatch / Health Connect */}
      {showWatchMenu && (
        <View style={styles.watchPanel}>
          <View style={styles.watchPanelHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.watchPanelTitle}>
                Sincronización Health Connect / Smartwatch
              </Text>
              <Text style={styles.watchPanelSub}>
                Último sync: {profile.lastHealthConnectSync || 'Sin sincronizar'} • FC Reposo:{' '}
                {todayMetrics.restingHeartRate || '--'} bpm
              </Text>
            </View>
            {syncing && <ActivityIndicator color={COLORS.primary} size="small" />}
          </View>

          <View style={styles.syncButtonsGrid}>
            <TouchableOpacity
              style={styles.syncActionBtn}
              onPress={handleAmazfitSync}
              disabled={syncing}
              accessibilityRole="button"
            >
              <Ionicons name="sync-outline" size={16} color={COLORS.primary} />
              <Text style={styles.syncActionText}>Sincronizar Health Connect</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.syncActionBtn}
              onPress={() => {
                setShowWatchMenu(false);
                setHrModalVisible(true);
              }}
              accessibilityRole="button"
            >
              <Ionicons name="heart-outline" size={16} color={COLORS.danger} />
              <Text style={styles.syncActionText}>Pulso BLE en Vivo</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.syncActionBtn}
              onPress={() => {
                void openHealthConnectAppSettings();
              }}
              accessibilityRole="button"
            >
              <Ionicons name="shield-checkmark-outline" size={16} color={COLORS.info} />
              <Text style={styles.syncActionText}>Permisos Health Connect</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.syncActionBtn}
              onPress={() => {
                void openZeppAppOrStore();
              }}
              accessibilityRole="button"
            >
              <Ionicons name="watch-outline" size={16} color={COLORS.warning} />
              <Text style={styles.syncActionText}>Abrir App Zepp</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.watchDemoNote}>
            En Zepp activa Perfil → Cuentas de terceros → Health Connect, o activa Difusión de
            frecuencia cardíaca en el reloj para ver tus BPM en vivo aquí.
          </Text>
        </View>
      )}

      {syncMessage && (
        <View style={styles.syncBanner}>
          <Ionicons name="checkmark-circle" size={18} color="#10B981" />
          <Text style={styles.syncBannerText}>{syncMessage}</Text>
        </View>
      )}

      {/* Main Energy Card (Consumed vs TDEE vs Net) */}
      <View style={styles.heroCard}>
        <View style={styles.ringRow}>
          {/* Left Metrics */}
          <View style={styles.sideMetrics}>
            <View style={styles.metricBlock}>
              <View style={styles.metricHeader}>
                <Ionicons name="restaurant-outline" size={14} color="#38BDF8" />
                <Text style={styles.metricLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>CONSUMIDAS</Text>
              </View>
              <Text style={styles.metricValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{consumedCalories}</Text>
              <Text style={styles.metricUnit} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>kcal hoy</Text>
            </View>

            <View style={styles.metricBlock}>
              <View style={styles.metricHeader}>
                <Ionicons name="flame-outline" size={14} color="#F97316" />
                <Text style={styles.metricLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>GASTO TOTAL</Text>
              </View>
              <Text style={[styles.metricValue, { color: '#FB923C' }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                {tdee.totalBurned}
              </Text>
              <Text style={styles.metricUnit} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                TMB {tdee.bmr} + Act {tdee.neatStepsCalories + tdee.workoutCalories}
              </Text>
            </View>
          </View>

          {/* Center SVG Ring */}
          <View style={styles.ringContainer}>
            <Svg width={size} height={size}>
              <Circle
                stroke="#1E293B"
                fill="none"
                cx={size / 2}
                cy={size / 2}
                r={radius}
                strokeWidth={strokeWidth}
              />
              <Circle
                stroke={remainingCalories >= 0 ? '#10B981' : '#EF4444'}
                fill="none"
                cx={size / 2}
                cy={size / 2}
                r={radius}
                strokeWidth={strokeWidth}
                strokeDasharray={`${circumference} ${circumference}`}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
              />
            </Svg>
            <View style={[styles.ringCenterText, { width: size - strokeWidth * 2 - 14 }]}>
              <Text
                style={styles.ringRemainingNumber}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.68}
              >
                {Math.abs(remainingCalories)}
              </Text>
              <Text
                style={styles.ringRemainingLabel}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
              >
                {remainingCalories >= 0 ? 'kcal disponibles' : 'kcal sobre meta'}
              </Text>
              <View
                style={[
                  styles.netPill,
                  {
                    backgroundColor:
                      netEnergyBalance <= 0
                        ? 'rgba(16, 185, 129, 0.16)'
                        : 'rgba(245, 158, 11, 0.16)',
                  },
                ]}
              >
                <Text
                  style={[
                    styles.netPillText,
                    { color: netEnergyBalance <= 0 ? '#34D399' : '#FBBF24' },
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.7}
                >
                  Neto: {netEnergyBalance > 0 ? `+${netEnergyBalance}` : netEnergyBalance} kcal
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Breakdown of Energy Expenditure */}
        <View style={styles.expenditureStrip}>
          <View style={styles.expItem}>
            <Text style={styles.expTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>Metabolismo Basal</Text>
            <Text style={styles.expVal} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>{tdee.bmr} kcal</Text>
          </View>
          <View style={styles.expDivider} />
          <View style={styles.expItem}>
            <Text style={styles.expTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>NEAT + Pasos</Text>
            <Text style={styles.expVal} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>{tdee.neatStepsCalories} kcal</Text>
          </View>
          <View style={styles.expDivider} />
          <View style={styles.expItem}>
            <Text style={styles.expTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>Deporte / Rutinas</Text>
            <Text style={[styles.expVal, { color: '#10B981' }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
              +{tdee.workoutCalories} kcal
            </Text>
          </View>
        </View>

        {/* Macros Bars */}
        <View style={styles.macrosRow}>
          <View style={styles.macroCol}>
            <View style={styles.macroLabelRow}>
              <Text style={styles.macroName} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>Proteína</Text>
              <Text style={styles.macroVal} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                {consumedProtein}/{macroTargets.proteinG}g
              </Text>
            </View>
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${Math.min(100, (consumedProtein / macroTargets.proteinG) * 100)}%`,
                    backgroundColor: '#38BDF8',
                  },
                ]}
              />
            </View>
          </View>

          <View style={styles.macroCol}>
            <View style={styles.macroLabelRow}>
              <Text style={styles.macroName} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>Carbos</Text>
              <Text style={styles.macroVal} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                {consumedCarbs}/{macroTargets.carbsG}g
              </Text>
            </View>
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${Math.min(100, (consumedCarbs / macroTargets.carbsG) * 100)}%`,
                    backgroundColor: '#10B981',
                  },
                ]}
              />
            </View>
          </View>

          <View style={styles.macroCol}>
            <View style={styles.macroLabelRow}>
              <Text style={styles.macroName} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>Grasas</Text>
              <Text style={styles.macroVal} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                {consumedFat}/{macroTargets.fatG}g
              </Text>
            </View>
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${Math.min(100, (consumedFat / macroTargets.fatG) * 100)}%`,
                    backgroundColor: '#F59E0B',
                  },
                ]}
              />
            </View>
          </View>
        </View>
      </View>

      {/* Quick Action Cards: Steps (Real Health Connect) + Hydration */}
      <View style={styles.twoColGrid}>
        <View style={styles.statCard}>
          <View style={styles.statCardHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, flex: 1, minWidth: 0 }}>
              <Ionicons name="footsteps" size={18} color="#10B981" />
              <Text style={styles.statCardTag} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>Pasos Hoy</Text>
            </View>
            <TouchableOpacity
              style={styles.syncChipBtn}
              onPress={handleAmazfitSync}
              disabled={syncing}
              hitSlop={HIT_SLOP}
              accessibilityRole="button"
              accessibilityLabel="Sincronizar pasos reales desde Health Connect"
            >
              <Ionicons name="sync-outline" size={12} color={COLORS.primary} />
              <Text style={styles.syncChipText}>{syncing ? '...' : 'Sync'}</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.statBigValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.68}>
            {todayMetrics.steps.toLocaleString()}
          </Text>
          <Text style={styles.statSubtext} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
            Meta: {profile.stepGoal.toLocaleString()} • {todayMetrics.stepCalories} kcal
          </Text>
          <View style={[styles.progressTrack, { marginTop: 8 }]}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${Math.min(100, (todayMetrics.steps / Math.max(1, profile.stepGoal)) * 100)}%`,
                  backgroundColor: '#10B981',
                },
              ]}
            />
          </View>
        </View>

        <View style={styles.statCard}>
          <View style={styles.statCardHeader}>
            <Ionicons name="water" size={20} color="#38BDF8" />
            <Text style={[styles.statCardTag, { color: '#38BDF8', flex: 1 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>Hidratación</Text>
          </View>
          <Text style={styles.statBigValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.68}>{todayMetrics.waterMl} ml</Text>
          <Text style={styles.statSubtext} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
            Meta: {profile.waterGoalMl} ml ({Math.round(todayMetrics.waterMl / 250)} vasos)
          </Text>
          <View style={styles.waterBtnRow}>
            <TouchableOpacity
              style={styles.waterBtnSecondary}
              onPress={() => addWater(-250)}
              hitSlop={HIT_SLOP}
              accessibilityRole="button"
              accessibilityLabel="Restar 250 mililitros de agua"
            >
              <Text
                style={styles.waterBtnText}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.72}
              >
                -250
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.waterBtnPrimary}
              onPress={() => addWater(250)}
              hitSlop={HIT_SLOP}
              accessibilityRole="button"
              accessibilityLabel="Sumar 250 mililitros de agua"
            >
              <Text
                style={styles.waterBtnPrimaryText}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.72}
              >
                +250 ml
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Tarjeta Compacta de Ayuno Intermitente */}
      <TouchableOpacity
        style={styles.fastingSummaryCard}
        onPress={() => onNavigate('fasting')}
        activeOpacity={0.85}
      >
        <View
          style={[
            styles.fastingIconCircle,
            {
              backgroundColor: activeFast
                ? `${fastStage.color}22`
                : 'rgba(148, 163, 184, 0.14)',
            },
          ]}
        >
          <Ionicons
            name={activeFast ? fastStage.icon : 'timer-outline'}
            size={20}
            color={activeFast ? fastStage.color : '#94A3B8'}
          />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.fastingCardTitle}>
            {activeFast
              ? `Ayuno ${activeFast.protocol} en curso • ${formatDurationHMS(fastElapsedMs)}`
              : `Ayuno Intermitente (${fastTargetHours}:${Math.max(0, 24 - fastTargetHours)})`}
          </Text>
          <Text style={styles.fastingCardSub}>
            {activeFast
              ? `${fastStage.title} • Meta ${activeFast.targetHours}h`
              : 'Listo para iniciar ventana de ayuno'}
          </Text>
        </View>
        <View style={styles.fastingCtaPill}>
          <Text style={styles.fastingCtaText}>
            {activeFast ? 'Ver' : 'Iniciar'}
          </Text>
        </View>
      </TouchableOpacity>

      {/* Tarjeta de Pulsaciones por Minuto (Smartwatch Amazfit BLE / Health Connect) */}
      <TouchableOpacity
        style={styles.hrCard}
        onPress={() => setHrModalVisible(true)}
        activeOpacity={0.85}
      >
        <View style={styles.hrIconCircle}>
          <Ionicons name="heart" size={20} color={COLORS.danger} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.hrTitle}>
            Pulsaciones:{' '}
            {liveBleBpm !== null
              ? `${liveBleBpm} BPM (En vivo • ${bleConnectedDeviceName})`
              : todayMetrics.latestHeartRate !== undefined
              ? `${todayMetrics.latestHeartRate} BPM (${todayMetrics.latestHeartRateAt || 'hoy'})`
              : '-- BPM'}
          </Text>
          <Text style={styles.hrSub}>
            Reposo: {todayMetrics.restingHeartRate ?? '--'} bpm • Prom:{' '}
            {todayMetrics.avgHeartRate ?? '--'} • Máx: {todayMetrics.maxHeartRate ?? '--'}
          </Text>
        </View>
        <View style={styles.hrBtnPill}>
          <Ionicons name="bluetooth-outline" size={13} color={COLORS.danger} />
          <Text style={styles.hrBtnText}>{liveBleBpm ? 'En vivo' : 'Medir BPM'}</Text>
        </View>
      </TouchableOpacity>

      <HeartRateMonitorModal
        visible={hrModalVisible}
        onClose={() => setHrModalVisible(false)}
      />

      {/* Tarjeta Compacta de Mindfulness y Recuperación */}
      <View style={styles.mindfulnessCard}>
        <View style={styles.mindfulnessTopRow}>
          <View style={styles.mindfulnessTitleWrap}>
            <Ionicons name="leaf" size={18} color={readiness.accentColor} />
            <View style={{ flex: 1 }}>
              <Text style={styles.mindfulnessTitle}>
                Mindfulness y Recuperación •{' '}
                {readiness.score !== null
                  ? `${readiness.score}/100 (${readiness.statusLabel})`
                  : readiness.statusLabel}
              </Text>
              <Text style={styles.mindfulnessSub}>
                {todayMindfulnessMinutes} min hoy • Sueño{' '}
                {readiness.sleepHoursUsed !== null
                  ? `${readiness.sleepHoursUsed.toFixed(1)}h`
                  : '--'}{' '}
                • FC {readiness.restingHrUsed !== null ? `${readiness.restingHrUsed} bpm` : '--'}
              </Text>
            </View>
          </View>
          <TouchableOpacity
            onPress={() => onNavigate('mindfulness')}
            hitSlop={HIT_SLOP}
            style={styles.mindfulnessMoreBtn}
          >
            <Text style={styles.mindfulnessMoreText}>Abrir</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.mindfulnessQuickRow}>
          {(['recovery', 'fasting_craving', 'pre_sleep'] as BreathingModeId[]).map((modeId) => {
            const proto = BREATHING_PROTOCOLS[modeId];
            return (
              <TouchableOpacity
                key={modeId}
                style={[styles.mindfulnessQuickBtn, { borderColor: `${proto.color}66` }]}
                onPress={() => {
                  setBreathingMode(modeId);
                  setBreathingModalVisible(true);
                }}
              >
                <Ionicons name={proto.icon} size={14} color={proto.color} />
                <Text
                  style={[styles.mindfulnessQuickText, { color: proto.color }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.72}
                >
                  {proto.shortLabel} {proto.cadenceLabel}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <BreathingGuideModal
        visible={breathingModalVisible}
        initialMode={breathingMode}
        onClose={() => setBreathingModalVisible(false)}
      />

      {/* Shortcut CTA Buttons */}
      <View style={styles.ctaRow}>
        <TouchableOpacity
          style={[styles.ctaButton, { backgroundColor: '#10B981' }]}
          onPress={() => onNavigate('nutrition')}
        >
          <Ionicons name="camera-outline" size={20} color="#020617" />
          <Text style={styles.ctaButtonDarkText}>Registrar Comida IA / Escáner</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.ctaButton, { backgroundColor: '#1E293B', borderWidth: 1, borderColor: '#334155' }]}
          onPress={() => onNavigate('workouts')}
        >
          <Ionicons name="barbell-outline" size={20} color="#38BDF8" />
          <Text style={styles.ctaButtonLightText}>Rutinas y Deportes</Text>
        </TouchableOpacity>
      </View>

      {/* Today's Activity & Nutrition Summary */}
      <View style={styles.sectionCard}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Actividad Deportiva de Hoy</Text>
          <TouchableOpacity onPress={() => onNavigate('workouts')}>
            <Text style={styles.sectionLink}>+ Agregar</Text>
          </TouchableOpacity>
        </View>

        {todayWorkouts.length === 0 ? (
          <Text style={styles.emptyText}>
            Aún no registraste entrenamientos hoy. Usa el recomendador por tiempo disponible o sincroniza tu Amazfit Active 2.
          </Text>
        ) : (
          todayWorkouts.map((w) => (
            <View key={w.id} style={styles.logItem}>
              <View style={styles.logIconBox}>
                <Ionicons
                  name={
                    w.sportType === 'soccer'
                      ? 'football'
                      : w.sportType === 'running'
                      ? 'walk'
                      : w.sportType === 'swimming'
                      ? 'water'
                      : w.sportType === 'walking'
                      ? 'footsteps'
                      : w.sportType === 'cycling'
                      ? 'bicycle'
                      : w.sportType === 'racket'
                      ? 'tennisball'
                      : w.sportType === 'combat'
                      ? 'fitness'
                      : w.sportType === 'team'
                      ? 'basketball'
                      : w.sportType === 'other'
                      ? 'flame'
                      : 'barbell'
                  }
                  size={18}
                  color="#10B981"
                />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.logItemTitle}>{w.title}</Text>
                <View style={styles.logSubRow}>
                  <Text style={styles.logItemSub}>
                    {w.durationMinutes} min • {w.avgHeartRate ? `${w.avgHeartRate} bpm prom • ` : ''}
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
                  <Text style={styles.logItemSub}>
                    {w.source === 'amazfit_health_connect' ? 'Health Sync' : 'App'}
                  </Text>
                </View>
              </View>
              <Text
                style={styles.logItemKcal}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.74}
              >
                -{w.caloriesBurned} kcal
              </Text>
            </View>
          ))
        )}
      </View>

      <View style={styles.sectionCard}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Comidas Registradas Hoy</Text>
          <TouchableOpacity onPress={() => onNavigate('nutrition')}>
            <Text style={styles.sectionLink}>Ver todas</Text>
          </TouchableOpacity>
        </View>

        {todayFoods.slice(0, 4).map((f) => (
          <View key={f.id} style={styles.logItem}>
            <View style={[styles.logIconBox, { backgroundColor: 'rgba(56, 189, 248, 0.12)' }]}>
              <Ionicons name="nutrition" size={18} color="#38BDF8" />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.logItemTitle} numberOfLines={1}>
                {f.name}
              </Text>
              <Text style={styles.logItemSub}>
                {f.portionDesc} • P: {f.proteinG}g | C: {f.carbsG}g | G: {f.fatG}g
              </Text>
            </View>
            <Text
              style={[styles.logItemKcal, { color: '#38BDF8' }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.74}
            >
              +{f.calories} kcal
            </Text>
          </View>
        ))}
      </View>

      <Text style={styles.wellnessFooter}>
        Estimaciones de bienestar general • No constituye consejo médico
      </Text>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#020617',
  },
  content: {
    padding: 16,
    paddingBottom: 36,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  greeting: {
    color: '#F8FAFC',
    fontSize: 22,
    fontWeight: '800',
  },
  subtitle: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 2,
  },
  watchBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#1E293B',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 20,
    gap: 5,
  },
  watchDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#10B981',
  },
  watchBadgeText: {
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '600',
  },
  watchPanel: {
    backgroundColor: '#0F172A',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#10B98144',
    marginBottom: 14,
  },
  watchPanelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  watchPanelTitle: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '700',
  },
  watchPanelSub: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 2,
  },
  syncButtonsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  syncActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    gap: 6,
  },
  syncActionText: {
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '600',
  },
  syncBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    borderColor: '#10B981',
    borderWidth: 1,
    padding: 10,
    borderRadius: 12,
    marginBottom: 14,
    gap: 8,
  },
  syncBannerText: {
    color: '#D1FAE5',
    fontSize: 12,
    flex: 1,
  },
  heroCard: {
    backgroundColor: '#0F172A',
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: '#1E293B',
    marginBottom: 14,
  },
  ringRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sideMetrics: {
    flex: 1,
    minWidth: 0,
    gap: 12,
    paddingRight: 8,
  },
  metricBlock: {
    backgroundColor: '#1E293B80',
    padding: 10,
    borderRadius: 14,
    minWidth: 0,
    overflow: 'hidden',
  },
  metricHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metricLabel: {
    color: '#94A3B8',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.4,
    flexShrink: 1,
  },
  metricValue: {
    color: '#38BDF8',
    fontSize: 21,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  metricUnit: {
    color: COLORS.textMuted,
    fontSize: 10.5,
  },
  ringContainer: {
    width: 172,
    height: 172,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  ringCenterText: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  ringRemainingNumber: {
    color: '#F8FAFC',
    fontSize: 28,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  ringRemainingLabel: {
    color: '#94A3B8',
    fontSize: 10.5,
    marginTop: 1,
  },
  netPill: {
    marginTop: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 10,
    maxWidth: '100%',
  },
  netPillText: {
    fontSize: 9.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  expenditureStrip: {
    flexDirection: 'row',
    backgroundColor: '#020617',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 8,
    marginTop: 16,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  expItem: {
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 4,
  },
  expTitle: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '600',
  },
  expVal: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  expDivider: {
    width: 1,
    height: 24,
    backgroundColor: '#1E293B',
  },
  macrosRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  macroCol: {
    flex: 1,
    minWidth: 0,
  },
  macroLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 4,
    marginBottom: 5,
  },
  macroName: {
    color: '#CBD5E1',
    fontSize: 11,
    fontWeight: '600',
    flexShrink: 1,
  },
  macroVal: {
    color: '#94A3B8',
    fontSize: 10.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    flexShrink: 1,
  },
  progressTrack: {
    height: 7,
    backgroundColor: '#1E293B',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  twoColGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
  },
  statCard: {
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
    backgroundColor: '#0F172A',
    borderRadius: 18,
    padding: 13,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  statCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
    marginBottom: 6,
  },
  statCardTag: {
    color: '#10B981',
    fontSize: 11,
    fontWeight: '700',
    flexShrink: 1,
  },
  statBigValue: {
    color: '#F8FAFC',
    fontSize: 21,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  statSubtext: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  waterBtnRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 8,
  },
  waterBtnSecondary: {
    minHeight: 40,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 10,
    backgroundColor: '#1E293B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  waterBtnText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  waterBtnPrimary: {
    flex: 1,
    minWidth: 0,
    minHeight: 40,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: '#0284C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  waterBtnPrimaryText: {
    color: '#F8FAFC',
    fontSize: 11,
    fontWeight: '700',
  },
  ctaRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  ctaButton: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    paddingHorizontal: 12,
    borderRadius: 14,
    gap: 8,
  },
  ctaButtonDarkText: {
    color: '#020617',
    fontSize: 13,
    fontWeight: '800',
    flexShrink: 1,
  },
  ctaButtonLightText: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '700',
    flexShrink: 1,
  },
  sectionCard: {
    backgroundColor: '#0F172A',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1E293B',
    marginBottom: 14,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '700',
  },
  sectionLink: {
    color: '#10B981',
    fontSize: 13,
    fontWeight: '700',
  },
  emptyText: {
    color: COLORS.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },
  logItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
    gap: 10,
  },
  logIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logItemTitle: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '600',
  },
  logSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
    flexWrap: 'wrap',
  },
  logItemSub: {
    color: COLORS.textMuted,
    fontSize: 11,
  },
  watchDemoNote: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 10,
    lineHeight: 15,
  },
  wellnessFooter: {
    color: COLORS.textMuted,
    fontSize: 11,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 8,
  },
  logItemKcal: {
    color: '#10B981',
    fontSize: 13,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    flexShrink: 0,
    maxWidth: '32%',
  },
  fastingSummaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: '#1E293B',
    marginBottom: 14,
    gap: 10,
  },
  fastingIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fastingCardTitle: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '700',
  },
  fastingCardSub: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 2,
  },
  fastingCtaPill: {
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    borderWidth: 1,
    borderColor: '#10B98166',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 10,
    flexShrink: 0,
  },
  fastingCtaText: {
    color: '#10B981',
    fontSize: 11,
    fontWeight: '800',
  },
  mindfulnessCard: {
    backgroundColor: '#0F172A',
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: '#1E293B',
    marginBottom: 14,
    gap: 10,
  },
  mindfulnessTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  mindfulnessTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    flex: 1,
  },
  mindfulnessTitle: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '700',
  },
  mindfulnessSub: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  mindfulnessMoreBtn: {
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    borderWidth: 1,
    borderColor: '#10B98166',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  mindfulnessMoreText: {
    color: '#10B981',
    fontSize: 11,
    fontWeight: '800',
  },
  mindfulnessQuickRow: {
    flexDirection: 'row',
    gap: 7,
  },
  mindfulnessQuickBtn: {
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: '#020617',
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 6,
  },
  mindfulnessQuickText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  syncChipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: '#10B98155',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
  },
  syncChipText: {
    color: COLORS.primary,
    fontSize: 10.5,
    fontWeight: '800',
  },
  hrCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: '#1E293B',
    marginBottom: 14,
    gap: 10,
  },
  hrIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hrTitle: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '700',
  },
  hrSub: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  hrBtnPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 0,
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.45)',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 10,
  },
  hrBtnText: {
    color: '#FCA5A5',
    fontSize: 11,
    fontWeight: '800',
  },
});
