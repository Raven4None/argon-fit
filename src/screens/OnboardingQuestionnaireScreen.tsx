import React, { useMemo, useState } from 'react';
import {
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
  ActivityLevel,
  CalorieGoalOptionId,
  SexType,
  UserProfile,
} from '../types';
import {
  ACTIVITY_LEVEL_META,
  CALORIE_GOAL_OPTIONS,
  CALORIE_GOAL_ORDER,
  calculateBaselineMaintenance,
  calculateBMR,
  calculateGoalTargetCalories,
  calculateMacroTargets,
  resolveGoalOptionId,
} from '../utils/energyCalculator';
import { COLORS, HIT_SLOP, SPACING } from '../theme/tokens';

const ACTIVITY_ORDER: ActivityLevel[] = [
  'sedentary',
  'light',
  'moderate',
  'active',
  'athlete',
];

export const OnboardingQuestionnaireScreen: React.FC = () => {
  const { currentAccount, profile, completeOnboarding, logout } = useFitness();
  const isEditingExisting = Boolean(currentAccount?.onboardingCompleted);

  const [name, setName] = useState(
    profile.name || currentAccount?.displayName || ''
  );
  const [sex, setSex] = useState<SexType>(profile.sex || 'male');
  const [age, setAge] = useState(String(profile.age || 28));
  const [weightKg, setWeightKg] = useState(String(profile.weightKg || 75));
  const [heightCm, setHeightCm] = useState(String(profile.heightCm || 175));
  const [bodyFatPct, setBodyFatPct] = useState(
    profile.bodyFatPct ? String(profile.bodyFatPct) : ''
  );
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(
    profile.activityLevel || 'moderate'
  );
  const [goalOption, setGoalOption] = useState<CalorieGoalOptionId>(
    resolveGoalOptionId(profile)
  );
  const [stepGoal, setStepGoal] = useState(String(profile.stepGoal || 9000));
  const [waterGoalMl, setWaterGoalMl] = useState(
    String(profile.waterGoalMl || Math.round((profile.weightKg || 75) * 35))
  );

  const parsedPreviewProfile: UserProfile = useMemo(() => {
    const safeWeight = Math.max(35, Number(weightKg) || 75);
    const safeHeight = Math.max(120, Number(heightCm) || 175);
    const safeAge = Math.max(14, Number(age) || 28);
    const safeBodyFat = Number(bodyFatPct);
    const goalMeta = CALORIE_GOAL_OPTIONS[goalOption];

    return {
      ...profile,
      name: name.trim() || currentAccount?.displayName || 'Atleta',
      sex,
      age: safeAge,
      weightKg: safeWeight,
      heightCm: safeHeight,
      bodyFatPct:
        safeBodyFat >= 4 && safeBodyFat <= 60 ? safeBodyFat : undefined,
      activityLevel,
      goal: goalMeta.category,
      goalOption,
      targetDeficitOrSurplus: Math.round(
        calculateBaselineMaintenance({
          ...profile,
          sex,
          age: safeAge,
          weightKg: safeWeight,
          heightCm: safeHeight,
          bodyFatPct:
            safeBodyFat >= 4 && safeBodyFat <= 60 ? safeBodyFat : undefined,
          activityLevel,
        }) * goalMeta.pctDelta
      ),
      stepGoal: Math.max(1000, Number(stepGoal) || 9000),
      waterGoalMl: Math.max(1000, Number(waterGoalMl) || Math.round(safeWeight * 35)),
    };
  }, [
    name,
    sex,
    age,
    weightKg,
    heightCm,
    bodyFatPct,
    activityLevel,
    goalOption,
    stepGoal,
    waterGoalMl,
    profile,
    currentAccount?.displayName,
  ]);

  const bmr = useMemo(() => calculateBMR(parsedPreviewProfile), [parsedPreviewProfile]);
  const maintenanceKcal = useMemo(
    () => calculateBaselineMaintenance(parsedPreviewProfile),
    [parsedPreviewProfile]
  );

  const selectedGoalTargetKcal = calculateGoalTargetCalories(
    maintenanceKcal,
    parsedPreviewProfile
  );
  const macrosPreview = calculateMacroTargets(
    parsedPreviewProfile,
    selectedGoalTargetKcal
  );

  const handleSave = async () => {
    await completeOnboarding(parsedPreviewProfile);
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
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Configura tu Plan Calórico</Text>
            <Text style={styles.subtitle}>
              Calculamos tus calorías básicas de mantenimiento (Mifflin-St Jeor) y todas tus
              mediciones arrancan en 0.
            </Text>
          </View>
          {!isEditingExisting && (
            <TouchableOpacity onPress={logout} hitSlop={HIT_SLOP} style={styles.logoutChip}>
              <Ionicons name="log-out-outline" size={16} color={COLORS.textSecondary} />
            </TouchableOpacity>
          )}
        </View>

        {/* Bloque 1: Datos Fisiológicos Básicos */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>1. Datos Básicos y Preferencias</Text>

          <Text style={styles.label}>Nombre para tus saludos</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="Tu nombre"
            placeholderTextColor={COLORS.textMuted}
          />

          <Text style={[styles.label, { marginTop: 10 }]}>Sexo biológico (para fórmula BMR)</Text>
          <View style={styles.rowGap}>
            {[
              { id: 'male' as SexType, label: 'Hombre', icon: 'male-outline' as const },
              { id: 'female' as SexType, label: 'Mujer', icon: 'female-outline' as const },
            ].map((item) => {
              const active = sex === item.id;
              return (
                <TouchableOpacity
                  key={item.id}
                  style={[styles.togglePill, active && styles.togglePillActive]}
                  onPress={() => setSex(item.id)}
                >
                  <Ionicons
                    name={item.icon}
                    size={16}
                    color={active ? COLORS.textOnAccent : COLORS.textSecondary}
                  />
                  <Text
                    style={[styles.togglePillText, active && styles.togglePillTextActive]}
                  >
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.threeCol}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.label} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>Edad</Text>
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                value={age}
                onChangeText={setAge}
              />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.label} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>Peso (kg)</Text>
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                value={weightKg}
                onChangeText={(txt) => {
                  setWeightKg(txt);
                  const w = Number(txt);
                  if (w >= 35 && w <= 250) {
                    setWaterGoalMl(String(Math.round(w * 35)));
                  }
                }}
              />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.label} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>Altura (cm)</Text>
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                value={heightCm}
                onChangeText={setHeightCm}
              />
            </View>
          </View>

          <Text style={[styles.label, { marginTop: 10 }]}>
            % Grasa corporal (opcional — usa Katch-McArdle si lo sabes)
          </Text>
          <TextInput
            style={styles.input}
            keyboardType="numeric"
            placeholder="Ej. 16 (dejar vacío para Mifflin-St Jeor)"
            placeholderTextColor={COLORS.textMuted}
            value={bodyFatPct}
            onChangeText={setBodyFatPct}
          />
        </View>

        {/* Bloque 2: Nivel de Actividad Semanal */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>2. Nivel de Actividad Semanal</Text>
          <View style={styles.activityList}>
            {ACTIVITY_ORDER.map((lvl) => {
              const meta = ACTIVITY_LEVEL_META[lvl];
              const active = activityLevel === lvl;
              return (
                <TouchableOpacity
                  key={lvl}
                  style={[styles.activityItem, active && styles.activityItemActive]}
                  onPress={() => setActivityLevel(lvl)}
                >
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        styles.activityTitle,
                        active && { color: COLORS.primary },
                      ]}
                    >
                      {meta.label} ({meta.multiplier}x)
                    </Text>
                    <Text style={styles.activityDesc}>{meta.description}</Text>
                  </View>
                  <Ionicons
                    name={active ? 'radio-button-on' : 'radio-button-off'}
                    size={20}
                    color={active ? COLORS.primary : COLORS.textMuted}
                  />
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.maintenanceSummary}>
            <View style={{ flex: 1, minWidth: 0, alignItems: 'center' }}>
              <Text style={styles.maintLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>Metabolismo Basal (TMB)</Text>
              <Text style={styles.maintVal} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>{bmr} kcal</Text>
            </View>
            <View style={styles.maintDivider} />
            <View style={{ flex: 1, minWidth: 0, alignItems: 'center' }}>
              <Text style={styles.maintLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>Mantenimiento Base</Text>
              <Text style={[styles.maintVal, { color: COLORS.info }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
                {maintenanceKcal} kcal/día
              </Text>
            </View>
          </View>
        </View>

        {/* Bloque 3: Objetivo (Mantenimiento + 2 Pérdida + 2 Volumen) */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>
            3. Elige tu Meta (Pérdida, Mantenimiento o Volumen)
          </Text>
          <Text style={styles.sectionHint}>
            Basado en guías de nutrición deportiva (Helms et al. para pérdida de grasa, Garthe
            et al. para hipertrofia).
          </Text>

          <View style={styles.goalsList}>
            {CALORIE_GOAL_ORDER.map((optionId) => {
              const meta = CALORIE_GOAL_OPTIONS[optionId];
              const target = calculateGoalTargetCalories(maintenanceKcal, {
                ...parsedPreviewProfile,
                goal: meta.category,
                goalOption: optionId,
              });
              const active = goalOption === optionId;
              const accent =
                meta.category === 'deficit'
                  ? COLORS.warning
                  : meta.category === 'surplus'
                  ? COLORS.info
                  : COLORS.primary;

              return (
                <TouchableOpacity
                  key={optionId}
                  style={[
                    styles.goalOptionCard,
                    active && {
                      borderColor: accent,
                      backgroundColor: `${accent}16`,
                    },
                  ]}
                  onPress={() => setGoalOption(optionId)}
                >
                  <View style={styles.goalOptionTop}>
                    <View style={{ flex: 1, minWidth: 0, paddingRight: 8 }}>
                      <Text style={styles.goalOptionTitle}>{meta.title}</Text>
                      <Text style={styles.goalOptionRate}>{meta.weeklyRateDesc}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end', flexShrink: 0, maxWidth: '42%' }}>
                      <Text
                        style={[styles.goalKcal, { color: accent }]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.72}
                      >
                        {target} kcal
                      </Text>
                      <Text
                        style={[styles.goalBadge, { color: accent }]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.72}
                      >
                        {meta.badge}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.macroPreviewBox}>
            <Text
              style={styles.macroPreviewTitle}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.76}
            >
              Meta Diaria Calculada: {selectedGoalTargetKcal} kcal
            </Text>
            <Text style={styles.macroPreviewSub}>
              Proteína {macrosPreview.proteinG}g • Carbos {macrosPreview.carbsG}g • Grasas{' '}
              {macrosPreview.fatG}g
            </Text>
          </View>

          <View style={[styles.threeCol, { marginTop: 12 }]}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.label} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>Meta de Pasos/día</Text>
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                value={stepGoal}
                onChangeText={setStepGoal}
              />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.label} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>Meta de Agua (ml)</Text>
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                value={waterGoalMl}
                onChangeText={setWaterGoalMl}
              />
            </View>
          </View>
        </View>

        <TouchableOpacity style={styles.confirmBtn} onPress={handleSave}>
          <Ionicons name="checkmark-circle" size={20} color={COLORS.textOnAccent} />
          <Text style={styles.confirmBtnText}>
            {isEditingExisting
              ? 'Actualizar Perfil y Metas Calóricas'
              : 'Guardar Plan e Iniciar en 0'}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bgPrimary },
  content: { padding: SPACING.lg, paddingBottom: 56 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 14,
  },
  title: { fontSize: 23, fontWeight: '900', color: COLORS.textPrimary },
  subtitle: { fontSize: 12.5, color: COLORS.textMuted, marginTop: 4, lineHeight: 18 },
  logoutChip: {
    padding: 9,
    borderRadius: 10,
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },

  card: {
    backgroundColor: COLORS.bgSurface,
    borderRadius: 18,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
  },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: COLORS.textPrimary, marginBottom: 10 },
  sectionHint: { fontSize: 11.5, color: COLORS.textMuted, marginBottom: 10, lineHeight: 16 },
  label: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary, marginBottom: 5 },
  input: {
    backgroundColor: COLORS.bgPrimary,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 11,
    paddingHorizontal: 11,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  rowGap: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  togglePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 11,
    backgroundColor: COLORS.bgPrimary,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  togglePillActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  togglePillText: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary },
  togglePillTextActive: { color: COLORS.textOnAccent },
  threeCol: { flexDirection: 'row', gap: 8 },

  activityList: { gap: 8 },
  activityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: 12,
    backgroundColor: COLORS.bgPrimary,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  activityItemActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
  },
  activityTitle: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary },
  activityDesc: { fontSize: 11.5, color: COLORS.textMuted, marginTop: 2 },

  maintenanceSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: COLORS.bgElevated,
  },
  maintDivider: { width: 1, height: 28, backgroundColor: COLORS.borderStrong },
  maintLabel: { fontSize: 11, color: COLORS.textMuted, textAlign: 'center' },
  maintVal: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary, fontVariant: ['tabular-nums'], textAlign: 'center', marginTop: 2 },

  goalsList: { gap: 8 },
  goalOptionCard: {
    padding: 12,
    borderRadius: 13,
    backgroundColor: COLORS.bgPrimary,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  goalOptionTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  goalOptionTitle: { fontSize: 13.5, fontWeight: '800', color: COLORS.textPrimary },
  goalOptionRate: { fontSize: 11, color: COLORS.textMuted, marginTop: 3, lineHeight: 15 },
  goalKcal: { fontSize: 15, fontWeight: '900' },
  goalBadge: { fontSize: 10.5, fontWeight: '700', marginTop: 2 },

  macroPreviewBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: COLORS.bgPrimary,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
  },
  macroPreviewTitle: { fontSize: 13.5, fontWeight: '800', color: COLORS.primary },
  macroPreviewSub: { fontSize: 12, color: COLORS.textSecondary, marginTop: 3 },

  confirmBtn: {
    backgroundColor: COLORS.primary,
    minHeight: 52,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  confirmBtnText: { color: COLORS.textOnAccent, fontSize: 15, fontWeight: '900' },
});
