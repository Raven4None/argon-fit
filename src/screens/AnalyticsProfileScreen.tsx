import React, { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFitness } from '../context/FitnessContext';
import {
  buildPeriodAnalytics,
  CALORIE_GOAL_OPTIONS,
  CALORIE_GOAL_ORDER,
  calculateBaselineMaintenance,
  calculateBMR,
  calculateGoalTargetCalories,
  resolveGoalOptionId,
} from '../utils/energyCalculator';
import { AppTabKey, CalorieGoalOptionId } from '../types';
import {
  assessRecoveryAndStress,
  buildMindfulEatingStats,
  buildMindfulnessImpactStats,
  MINDFULNESS_MOOD_META,
} from '../utils/mindfulnessProtocols';
import { LegalPrivacyModal } from '../components/LegalPrivacyModal';
import { COLORS, HIT_SLOP } from '../theme/tokens';

interface AnalyticsProfileScreenProps {
  onNavigate?: (tab: AppTabKey) => void;
}

export const AnalyticsProfileScreen: React.FC<AnalyticsProfileScreenProps> = ({
  onNavigate,
}) => {
  const {
    currentAccount,
    profile,
    foods,
    workouts,
    dailyMetrics,
    todayMetrics,
    mindfulnessSessions,
    todayMindfulnessMinutes,
    updateProfile,
    disconnectHealthConnect,
    resetAllUserData,
    logout,
    openOnboardingEditor,
  } = useFitness();

  const [period, setPeriod] = useState<7 | 30>(7);
  const [showProfileEdit, setShowProfileEdit] = useState(false);
  const [legalModalVisible, setLegalModalVisible] = useState(false);

  // Campos editables del perfil
  const [weightInput, setWeightInput] = useState(String(profile.weightKg));
  const [heightInput, setHeightInput] = useState(String(profile.heightCm));
  const [ageInput, setAgeInput] = useState(String(profile.age));
  const [stepGoalInput, setStepGoalInput] = useState(String(profile.stepGoal));
  const [apiKeyInput, setApiKeyInput] = useState(profile.geminiApiKey || '');
  const [usdaKeyInput, setUsdaKeyInput] = useState(profile.usdaApiKey || '');

  useEffect(() => {
    setWeightInput(String(profile.weightKg));
    setHeightInput(String(profile.heightCm));
    setAgeInput(String(profile.age));
    setStepGoalInput(String(profile.stepGoal));
    setApiKeyInput(profile.geminiApiKey || '');
    setUsdaKeyInput(profile.usdaApiKey || '');
  }, [
    profile.weightKg,
    profile.heightCm,
    profile.age,
    profile.stepGoal,
    profile.geminiApiKey,
    profile.usdaApiKey,
  ]);

  const analytics = buildPeriodAnalytics(period, profile, foods, workouts, dailyMetrics);
  const bmr = calculateBMR(profile);
  const maintenanceKcal = calculateBaselineMaintenance(profile);
  const currentGoalOption = resolveGoalOptionId(profile);
  const mindfulEating = buildMindfulEatingStats(foods);
  const mindfulImpact = buildMindfulnessImpactStats(mindfulnessSessions);
  const readiness = assessRecoveryAndStress(
    todayMetrics,
    foods.slice(0, 20),
    todayMindfulnessMinutes
  );
  const totalMindfulMinutes = Math.round(
    mindfulnessSessions.reduce((sum, s) => sum + s.durationSeconds, 0) / 60
  );

  // Distribución de entrenamientos por tipo de deporte en el período
  const sportBreakdown = workouts.reduce(
    (acc, w) => {
      acc[w.sportType] = (acc[w.sportType] || 0) + w.durationMinutes;
      return acc;
    },
    {} as Record<string, number>
  );

  const maxBarValue = Math.max(
    2800,
    ...analytics.days.map((d) => Math.max(d.consumed, d.burned))
  );

  const handleSaveProfile = () => {
    updateProfile({
      weightKg: parseFloat(weightInput) || profile.weightKg,
      heightCm: parseFloat(heightInput) || profile.heightCm,
      age: parseInt(ageInput, 10) || profile.age,
      stepGoal: parseInt(stepGoalInput, 10) || profile.stepGoal,
      geminiApiKey: apiKeyInput.trim(),
      usdaApiKey: usdaKeyInput.trim(),
    });
    setShowProfileEdit(false);
  };

  const handleDisconnectHealth = () => {
    Alert.alert(
      'Desconectar Health Connect',
      '¿Deseas conservar los entrenamientos ya sincronizados en tu historial o eliminarlos de la app?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Conservar historial',
          onPress: () => disconnectHealthConnect(false),
        },
        {
          text: 'Eliminar sincronizados',
          style: 'destructive',
          onPress: () => disconnectHealthConnect(true),
        },
      ]
    );
  };

  const handleDeleteAllData = () => {
    Alert.alert(
      'Eliminar todos los datos locales',
      'Esta acción borrará permanentemente tus comidas, entrenamientos, sesiones de ayuno, métricas y clave de API guardada en este dispositivo. No se puede deshacer.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar todo',
          style: 'destructive',
          onPress: () => {
            void resetAllUserData();
          },
        },
      ]
    );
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
        <Text style={styles.pageTitle}>Recuento Semanal y Mensual</Text>
        <Text style={styles.pageSubtitle}>
          Balance energético acumulado, proyección corporal y configuración de tu dispositivo
        </Text>

      {/* Selector 7 Días (Semanal) vs 30 Días (Mensual) */}
      <View style={styles.periodToggle}>
        <TouchableOpacity
          style={[styles.periodBtn, period === 7 && styles.periodBtnActive]}
          onPress={() => setPeriod(7)}
        >
          <Text style={[styles.periodBtnText, period === 7 && styles.periodBtnTextActive]}>
            Recuento Semanal (7 Días)
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.periodBtn, period === 30 && styles.periodBtnActive]}
          onPress={() => setPeriod(30)}
        >
          <Text style={[styles.periodBtnText, period === 30 && styles.periodBtnTextActive]}>
            Recuento Mensual (30 Días)
          </Text>
        </TouchableOpacity>
      </View>

      {/* KPIs del Período */}
      <View style={styles.kpiGrid}>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>PROMEDIO CONSUMIDO</Text>
          <Text style={[styles.kpiValue, { color: '#38BDF8' }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.68}>
            {analytics.avgConsumed} kcal
          </Text>
          <Text style={styles.kpiSub} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>por día activo</Text>
        </View>

        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>PROMEDIO GASTO (TDEE)</Text>
          <Text style={[styles.kpiValue, { color: '#FB923C' }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.68}>
            {analytics.avgBurned} kcal
          </Text>
          <Text style={styles.kpiSub} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>TMB + Amazfit + Deporte</Text>
        </View>

        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>BALANCE NETO ACUMULADO</Text>
          <Text
            style={[
              styles.kpiValue,
              { color: analytics.totalNetBalance <= 0 ? '#10B981' : '#F59E0B' },
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.68}
          >
            {analytics.totalNetBalance > 0
              ? `+${analytics.totalNetBalance}`
              : analytics.totalNetBalance}{' '}
            kcal
          </Text>
          <Text style={styles.kpiSub} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>en {analytics.loggedDaysCount} días registrados</Text>
        </View>

        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>PROYECCIÓN DE PESO</Text>
          <Text
            style={[
              styles.kpiValue,
              { color: analytics.estimatedWeightDeltaKg <= 0 ? '#10B981' : '#F59E0B' },
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.68}
          >
            {analytics.estimatedWeightDeltaKg > 0
              ? `+${analytics.estimatedWeightDeltaKg}`
              : analytics.estimatedWeightDeltaKg}{' '}
            kg
          </Text>
          <Text style={styles.kpiSub} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>según balance (7700 kcal/kg)</Text>
        </View>
      </View>

      {/* Gráfico de Barras Comparativo: Consumidas vs Quemadas */}
      <View style={styles.card}>
        <View style={styles.chartHeader}>
          <Text style={[styles.cardTitle, { flex: 1, minWidth: 0 }]}>
            Evolución Diaria ({period === 7 ? 'Últimos 7 días' : 'Últimos 7 días del mes'})
          </Text>
          <View style={styles.legendRow}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#38BDF8' }]} />
              <Text style={styles.legendText}>Ingesta</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#FB923C' }]} />
              <Text style={styles.legendText}>Gasto</Text>
            </View>
          </View>
        </View>

        <View style={styles.barsContainer}>
          {analytics.days.slice(-7).map((d) => {
            const inHeight = Math.max(8, Math.round((d.consumed / maxBarValue) * 120));
            const outHeight = Math.max(8, Math.round((d.burned / maxBarValue) * 120));
            return (
              <View key={d.date} style={styles.barGroup}>
                <View style={styles.barPair}>
                  <View
                    style={[
                      styles.barFill,
                      { height: inHeight, backgroundColor: '#38BDF8' },
                    ]}
                  />
                  <View
                    style={[
                      styles.barFill,
                      { height: outHeight, backgroundColor: '#FB923C' },
                    ]}
                  />
                </View>
                <Text style={styles.barDayLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{d.shortLabel}</Text>
                <Text
                  style={[
                    styles.barNetLabel,
                    { color: d.netBalance <= 0 ? '#10B981' : '#F59E0B' },
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.65}
                >
                  {d.netBalance > 0 ? `+${d.netBalance}` : d.netBalance}
                </Text>
              </View>
            );
          })}
        </View>
      </View>

      {/* Desglose de Deportes y Volumen */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Distribución Deportiva y Pasos</Text>
        <Text style={styles.cardSub}>
          Total en el período: {analytics.totalSteps.toLocaleString()} pasos •{' '}
          {analytics.totalWorkoutMinutes} min de entrenamiento
        </Text>

        <View style={styles.sportStatsList}>
          {[
            {
              key: 'soccer',
              label: 'Fútbol',
              icon: 'football-outline' as const,
              color: '#10B981',
            },
            {
              key: 'weights',
              label: 'Fuerza / Calistenia',
              icon: 'barbell-outline' as const,
              color: '#38BDF8',
            },
            {
              key: 'running',
              label: 'Running',
              icon: 'walk-outline' as const,
              color: '#F59E0B',
            },
            {
              key: 'swimming',
              label: 'Natación',
              icon: 'water-outline' as const,
              color: '#818CF8',
            },
            {
              key: 'walking',
              label: 'Caminata Activa',
              icon: 'footsteps-outline' as const,
              color: '#A855F7',
            },
            {
              key: 'cycling',
              label: 'Ciclismo / Spinning',
              icon: 'bicycle-outline' as const,
              color: '#22D3EE',
              onlyIfPositive: true,
            },
            {
              key: 'racket',
              label: 'Raqueta (Tenis / Pádel)',
              icon: 'tennisball-outline' as const,
              color: '#A3E635',
              onlyIfPositive: true,
            },
            {
              key: 'combat',
              label: 'Combate / Boxeo',
              icon: 'fitness-outline' as const,
              color: '#EF4444',
              onlyIfPositive: true,
            },
            {
              key: 'team',
              label: 'Otros Equipo',
              icon: 'basketball-outline' as const,
              color: '#FB923C',
              onlyIfPositive: true,
            },
            {
              key: 'other',
              label: 'Cardio / Otros',
              icon: 'flame-outline' as const,
              color: '#F472B6',
              onlyIfPositive: true,
            },
          ].filter((item) => !('onlyIfPositive' in item && item.onlyIfPositive) || (sportBreakdown[item.key] || 0) > 0)
          .map((item) => {
            const mins = sportBreakdown[item.key] || 0;
            return (
              <View key={item.key} style={styles.sportStatRow}>
                <View style={styles.sportStatLeft}>
                  <Ionicons name={item.icon} size={17} color={item.color} />
                  <Text style={styles.sportStatName}>{item.label}</Text>
                </View>
                <Text
                  style={[styles.sportStatVal, { color: item.color }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.75}
                >
                  {mins} min
                </Text>
              </View>
            );
          })}
        </View>
      </View>

      {/* Mindfulness, Sueño y Alimentación Consciente */}
      <View style={styles.card}>
        <View style={styles.profileHeaderRow}>
          <View style={{ flex: 1, minWidth: 0, paddingRight: 8 }}>
            <Text style={styles.cardTitle}>Estrés, Recuperación y Alimentación Consciente</Text>
            <Text style={styles.cardSub}>
              {readiness.score !== null
                ? `Readiness ${readiness.score}/100 (${readiness.statusLabel})`
                : readiness.statusLabel}{' '}
              • Sueño{' '}
              {readiness.sleepHoursUsed !== null
                ? `${readiness.sleepHoursUsed.toFixed(1)}h`
                : '--'}{' '}
              • FC reposo{' '}
              {readiness.restingHrUsed !== null ? `${readiness.restingHrUsed} bpm` : '--'}
            </Text>
          </View>
          {onNavigate && (
            <TouchableOpacity
              style={styles.editBtn}
              onPress={() => onNavigate('mindfulness')}
            >
              <Ionicons name="leaf-outline" size={15} color="#10B981" />
              <Text style={[styles.editBtnText, { color: '#10B981' }]}>Abrir</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.mindfulMetricsGrid}>
          <View style={styles.mindfulMetricCell}>
            <Text style={styles.mindfulMetricLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>Mindfulness total</Text>
            <Text style={[styles.mindfulMetricValue, { color: '#10B981' }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.68}>
              {totalMindfulMinutes} min
            </Text>
            <Text style={styles.mindfulMetricSub} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
              {mindfulnessSessions.length} sesiones
            </Text>
          </View>

          <View style={styles.mindfulMetricCell}>
            <Text style={styles.mindfulMetricLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>Hambre física</Text>
            <Text style={[styles.mindfulMetricValue, { color: '#38BDF8' }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.68}>
              {mindfulEating.physicalCalories} kcal
            </Text>
            <Text style={styles.mindfulMetricSub} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>etiquetadas</Text>
          </View>

          <View style={styles.mindfulMetricCell}>
            <Text style={styles.mindfulMetricLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>Estrés / Antojo</Text>
            <Text style={[styles.mindfulMetricValue, { color: '#F59E0B' }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.68}>
              {mindfulEating.stressCalories} kcal
            </Text>
            <Text style={styles.mindfulMetricSub} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
              {mindfulEating.stressCount} comidas • Saciedad{' '}
              {mindfulEating.avgSatiety !== null ? `${mindfulEating.avgSatiety}/5` : '—'}
            </Text>
          </View>
        </View>

        <View style={[styles.mindfulMetricsGrid, { marginTop: 8 }]}>
          <View style={styles.mindfulMetricCell}>
            <Text style={styles.mindfulMetricLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>Bajada de estrés</Text>
            <Text style={[styles.mindfulMetricValue, { color: '#10B981' }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.68}>
              {mindfulImpact.avgStressReduction !== null
                ? mindfulImpact.avgStressReduction > 0
                  ? `-${mindfulImpact.avgStressReduction} pts`
                  : `${mindfulImpact.avgStressReduction} pts`
                : '—'}
            </Text>
            <Text style={styles.mindfulMetricSub} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
              {mindfulImpact.sessionsWithStressCount} check-ins
            </Text>
          </View>

          <View style={styles.mindfulMetricCell}>
            <Text style={styles.mindfulMetricLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>Δ Pulso BLE</Text>
            <Text style={[styles.mindfulMetricValue, { color: '#38BDF8' }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.68}>
              {mindfulImpact.avgBpmDelta !== null
                ? `${mindfulImpact.avgBpmDelta > 0 ? '+' : ''}${mindfulImpact.avgBpmDelta} bpm`
                : '—'}
            </Text>
            <Text style={styles.mindfulMetricSub} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
              {mindfulImpact.sessionsWithBpmCount} sesiones BLE
            </Text>
          </View>

          <View style={styles.mindfulMetricCell}>
            <Text style={styles.mindfulMetricLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>Estado frecuente</Text>
            <Text style={[styles.mindfulMetricValue, { color: '#A855F7', fontSize: 13.5 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.68}>
              {mindfulImpact.topMoodTag
                ? MINDFULNESS_MOOD_META[mindfulImpact.topMoodTag].label
                : '—'}
            </Text>
            <Text style={styles.mindfulMetricSub} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>post-respiración</Text>
          </View>
        </View>

        <Text style={styles.correlationSummaryText}>
          {mindfulImpact.sessionsWithStressCount > 0 || mindfulImpact.sessionsWithBpmCount > 0
            ? `Correlación: ${
                mindfulImpact.avgStressReduction !== null && mindfulImpact.avgStressReduction > 0
                  ? `bajas ${mindfulImpact.avgStressReduction} pts de estrés por sesión`
                  : `${totalMindfulMinutes} min acumulados de respiración`
              }${
                mindfulEating.stressCalories > 0
                  ? ` frente a ${mindfulEating.stressCalories} kcal por estrés/antojo`
                  : ' sin episodios marcados de antojo por estrés'
              }${
                readiness.sleepHoursUsed !== null
                  ? ` (sueño reciente: ${readiness.sleepHoursUsed.toFixed(1)}h).`
                  : '.'
              }`
            : 'Completa sesiones de respiración con check-in o reloj BLE para ver cómo impactan en tu estrés y alimentación.'}
        </Text>
      </View>

      {/* Tarjeta de Cuenta Activa y Personalización */}
      {currentAccount && (
        <View style={styles.card}>
          <View style={styles.profileHeaderRow}>
            <View style={{ flex: 1, minWidth: 0, paddingRight: 8 }}>
              <Text style={styles.cardTitle}>
                Cuenta: {currentAccount.displayName}
              </Text>
              <Text style={styles.cardSub}>
                {currentAccount.email} • Acceso:{' '}
                {currentAccount.provider === 'google'
                  ? 'Gmail (Google)'
                  : currentAccount.provider === 'facebook'
                  ? 'Facebook'
                  : 'Cuenta Local'}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.logoutBtn}
              onPress={() => {
                void logout();
              }}
            >
              <Ionicons name="log-out-outline" size={15} color="#FCA5A5" />
              <Text style={styles.logoutBtnText}>Salir</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.questionnaireBtn}
            onPress={openOnboardingEditor}
          >
            <Ionicons name="calculator-outline" size={16} color={COLORS.primary} />
            <Text style={styles.questionnaireBtnText}>
              Abrir Cuestionario Calórico (Mantenimiento / Pérdida / Volumen)
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Tarjeta de Perfil Energético + Amazfit + API Key */}
      <View style={styles.card}>
        <View style={styles.profileHeaderRow}>
          <View style={{ flex: 1, minWidth: 0, paddingRight: 8 }}>
            <Text style={styles.cardTitle}>Tu Perfil Fisiológico y Dispositivos</Text>
            <Text style={styles.cardSub}>
              {profile.weightKg} kg • {profile.heightCm} cm • {profile.age} años • TMB: {bmr} •
              Mant: {maintenanceKcal} kcal
            </Text>
          </View>
          <TouchableOpacity
            style={styles.editBtn}
            onPress={() => setShowProfileEdit((v) => !v)}
          >
            <Ionicons name="settings-outline" size={16} color="#38BDF8" />
            <Text style={styles.editBtnText}>
              {showProfileEdit ? 'Cerrar' : 'Ajustar'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Selector de las 5 Opciones Basadas en Evidencia */}
        <Text style={styles.fieldLabel}>
          Plan Calórico (2 Pérdida • Mantenimiento • 2 Volumen)
        </Text>
        <View style={styles.goalOptionsCol}>
          {CALORIE_GOAL_ORDER.map((optId: CalorieGoalOptionId) => {
            const opt = CALORIE_GOAL_OPTIONS[optId];
            const active = currentGoalOption === optId;
            const targetKcal = calculateGoalTargetCalories(maintenanceKcal, {
              ...profile,
              goal: opt.category,
              goalOption: optId,
            });
            return (
              <TouchableOpacity
                key={optId}
                style={[styles.goalChip, active && styles.goalChipActive]}
                onPress={() =>
                  updateProfile({
                    goal: opt.category,
                    goalOption: optId,
                    targetDeficitOrSurplus: Math.round(maintenanceKcal * opt.pctDelta),
                  })
                }
              >
                <View style={{ flex: 1, minWidth: 0, paddingRight: 8 }}>
                  <Text style={[styles.goalChipTitle, active && { color: '#020617' }]}>
                    {opt.title}
                  </Text>
                  <Text style={[styles.goalChipSub, active && { color: '#064E3B' }]}>
                    {opt.badge} • {opt.weeklyRateDesc}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.goalKcalPill,
                    active && { color: '#020617', fontWeight: '900' },
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.72}
                >
                  {targetKcal} kcal
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {showProfileEdit && (
          <View style={styles.editForm}>
            <View style={styles.inputGrid}>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>Peso (kg)</Text>
                <TextInput
                  style={styles.input}
                  value={weightInput}
                  onChangeText={setWeightInput}
                  keyboardType="decimal-pad"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>Altura (cm)</Text>
                <TextInput
                  style={styles.input}
                  value={heightInput}
                  onChangeText={setHeightInput}
                  keyboardType="numeric"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>Edad</Text>
                <TextInput
                  style={styles.input}
                  value={ageInput}
                  onChangeText={setAgeInput}
                  keyboardType="numeric"
                />
              </View>
            </View>

            <Text style={styles.fieldLabel}>Meta de Pasos Diarios (Amazfit Active 2)</Text>
            <TextInput
              style={styles.input}
              value={stepGoalInput}
              onChangeText={setStepGoalInput}
              keyboardType="numeric"
            />

            <Text style={styles.fieldLabel}>
              Gemini 3.5 Flash-Lite API Key (Opcional: texto libre y fotos IA)
            </Text>
            <TextInput
              style={styles.input}
              value={apiKeyInput}
              onChangeText={setApiKeyInput}
              placeholder="AIzaSy... (Vacío = Base verificada + USDA + OpenFoodFacts)"
              placeholderTextColor="#64748B"
              secureTextEntry
            />

            <Text style={styles.fieldLabel}>
              USDA FoodData Central API Key (Opcional, gratuita 1.000 req/h)
            </Text>
            <TextInput
              style={styles.input}
              value={usdaKeyInput}
              onChangeText={setUsdaKeyInput}
              placeholder="Vacío = usa DEMO_KEY (o clave propia de fdc.nal.usda.gov)"
              placeholderTextColor="#64748B"
              secureTextEntry
            />

            <TouchableOpacity style={styles.saveBtn} onPress={handleSaveProfile}>
              <Text style={styles.saveBtnText}>Guardar Parámetros</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Guía rápida de vinculación con Health Connect */}
        <View style={styles.amazfitGuideBox}>
          <View style={styles.amazfitGuideHeader}>
            <Ionicons name="watch" size={18} color="#10B981" />
            <Text style={styles.amazfitGuideTitle}>
              Conexión Smartwatch / Health Connect
            </Text>
          </View>
          <Text style={styles.amazfitGuideStep}>
            1. En la app <Text style={styles.boldText}>Zepp</Text>, ve a{' '}
            <Text style={styles.boldText}>
              Perfil → Configuración de terceros → Health Connect
            </Text>{' '}
            y actívalo.
          </Text>
          <Text style={styles.amazfitGuideStep}>
            2. En <Text style={styles.boldText}>tu dispositivo Android</Text>, Health Connect
            unifica automáticamente pasos, frecuencia cardíaca y sesiones deportivas con ArgonFit.
          </Text>
        </View>
      </View>

      {/* Privacidad, Salud y Control de Datos (App Store & Google Play Compliance) */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Privacidad, Salud y Control de Datos</Text>
        <Text style={styles.cardSub}>
          Cumplimiento de políticas de datos de salud, IA y gestión de tu información local
        </Text>

        <TouchableOpacity
          style={styles.privacyActionRow}
          onPress={() => setLegalModalVisible(true)}
          accessibilityRole="button"
          accessibilityLabel="Abrir Política de Privacidad, Uso Limitado y Aviso Médico"
        >
          <View style={styles.privacyIconBox}>
            <Ionicons name="shield-checkmark-outline" size={18} color={COLORS.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.privacyActionTitle}>
              Política de Privacidad, Uso Limitado y Aviso Médico
            </Text>
            <Text style={styles.privacyActionSub}>
              Consulta cómo protegemos tus datos y el descargo de salud
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
        </TouchableOpacity>

        {profile.aiConsentGranted && (
          <TouchableOpacity
            style={styles.privacyActionRow}
            onPress={() => updateProfile({ aiConsentGranted: false })}
            accessibilityRole="button"
            accessibilityLabel="Revocar consentimiento de Google Gemini IA"
          >
            <View style={[styles.privacyIconBox, { backgroundColor: COLORS.infoSoft }]}>
              <Ionicons name="sparkles-outline" size={18} color={COLORS.info} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.privacyActionTitle}>
                Consentimiento de IA (Google Gemini) Activo
              </Text>
              <Text style={styles.privacyActionSub}>
                Toca para revocar y volver a pedir confirmación antes de enviar comidas
              </Text>
            </View>
            <Text style={styles.revokeTag}>Revocar</Text>
          </TouchableOpacity>
        )}

        {profile.amazfitConnected && (
          <TouchableOpacity
            style={styles.privacyActionRow}
            onPress={handleDisconnectHealth}
            accessibilityRole="button"
            accessibilityLabel="Desconectar Health Connect y Smartwatch"
          >
            <View style={[styles.privacyIconBox, { backgroundColor: COLORS.warningSoft }]}>
              <Ionicons name="unlink-outline" size={18} color={COLORS.warning} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.privacyActionTitle}>
                Desconectar Health Connect / Smartwatch
              </Text>
              <Text style={styles.privacyActionSub}>
                Detiene la sincronización de pasos, FC y deportes en 1 toque
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={styles.deleteDataBtn}
          onPress={handleDeleteAllData}
          hitSlop={HIT_SLOP}
          accessibilityRole="button"
          accessibilityLabel="Eliminar todos mis datos locales"
        >
          <Ionicons name="trash-outline" size={17} color="#FCA5A5" />
          <Text style={styles.deleteDataText}>Eliminar Todos Mis Datos Locales</Text>
        </TouchableOpacity>
      </View>
      </ScrollView>

      <LegalPrivacyModal
        visible={legalModalVisible}
        onClose={() => setLegalModalVisible(false)}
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
  periodToggle: {
    flexDirection: 'row',
    backgroundColor: '#0F172A',
    padding: 4,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1E293B',
    marginBottom: 14,
  },
  periodBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 10,
  },
  periodBtnActive: {
    backgroundColor: '#10B981',
  },
  periodBtnText: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '700',
  },
  periodBtnTextActive: {
    color: '#020617',
    fontWeight: '800',
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 14,
  },
  kpiCard: {
    flexBasis: '47%',
    flexGrow: 1,
    minWidth: 0,
    overflow: 'hidden',
    backgroundColor: '#0F172A',
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  kpiLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  kpiValue: {
    fontSize: 20,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    marginTop: 4,
  },
  kpiSub: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 2,
  },
  card: {
    backgroundColor: '#0F172A',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1E293B',
    marginBottom: 14,
  },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  cardTitle: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '700',
  },
  cardSub: {
    color: COLORS.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  legendRow: {
    flexDirection: 'row',
    gap: 10,
    flexShrink: 0,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    color: '#94A3B8',
    fontSize: 11,
  },
  barsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 165,
    paddingTop: 10,
  },
  barGroup: {
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 1,
  },
  barPair: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
    height: 120,
  },
  barFill: {
    width: 10,
    borderRadius: 4,
  },
  barDayLabel: {
    color: '#CBD5E1',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 6,
  },
  barNetLabel: {
    fontSize: 9,
    fontWeight: '700',
    marginTop: 2,
  },
  sportStatsList: {
    marginTop: 12,
    gap: 8,
  },
  sportStatRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
  },
  sportStatLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
    paddingRight: 8,
  },
  sportStatName: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
  },
  sportStatVal: {
    fontSize: 13,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    flexShrink: 0,
  },
  profileHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    gap: 4,
    flexShrink: 0,
  },
  editBtnText: {
    color: '#38BDF8',
    fontSize: 12,
    fontWeight: '700',
  },
  fieldLabel: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
    marginTop: 8,
  },
  goalRow: {
    flexDirection: 'row',
    gap: 8,
  },
  goalChip: {
    flexDirection: 'row',
    backgroundColor: '#020617',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1E293B',
    alignItems: 'center',
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  goalChipActive: {
    backgroundColor: '#10B981',
    borderColor: '#10B981',
  },
  goalChipTitle: {
    color: '#F8FAFC',
    fontSize: 12.5,
    fontWeight: '800',
  },
  goalChipSub: {
    color: COLORS.textMuted,
    fontSize: 10.5,
    marginTop: 2,
  },
  editForm: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
  },
  inputGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  input: {
    backgroundColor: '#020617',
    color: '#F8FAFC',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: '#1E293B',
    fontSize: 13,
  },
  saveBtn: {
    marginTop: 12,
    backgroundColor: '#38BDF8',
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
  },
  saveBtnText: {
    color: '#020617',
    fontSize: 13,
    fontWeight: '800',
  },
  amazfitGuideBox: {
    marginTop: 16,
    backgroundColor: '#020617',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#10B98144',
  },
  amazfitGuideHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  amazfitGuideTitle: {
    color: '#10B981',
    fontSize: 12,
    fontWeight: '700',
  },
  amazfitGuideStep: {
    color: '#CBD5E1',
    fontSize: 11.5,
    lineHeight: 17,
    marginTop: 4,
  },
  boldText: {
    color: '#F8FAFC',
    fontWeight: '700',
  },
  privacyActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#020617',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#1E293B',
    marginTop: 10,
    gap: 10,
    minHeight: 54,
  },
  privacyIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  privacyActionTitle: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '700',
  },
  privacyActionSub: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 2,
    lineHeight: 15,
  },
  revokeTag: {
    color: COLORS.info,
    fontSize: 11,
    fontWeight: '800',
  },
  deleteDataBtn: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderWidth: 1,
    borderColor: '#EF4444',
    minHeight: 46,
    borderRadius: 12,
    gap: 8,
  },
  deleteDataText: {
    color: '#FCA5A5',
    fontSize: 13,
    fontWeight: '800',
  },
  mindfulMetricsGrid: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  mindfulMetricCell: {
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
    backgroundColor: '#020617',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  mindfulMetricLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
  },
  mindfulMetricValue: {
    fontSize: 15,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    marginTop: 4,
  },
  mindfulMetricSub: {
    color: COLORS.textMuted,
    fontSize: 10.5,
    marginTop: 2,
  },
  correlationSummaryText: {
    color: '#CBD5E1',
    fontSize: 11.5,
    lineHeight: 16,
    marginTop: 10,
    backgroundColor: '#020617',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 0,
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderWidth: 1,
    borderColor: '#EF4444',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  logoutBtnText: {
    color: '#FCA5A5',
    fontSize: 11.5,
    fontWeight: '800',
  },
  questionnaireBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    marginTop: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: '#10B98166',
  },
  questionnaireBtnText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: '800',
    flexShrink: 1,
  },
  goalOptionsCol: {
    gap: 8,
  },
  goalKcalPill: {
    color: COLORS.info,
    fontSize: 13,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    marginLeft: 8,
    flexShrink: 0,
    maxWidth: '34%',
  },
});
