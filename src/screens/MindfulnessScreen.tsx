import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFitness } from '../context/FitnessContext';
import { BreathingModeId } from '../types';
import {
  assessRecoveryAndStress,
  BREATHING_MODE_ORDER,
  BREATHING_PROTOCOLS,
  buildMindfulEatingStats,
  MINDFULNESS_MOOD_META,
  triggerBreathingHaptic,
} from '../utils/mindfulnessProtocols';
import { BreathingGuideModal } from '../components/BreathingGuideModal';
import { COLORS, HIT_SLOP, SPACING } from '../theme/tokens';

const DURATION_PRESETS: { label: string; seconds?: number }[] = [
  { label: 'Sugerido', seconds: undefined },
  { label: '3 min', seconds: 180 },
  { label: '5 min', seconds: 300 },
  { label: '10 min', seconds: 600 },
];

function formatDurationLabel(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  if (mins === 0) return `${rem}s`;
  if (rem === 0) return `${mins} min`;
  return `${mins}m ${rem}s`;
}

export const MindfulnessScreen: React.FC = () => {
  const {
    foods,
    todayMetrics,
    mindfulnessSessions,
    mindfulnessSettings,
    todayMindfulnessMinutes,
    updateMindfulnessSettings,
  } = useFitness();

  const [guideVisible, setGuideVisible] = useState(false);
  const [selectedMode, setSelectedMode] = useState<BreathingModeId>('recovery');
  const [selectedDurationSec, setSelectedDurationSec] = useState<number | undefined>(
    undefined
  );

  const readiness = useMemo(
    () => assessRecoveryAndStress(todayMetrics, foods.slice(0, 20), todayMindfulnessMinutes),
    [todayMetrics, foods, todayMindfulnessMinutes]
  );

  const mindfulEating = useMemo(() => buildMindfulEatingStats(foods), [foods]);

  const weeklyMindfulStats = useMemo(() => {
    const totalSec = mindfulnessSessions.reduce((sum, s) => sum + s.durationSeconds, 0);
    return {
      sessionsCount: mindfulnessSessions.length,
      totalMinutes: Math.round(totalSec / 60),
    };
  }, [mindfulnessSessions]);

  const openSession = (mode: BreathingModeId, overrideDurationSec?: number) => {
    setSelectedMode(mode);
    setSelectedDurationSec(overrideDurationSec ?? selectedDurationSec);
    setGuideVisible(true);
  };

  const reminderTimeLabel = `${String(mindfulnessSettings.preSleepReminderHour).padStart(
    2,
    '0'
  )}:${String(mindfulnessSettings.preSleepReminderMinute).padStart(2, '0')}`;

  const totalTrackedCalories =
    mindfulEating.physicalCalories +
    mindfulEating.stressCalories +
    mindfulEating.socialCalories;
  const stressSharePct =
    totalTrackedCalories > 0
      ? Math.round((mindfulEating.stressCalories / totalTrackedCalories) * 100)
      : 0;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Cabecera */}
      <View style={styles.headerRow}>
        <View style={styles.headerTextWrap}>
          <Text style={styles.title}>Mindfulness</Text>
          <Text style={styles.subtitle}>
            Respiración háptica, recuperación y control del impulso
          </Text>
        </View>
        <View style={styles.todayPill}>
          <Ionicons name="leaf" size={14} color={COLORS.primary} />
          <Text style={styles.todayPillText}>{todayMindfulnessMinutes} min hoy</Text>
        </View>
      </View>

      {/* Card 1: Preparación Nerviosa / Estrés y Sueño */}
      <View style={styles.card}>
        <View style={styles.cardHeaderRow}>
          <View style={styles.cardTitleGroup}>
            <Ionicons name="pulse" size={18} color={readiness.accentColor} />
            <Text style={styles.cardTitle}>Recuperación y Estrés (Reloj)</Text>
          </View>
          <View
            style={[
              styles.statusBadge,
              {
                borderColor: readiness.accentColor,
                backgroundColor: `${readiness.accentColor}20`,
              },
            ]}
          >
            <Text style={[styles.statusBadgeText, { color: readiness.accentColor }]}>
              {readiness.score !== null
                ? `${readiness.score}/100 • ${readiness.statusLabel}`
                : readiness.statusLabel}
            </Text>
          </View>
        </View>

        <View style={styles.metricsRow}>
          <View style={styles.metricTile}>
            <View style={styles.metricLabelRow}>
              <Ionicons name="moon-outline" size={14} color={COLORS.purple} />
              <Text style={styles.metricLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>Sueño reciente</Text>
            </View>
            <Text style={styles.metricValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
              {readiness.sleepHoursUsed !== null
                ? `${readiness.sleepHoursUsed.toFixed(1)} h`
                : '--'}
            </Text>
          </View>

          <View style={styles.metricTile}>
            <View style={styles.metricLabelRow}>
              <Ionicons name="heart-outline" size={14} color={COLORS.danger} />
              <Text style={styles.metricLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>FC en reposo</Text>
            </View>
            <Text style={styles.metricValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
              {readiness.restingHrUsed !== null ? `${readiness.restingHrUsed} bpm` : '--'}
            </Text>
          </View>

          <View style={styles.metricTile}>
            <View style={styles.metricLabelRow}>
              <Ionicons name="sparkles-outline" size={14} color={COLORS.primary} />
              <Text style={styles.metricLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>Sesiones</Text>
            </View>
            <Text style={styles.metricValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{weeklyMindfulStats.sessionsCount}</Text>
          </View>
        </View>

        <View
          style={[
            styles.recommendationBox,
            readiness.shouldEaseTraining && styles.recommendationBoxWarn,
          ]}
        >
          <Text style={styles.recommendationTitle}>{readiness.recommendationTitle}</Text>
          <Text style={styles.recommendationBody}>{readiness.recommendationBody}</Text>
          <TouchableOpacity
            style={[styles.primaryCta, { backgroundColor: readiness.accentColor }]}
            onPress={() =>
              openSession(
                readiness.suggestedBreathingMode,
                readiness.shouldEaseTraining ? 300 : undefined
              )
            }
            accessibilityRole="button"
            accessibilityLabel="Iniciar sesión de respiración recomendada"
          >
            <Ionicons name="play" size={15} color={COLORS.textOnAccent} />
            <Text style={styles.primaryCtaText}>
              Iniciar {BREATHING_PROTOCOLS[readiness.suggestedBreathingMode].shortLabel} (
              {BREATHING_PROTOCOLS[readiness.suggestedBreathingMode].cadenceLabel})
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Card 2: Protocolos de Respiración y Descompresión */}
      <View style={styles.card}>
        <View style={styles.cardHeaderRow}>
          <View style={styles.cardTitleGroup}>
            <Ionicons name="sparkles-outline" size={18} color={COLORS.info} />
            <Text style={styles.cardTitle}>Respiración y Descompresión</Text>
          </View>
        </View>
        <Text style={styles.sectionHint}>
          Elige la duración y toca un modo para activar el orbe visual y la vibración guiada.
        </Text>

        {/* Selector rápido de duración (Sugerido / 3m / 5m / 10m) */}
        <View style={styles.durationChipRow}>
          {DURATION_PRESETS.map((preset) => {
            const active = selectedDurationSec === preset.seconds;
            return (
              <TouchableOpacity
                key={preset.label}
                style={[styles.durationChip, active && styles.durationChipActive]}
                onPress={() => setSelectedDurationSec(preset.seconds)}
                hitSlop={HIT_SLOP}
              >
                <Text
                  style={[styles.durationChipText, active && styles.durationChipTextActive]}
                >
                  {preset.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.protocolList}>
          {BREATHING_MODE_ORDER.map((modeId) => {
            const proto = BREATHING_PROTOCOLS[modeId];
            const targetSec = selectedDurationSec ?? proto.defaultDurationSec;
            return (
              <View key={modeId} style={styles.protocolCard}>
                <View
                  style={[
                    styles.protocolIconWrap,
                    { backgroundColor: `${proto.color}20`, borderColor: `${proto.color}55` },
                  ]}
                >
                  <Ionicons name={proto.icon} size={20} color={proto.color} />
                </View>

                <View style={styles.protocolInfo}>
                  <View style={styles.protocolTitleRow}>
                    <Text style={styles.protocolTitle}>{proto.title}</Text>
                    <View style={styles.cadencePill}>
                      <Text style={[styles.cadenceText, { color: proto.color }]}>
                        {proto.cadenceLabel}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.protocolDesc}>{proto.description}</Text>
                </View>

                <TouchableOpacity
                  style={[styles.startMiniBtn, { borderColor: proto.color }]}
                  onPress={() => openSession(modeId, targetSec)}
                  hitSlop={HIT_SLOP}
                  accessibilityRole="button"
                  accessibilityLabel={`Iniciar ${proto.title}`}
                >
                  <Ionicons name="play" size={14} color={proto.color} />
                  <Text style={[styles.startMiniBtnText, { color: proto.color }]}>
                    {Math.round(targetSec / 60)}m
                  </Text>
                </TouchableOpacity>
              </View>
            );
          })}
        </View>
      </View>

      {/* Card 3: Alimentación Consciente */}
      <View style={styles.card}>
        <View style={styles.cardHeaderRow}>
          <View style={styles.cardTitleGroup}>
            <Ionicons name="restaurant-outline" size={18} color={COLORS.primary} />
            <Text style={styles.cardTitle}>Alimentación Consciente</Text>
          </View>
          <Text style={styles.checkedCountText}>
            {mindfulEating.totalCheckedCount} registros con chequeo
          </Text>
        </View>

        <View style={styles.metricsRow}>
          <View style={styles.metricTile}>
            <Text style={styles.metricLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>Hambre física</Text>
            <Text style={[styles.metricValue, { color: COLORS.primary }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.68}>
              {mindfulEating.physicalCalories} kcal
            </Text>
          </View>
          <View style={styles.metricTile}>
            <Text style={styles.metricLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>Estrés / Antojo</Text>
            <Text style={[styles.metricValue, { color: COLORS.warning }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.68}>
              {mindfulEating.stressCalories} kcal
            </Text>
          </View>
          <View style={styles.metricTile}>
            <Text style={styles.metricLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>Saciedad media</Text>
            <Text style={[styles.metricValue, { color: COLORS.info }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.68}>
              {mindfulEating.avgSatiety !== null ? `${mindfulEating.avgSatiety}/5` : '—'}
            </Text>
          </View>
        </View>

        <View style={styles.insightBanner}>
          <Ionicons
            name={stressSharePct >= 25 ? 'alert-circle-outline' : 'checkmark-circle-outline'}
            size={18}
            color={stressSharePct >= 25 ? COLORS.warning : COLORS.primary}
          />
          <Text style={styles.insightBannerText}>
            {mindfulEating.totalCheckedCount === 0
              ? 'Marca el motivo de hambre y saciedad en la pestaña Nutrición para detectar calorías por estrés o impulso.'
              : stressSharePct >= 25
              ? `El ${stressSharePct}% de tus calorías etiquetadas (${mindfulEating.stressCount} comidas) vinieron de estrés o antojo. Prueba 2 min de Box Breathing antes de picar.`
              : `Excelente regulación: ${mindfulEating.stressCount} episodios de antojo emocional frente a ${mindfulEating.physicalCalories} kcal de nutrición consciente.`}
          </Text>
        </View>

        {mindfulEating.stressCount > 0 && (
          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={() => openSession('fasting_craving', 120)}
          >
            <Ionicons name="leaf-outline" size={16} color={COLORS.primary} />
            <Text style={styles.secondaryBtnText}>
              Practicar pausa anti-antojo (2 min • 4-4-4-4)
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Card 4: Configuración Háptica y Notificaciones */}
      <View style={styles.card}>
        <View style={styles.cardHeaderRow}>
          <View style={styles.cardTitleGroup}>
            <Ionicons name="notifications-outline" size={18} color={COLORS.purple} />
            <Text style={styles.cardTitle}>Háptica y Notificaciones</Text>
          </View>
          <TouchableOpacity
            onPress={() => triggerBreathingHaptic('inhale', true)}
            style={styles.testHapticBtn}
            hitSlop={HIT_SLOP}
          >
            <Text style={styles.testHapticText}>Probar pulso</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.settingRow}>
          <View style={styles.settingCopy}>
            <Text style={styles.settingTitle}>Guía háptica en respiración</Text>
            <Text style={styles.settingSub}>
              Pulso distinto al inhalar, sostener y exhalar (sin mirar pantalla)
            </Text>
          </View>
          <Switch
            value={mindfulnessSettings.hapticsEnabled}
            onValueChange={(val) => updateMindfulnessSettings({ hapticsEnabled: val })}
            trackColor={{ false: COLORS.bgElevated, true: COLORS.primary }}
            thumbColor={COLORS.textPrimary}
            accessibilityLabel="Activar guía háptica en respiración"
          />
        </View>

        <View style={styles.settingRow}>
          <View style={styles.settingCopy}>
            <Text style={styles.settingTitle}>
              Recordatorio nocturno ({reminderTimeLabel})
            </Text>
            <Text style={styles.settingSub}>
              Notificación diaria para 3 min de respiración 4-7-8 antes de dormir
            </Text>
          </View>
          <Switch
            value={mindfulnessSettings.preSleepReminderEnabled}
            onValueChange={(val) =>
              updateMindfulnessSettings({ preSleepReminderEnabled: val })
            }
            trackColor={{ false: COLORS.bgElevated, true: COLORS.purple }}
            thumbColor={COLORS.textPrimary}
            accessibilityLabel="Activar recordatorio nocturno pre-sueño"
          />
        </View>

        <View style={[styles.settingRow, styles.settingRowLast]}>
          <View style={styles.settingCopy}>
            <Text style={styles.settingTitle}>Notificar meta de ayuno</Text>
            <Text style={styles.settingSub}>
              Aviso local cuando se complete tu ventana de ayuno intermitente
            </Text>
          </View>
          <Switch
            value={mindfulnessSettings.fastingMilestoneNotifEnabled}
            onValueChange={(val) =>
              updateMindfulnessSettings({ fastingMilestoneNotifEnabled: val })
            }
            trackColor={{ false: COLORS.bgElevated, true: COLORS.info }}
            thumbColor={COLORS.textPrimary}
            accessibilityLabel="Notificar al cumplir la meta de ayuno"
          />
        </View>
      </View>

      {/* Card 5: Historial de Sesiones */}
      <View style={styles.card}>
        <View style={styles.cardHeaderRow}>
          <View style={styles.cardTitleGroup}>
            <Ionicons name="time-outline" size={18} color={COLORS.textSecondary} />
            <Text style={styles.cardTitle}>Historial de Mindfulness</Text>
          </View>
          <Text style={styles.checkedCountText}>
            Total acumulado: {weeklyMindfulStats.totalMinutes} min
          </Text>
        </View>

        {mindfulnessSessions.length === 0 ? (
          <Text style={styles.emptyHistoryText}>
            Aún no registras sesiones guiadas. Empieza con 2 o 3 minutos arriba o activa el guía
            4-6 durante el descanso entre series.
          </Text>
        ) : (
          mindfulnessSessions.slice(0, 8).map((session) => {
            const proto = BREATHING_PROTOCOLS[session.mode];
            const moodMeta = session.moodTag
              ? MINDFULNESS_MOOD_META[session.moodTag]
              : undefined;
            const hasExtraMeta =
              session.bpmDelta !== undefined ||
              (session.stressBefore !== undefined && session.stressAfter !== undefined) ||
              moodMeta !== undefined;

            return (
              <View key={session.id} style={styles.historyRow}>
                <View style={styles.historyLeft}>
                  <Ionicons
                    name={proto?.icon ?? 'leaf-outline'}
                    size={16}
                    color={proto?.color ?? COLORS.primary}
                  />
                  <View style={styles.historyTextWrap}>
                    <Text style={styles.historyTitle}>{session.modeLabel}</Text>
                    <Text style={styles.historySub}>
                      {session.date} • {session.timestamp} • {session.cyclesCompleted} ciclos
                    </Text>
                    {hasExtraMeta && (
                      <View style={styles.historyMetaBadgesRow}>
                        {session.bpmDelta !== undefined &&
                          session.startBpm !== undefined &&
                          session.endBpm !== undefined && (
                            <View style={styles.historyMetaBadge}>
                              <Ionicons name="heart" size={11} color={COLORS.danger} />
                              <Text style={styles.historyMetaBadgeText}>
                                {session.startBpm}→{session.endBpm} bpm (
                                {session.bpmDelta > 0
                                  ? `+${session.bpmDelta}`
                                  : session.bpmDelta}
                                )
                              </Text>
                            </View>
                          )}
                        {session.stressBefore !== undefined &&
                          session.stressAfter !== undefined && (
                            <View style={styles.historyMetaBadge}>
                              <Text style={styles.historyMetaBadgeText}>
                                Estrés {session.stressBefore}→{session.stressAfter}
                              </Text>
                            </View>
                          )}
                        {moodMeta && (
                          <View
                            style={[
                              styles.historyMetaBadge,
                              { borderColor: `${moodMeta.color}66` },
                            ]}
                          >
                            <Text
                              style={[
                                styles.historyMetaBadgeText,
                                { color: moodMeta.color },
                              ]}
                            >
                              {moodMeta.label}
                            </Text>
                          </View>
                        )}
                      </View>
                    )}
                  </View>
                </View>
                <Text
                  style={[styles.historyDur, { color: proto?.color ?? COLORS.primary }]}
                  numberOfLines={1}
                >
                  {formatDurationLabel(session.durationSeconds)}
                </Text>
              </View>
            );
          })
        )}
      </View>

      <Text style={styles.disclaimerText}>
        Nota: Las métricas de recuperación y estrés combinan datos estimados de sueño, pulso en
        reposo y auto-registro para bienestar general; no constituyen diagnóstico médico.
      </Text>

      <BreathingGuideModal
        visible={guideVisible}
        initialMode={selectedMode}
        initialDurationSec={selectedDurationSec}
        onClose={() => setGuideVisible(false)}
      />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bgPrimary },
  content: { padding: SPACING.lg, paddingBottom: 120 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: SPACING.sm,
    marginBottom: SPACING.lg,
  },
  headerTextWrap: { flex: 1, minWidth: 0 },
  title: { fontSize: 24, fontWeight: '800', color: COLORS.textPrimary },
  subtitle: { fontSize: 13, color: COLORS.textMuted, marginTop: 2 },
  todayPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 0,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.35)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  todayPillText: { fontSize: 12, fontWeight: '700', color: COLORS.primary },

  card: {
    backgroundColor: COLORS.bgSurface,
    borderRadius: 16,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  cardTitleGroup: { flexDirection: 'row', alignItems: 'center', gap: 7, flex: 1, minWidth: 0, paddingRight: 8 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary, flexShrink: 1 },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    flexShrink: 0,
  },
  statusBadgeText: { fontSize: 11, fontWeight: '700' },

  metricsRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  metricTile: {
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
    backgroundColor: COLORS.bgElevated,
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  metricLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 4 },
  metricLabel: { fontSize: 11, color: COLORS.textMuted, flexShrink: 1 },
  metricValue: { fontSize: 15, fontWeight: '800', color: COLORS.textPrimary, fontVariant: ['tabular-nums'] },

  recommendationBox: {
    backgroundColor: COLORS.bgPrimary,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  recommendationBoxWarn: {
    borderColor: 'rgba(245, 158, 11, 0.45)',
    backgroundColor: 'rgba(245, 158, 11, 0.08)',
  },
  recommendationTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  recommendationBody: {
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 17,
    marginBottom: 10,
  },
  primaryCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  primaryCtaText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textOnAccent,
  },

  sectionHint: { fontSize: 12, color: COLORS.textMuted, marginBottom: 10, lineHeight: 17 },
  durationChipRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  durationChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  durationChipActive: {
    backgroundColor: COLORS.infoSoft,
    borderColor: COLORS.info,
  },
  durationChipText: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
  durationChipTextActive: { color: COLORS.info, fontWeight: '700' },

  protocolList: { gap: 10 },
  protocolCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.bgPrimary,
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  protocolIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  protocolInfo: { flex: 1 },
  protocolTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  protocolTitle: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary },
  cadencePill: {
    backgroundColor: COLORS.bgElevated,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  cadenceText: { fontSize: 10, fontWeight: '800' },
  protocolDesc: { fontSize: 11, color: COLORS.textMuted, marginTop: 2, lineHeight: 15 },
  startMiniBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    backgroundColor: COLORS.bgElevated,
  },
  startMiniBtnText: { fontSize: 12, fontWeight: '800' },

  checkedCountText: { fontSize: 11, color: COLORS.textMuted },
  insightBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: COLORS.bgPrimary,
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  insightBannerText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 17,
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
  },
  secondaryBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.primary },

  testHapticBtn: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  testHapticText: { fontSize: 11, fontWeight: '600', color: COLORS.textSecondary },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  settingRowLast: { borderBottomWidth: 0, paddingBottom: 2 },
  settingCopy: { flex: 1 },
  settingTitle: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary },
  settingSub: { fontSize: 11, color: COLORS.textMuted, marginTop: 2, lineHeight: 15 },

  emptyHistoryText: { fontSize: 12, color: COLORS.textMuted, lineHeight: 18 },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  historyLeft: { flexDirection: 'row', alignItems: 'center', gap: 9, flex: 1, minWidth: 0 },
  historyTextWrap: { flex: 1, minWidth: 0 },
  historyTitle: { fontSize: 13, fontWeight: '600', color: COLORS.textPrimary },
  historySub: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  historyMetaBadgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    marginTop: 5,
  },
  historyMetaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.bgPrimary,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  historyMetaBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  historyDur: {
    fontSize: 13,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    flexShrink: 0,
    marginLeft: 8,
  },

  disclaimerText: {
    fontSize: 11,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 16,
    marginTop: 4,
  },
});
