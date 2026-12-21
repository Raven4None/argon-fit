import React, { useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { useFitness } from '../context/FitnessContext';
import { FastingSession } from '../types';
import {
  FASTING_PROTOCOLS,
  formatDurationHMS,
  formatTargetEndTime,
  getMetabolicStage,
  METABOLIC_STAGES,
} from '../utils/fastingCalculator';
import { NativeAdCard } from '../components/NativeAdCard';
import { BreathingGuideModal } from '../components/BreathingGuideModal';
import { COLORS, HIT_SLOP } from '../theme/tokens';

const START_OFFSETS = [
  { label: 'Ahora', minutesAgo: 0 },
  { label: 'Hace 30m', minutesAgo: 30 },
  { label: 'Hace 1h', minutesAgo: 60 },
  { label: 'Hace 2h', minutesAgo: 120 },
];

export const FastingScreen: React.FC = () => {
  const {
    fasting,
    todayMetrics,
    profile,
    mindfulnessSettings,
    setFastingProtocol,
    startFasting,
    endFasting,
    addWater,
    updateMindfulnessSettings,
  } = useFitness();

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [selectedOffsetMin, setSelectedOffsetMin] = useState<number>(0);
  const [justFinishedSession, setJustFinishedSession] = useState<FastingSession | null>(null);
  const [cravingModalVisible, setCravingModalVisible] = useState(false);

  useEffect(() => {
    if (!fasting.activeSession) return;
    setNowMs(Date.now());
    const id = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(id);
  }, [fasting.activeSession]);

  const activeSession = fasting.activeSession;
  const selectedProtoInfo =
    FASTING_PROTOCOLS.find((p) => p.id === fasting.selectedProtocol) || FASTING_PROTOCOLS[1];
  const targetHours = activeSession
    ? activeSession.targetHours
    : fasting.selectedProtocol === 'custom'
    ? fasting.customFastingHours
    : selectedProtoInfo.fastHours;
  const eatWindowHours = Math.max(0, 24 - targetHours);

  const elapsedMs = activeSession
    ? Math.max(0, nowMs - new Date(activeSession.startedAt).getTime())
    : 0;
  const elapsedHours = elapsedMs / (3600 * 1000);
  const targetMs = targetHours * 3600 * 1000;
  const remainingMs = Math.max(0, targetMs - elapsedMs);
  const extraMs = Math.max(0, elapsedMs - targetMs);
  const goalReached = activeSession ? elapsedMs >= targetMs : false;
  const progressRatio = activeSession ? Math.min(1, elapsedMs / Math.max(1, targetMs)) : 0;
  const isInCravingWindow = Boolean(
    activeSession && elapsedHours >= 10 && elapsedHours < 14 && !goalReached
  );

  const metabolic = getMetabolicStage(elapsedHours);

  // Anillo SVG OLED
  const size = 220;
  const strokeWidth = 14;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progressRatio);
  const ringColor = activeSession
    ? goalReached
      ? '#10B981'
      : metabolic.current.color
    : '#334155';

  const handleStart = () => {
    setJustFinishedSession(null);
    startFasting(selectedOffsetMin);
  };

  const handleEnd = () => {
    const finished = endFasting();
    if (finished) {
      setJustFinishedSession(finished);
    }
  };

  const formatStartLabel = (iso: string) => {
    const d = new Date(iso);
    const now = new Date();
    const isToday =
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate();
    const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return isToday ? `Hoy, ${time}` : `${d.getDate()}/${d.getMonth() + 1}, ${time}`;
  };

  const finishedStage = justFinishedSession
    ? getMetabolicStage(justFinishedSession.durationHours || 0).current
    : null;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.pageTitle}>Asistente de Ayuno</Text>
      <Text style={styles.pageSubtitle}>
        Protocolos flexibles, seguimiento metabólico en vivo y ventana de alimentación
      </Text>

      {/* Tarjeta de Logro al finalizar un ayuno */}
      {justFinishedSession && !activeSession && (
        <View style={styles.achievementCard}>
          <View style={styles.achievementHeader}>
            <View style={styles.achievementBadge}>
              <Ionicons
                name={justFinishedSession.completedGoal ? 'trophy' : 'checkmark-circle'}
                size={22}
                color="#10B981"
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.achievementTitle}>
                {justFinishedSession.completedGoal
                  ? '¡Ayuno Completado con Éxito!'
                  : 'Ayuno Finalizado'}
              </Text>
              <Text style={styles.achievementSub}>
                Duración: {justFinishedSession.durationHours?.toFixed(1)}h de{' '}
                {justFinishedSession.targetHours}h ({justFinishedSession.protocol}) • Etapa
                alcanzada: {finishedStage?.shortTitle}
              </Text>
            </View>
            <TouchableOpacity onPress={() => setJustFinishedSession(null)}>
              <Ionicons name="close" size={18} color="#94A3B8" />
            </TouchableOpacity>
          </View>

          <NativeAdCard placement="fasting_complete" compact />
        </View>
      )}

      {/* Selector de Protocolo */}
      <View style={styles.card}>
        <Text style={styles.sectionLabel}>Protocolo de Ayuno</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.protocolList}
        >
          {FASTING_PROTOCOLS.map((p) => {
            const active = fasting.selectedProtocol === p.id;
            const displayFast =
              p.id === 'custom' ? fasting.customFastingHours : p.fastHours;
            const displayEat = Math.max(0, 24 - displayFast);

            return (
              <TouchableOpacity
                key={p.id}
                style={[styles.protocolChip, active && styles.protocolChipActive]}
                onPress={() => setFastingProtocol(p.id)}
                disabled={!!activeSession}
              >
                <Text style={[styles.protocolName, active && styles.protocolNameActive]}>
                  {p.id === 'custom' ? `${displayFast}:${displayEat}` : p.label}
                </Text>
                <Text style={[styles.protocolBadge, active && { color: '#064E3B' }]}>
                  {p.badge}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {fasting.selectedProtocol === 'custom' && !activeSession && (
          <View style={styles.customHoursRow}>
            <Text style={styles.customHoursLabel}>Horas de ayuno objetivo:</Text>
            <View style={styles.customControls}>
              <TouchableOpacity
                style={styles.stepCircleBtn}
                onPress={() =>
                  setFastingProtocol('custom', fasting.customFastingHours - 1)
                }
                hitSlop={HIT_SLOP}
                accessibilityRole="button"
                accessibilityLabel="Restar una hora al objetivo de ayuno"
              >
                <Text style={styles.stepCircleText}>-1h</Text>
              </TouchableOpacity>
              <Text style={styles.customHoursValue}>{fasting.customFastingHours}h</Text>
              <TouchableOpacity
                style={styles.stepCircleBtn}
                onPress={() =>
                  setFastingProtocol('custom', fasting.customFastingHours + 1)
                }
                hitSlop={HIT_SLOP}
                accessibilityRole="button"
                accessibilityLabel="Sumar una hora al objetivo de ayuno"
              >
                <Text style={styles.stepCircleText}>+1h</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        <Text style={styles.protocolDesc}>{selectedProtoInfo.description}</Text>
      </View>

      {/* Anillo Central OLED */}
      <View style={styles.heroCard}>
        {activeSession ? (
          <View
            style={[
              styles.stagePill,
              {
                backgroundColor: `${metabolic.current.color}20`,
                borderColor: `${metabolic.current.color}66`,
              },
            ]}
          >
            <Ionicons
              name={metabolic.current.icon}
              size={15}
              color={metabolic.current.color}
            />
            <Text style={[styles.stagePillText, { color: metabolic.current.color }]}>
              {metabolic.current.title}
            </Text>
          </View>
        ) : (
          <View style={styles.readyPill}>
            <Ionicons name="time-outline" size={15} color="#94A3B8" />
            <Text style={styles.readyPillText}>
              Meta: {targetHours}h Ayuno / {eatWindowHours}h Comida
            </Text>
          </View>
        )}

        <View style={styles.ringWrap}>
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
              stroke={ringColor}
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

          <View style={[styles.ringCenter, { width: size - strokeWidth * 2 - 16 }]}>
            {activeSession ? (
              <>
                <Text style={styles.ringCaption} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>TIEMPO TRANSCURRIDO</Text>
                <Text style={styles.ringClock} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.68}>{formatDurationHMS(elapsedMs)}</Text>
                <Text
                  style={[
                    styles.ringSubClock,
                    goalReached && { color: '#10B981', fontWeight: '700' },
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.7}
                >
                  {goalReached
                    ? `¡Meta cumplida! +${formatDurationHMS(extraMs)}`
                    : `Faltan ${formatDurationHMS(remainingMs)}`}
                </Text>
              </>
            ) : (
              <>
                <Text style={styles.ringCaption} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>PROTOCOLO LISTO</Text>
                <Text style={styles.ringClock} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.68}>{targetHours}:00:00</Text>
                <Text style={styles.ringSubClock} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
                  Ventana de comida: {eatWindowHours}h
                </Text>
              </>
            )}
          </View>
        </View>

        {activeSession ? (
          <>
            <View style={styles.timeMarksRow}>
              <View style={styles.timeMarkBox}>
                <Text
                  style={styles.timeMarkLabel}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.74}
                >
                  Inicio
                </Text>
                <Text
                  style={styles.timeMarkVal}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.74}
                >
                  {formatStartLabel(activeSession.startedAt)}
                </Text>
              </View>
              <View style={styles.timeMarkDivider} />
              <View style={styles.timeMarkBox}>
                <Text
                  style={styles.timeMarkLabel}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.74}
                >
                  Meta ({targetHours}h)
                </Text>
                <Text
                  style={[styles.timeMarkVal, { color: '#10B981' }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.74}
                >
                  {formatTargetEndTime(activeSession.startedAt, targetHours)}
                </Text>
              </View>
            </View>

            {metabolic.next && (
              <Text style={styles.nextStageNote}>
                Próxima etapa: <Text style={{ color: metabolic.next.color }}>{metabolic.next.shortTitle}</Text> en{' '}
                {metabolic.hoursToNext.toFixed(1)}h
              </Text>
            )}

            {isInCravingWindow && (
              <View style={styles.cravingWindowBanner}>
                <Ionicons name="flame-outline" size={18} color={COLORS.warning} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.cravingWindowTitle}>
                    Franja crítica de hambre (10h–14h)
                  </Text>
                  <Text style={styles.cravingWindowSub}>
                    Estás en transición metabólica. 2 min de respiración 4-4-4-4 ayudan a
                    pasar el pico de grelina.
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.cravingWindowBtn}
                  onPress={() => setCravingModalVisible(true)}
                  hitSlop={HIT_SLOP}
                >
                  <Text style={styles.cravingWindowBtnText}>SOS Respirar 2m</Text>
                </TouchableOpacity>
              </View>
            )}

            <TouchableOpacity style={styles.endFastBtn} onPress={handleEnd}>
              <Ionicons name="stop-circle-outline" size={20} color="#F8FAFC" />
              <Text style={styles.endFastBtnText}>Finalizar Ayuno</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <Text style={styles.offsetLabel}>¿Cuándo fue tu última comida?</Text>
            <View style={styles.offsetRow}>
              {START_OFFSETS.map((opt) => {
                const active = selectedOffsetMin === opt.minutesAgo;
                return (
                  <TouchableOpacity
                    key={opt.minutesAgo}
                    style={[styles.offsetChip, active && styles.offsetChipActive]}
                    onPress={() => setSelectedOffsetMin(opt.minutesAgo)}
                  >
                    <Text
                      style={[
                        styles.offsetChipText,
                        active && styles.offsetChipTextActive,
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity style={styles.startFastBtn} onPress={handleStart}>
              <Ionicons name="play" size={18} color="#020617" />
              <Text style={styles.startFastBtnText}>
                Iniciar Ayuno {targetHours}h
              </Text>
            </TouchableOpacity>
          </>
        )}
      </View>

      {/* Hidratación durante el Ayuno */}
      <View style={styles.hydrationCard}>
        <View style={styles.hydrationInfo}>
          <View style={styles.hydrationIconBox}>
            <Ionicons name="water" size={20} color="#38BDF8" />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.hydrationTitle}>
              Hidratación en Ayuno ({todayMetrics.waterMl}/{profile.waterGoalMl} ml)
            </Text>
            <Text style={styles.hydrationSub}>
              Agua, café negro, té o mate sin azúcar mantienen tu ayuno intacto.
            </Text>
          </View>
        </View>
        <TouchableOpacity
          style={styles.addWaterBtn}
          onPress={() => addWater(250)}
          hitSlop={HIT_SLOP}
          accessibilityRole="button"
          accessibilityLabel="Sumar 250 mililitros de agua"
        >
          <Text style={styles.addWaterBtnText}>+250 ml</Text>
        </TouchableOpacity>
      </View>

      {/* SOS Antojo (Mindfulness 4-4-4-4) + Notificación de Meta */}
      <View
        style={[
          styles.sosCard,
          isInCravingWindow && styles.sosCardCravingActive,
        ]}
      >
        <View style={styles.sosTopRow}>
          <View style={styles.sosIconBox}>
            <Ionicons name="leaf-outline" size={20} color={COLORS.primary} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.sosTitle}>¿Ola de hambre o ansiedad?</Text>
            <Text style={styles.sosSub}>
              2 min de respiración cuadrada (4-4-4-4) ayudan a bajar el pico de grelina.
            </Text>
          </View>
          <TouchableOpacity
            style={styles.sosBtn}
            onPress={() => setCravingModalVisible(true)}
            hitSlop={HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel="Iniciar respiración anti antojos de 2 minutos"
          >
            <Text style={styles.sosBtnText}>Respirar 2m</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.notifToggleRow}
          onPress={() =>
            void updateMindfulnessSettings({
              fastingMilestoneNotifEnabled: !mindfulnessSettings.fastingMilestoneNotifEnabled,
            })
          }
          accessibilityRole="switch"
          accessibilityState={{ checked: mindfulnessSettings.fastingMilestoneNotifEnabled }}
        >
          <Ionicons
            name={
              mindfulnessSettings.fastingMilestoneNotifEnabled
                ? 'notifications'
                : 'notifications-off-outline'
            }
            size={16}
            color={
              mindfulnessSettings.fastingMilestoneNotifEnabled
                ? COLORS.primary
                : COLORS.textMuted
            }
          />
          <Text style={styles.notifToggleText}>
            Notificarme al cumplir la meta del ayuno
          </Text>
          <View
            style={[
              styles.notifPill,
              mindfulnessSettings.fastingMilestoneNotifEnabled && styles.notifPillActive,
            ]}
          >
            <Text
              style={[
                styles.notifPillText,
                mindfulnessSettings.fastingMilestoneNotifEnabled && {
                  color: COLORS.textOnAccent,
                },
              ]}
            >
              {mindfulnessSettings.fastingMilestoneNotifEnabled ? 'Activo' : 'Off'}
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.notifToggleRow}
          onPress={() =>
            void updateMindfulnessSettings({
              fastingCravingNotifEnabled: !(
                mindfulnessSettings.fastingCravingNotifEnabled ?? true
              ),
            })
          }
          accessibilityRole="switch"
          accessibilityState={{
            checked: mindfulnessSettings.fastingCravingNotifEnabled ?? true,
          }}
        >
          <Ionicons
            name="leaf-outline"
            size={16}
            color={
              (mindfulnessSettings.fastingCravingNotifEnabled ?? true)
                ? COLORS.warning
                : COLORS.textMuted
            }
          />
          <Text style={styles.notifToggleText}>
            Aviso preventivo a las 12h (pico de hambre)
          </Text>
          <View
            style={[
              styles.notifPill,
              (mindfulnessSettings.fastingCravingNotifEnabled ?? true) &&
                styles.notifPillActive,
            ]}
          >
            <Text
              style={[
                styles.notifPillText,
                (mindfulnessSettings.fastingCravingNotifEnabled ?? true) && {
                  color: COLORS.textOnAccent,
                },
              ]}
            >
              {(mindfulnessSettings.fastingCravingNotifEnabled ?? true)
                ? 'Activo'
                : 'Off'}
            </Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* Línea de Tiempo de Etapas Metabólicas */}
      <View style={styles.card}>
        <Text style={styles.sectionLabel}>Etapas Metabólicas del Ayuno</Text>
        {METABOLIC_STAGES.map((stage) => {
          const isReached = activeSession && elapsedHours >= stage.minHours;
          const isCurrent = activeSession && metabolic.current.id === stage.id;
          const rangeLabel =
            stage.maxHours !== null
              ? `${stage.minHours}h - ${stage.maxHours}h`
              : `${stage.minHours}h+`;

          return (
            <View
              key={stage.id}
              style={[
                styles.stageRow,
                isCurrent && { borderColor: stage.color, backgroundColor: `${stage.color}12` },
              ]}
            >
              <View style={[styles.stageIconCircle, { backgroundColor: `${stage.color}22` }]}>
                <Ionicons name={stage.icon} size={17} color={stage.color} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <View style={styles.stageTitleRow}>
                  <Text style={styles.stageTitle}>{stage.title}</Text>
                  <Text style={[styles.stageHoursTag, { color: stage.color }]}>
                    {rangeLabel}
                  </Text>
                </View>
                <Text style={styles.stageDesc}>{stage.description}</Text>
              </View>
              {isCurrent ? (
                <View style={[styles.statusBadge, { backgroundColor: stage.color }]}>
                  <Text style={styles.statusBadgeText}>EN CURSO</Text>
                </View>
              ) : isReached ? (
                <Ionicons name="checkmark-circle" size={18} color="#10B981" />
              ) : null}
            </View>
          );
        })}
      </View>

      {/* Historial Reciente de Ayunos */}
      <View style={styles.card}>
        <Text style={styles.sectionLabel}>Historial Reciente</Text>
        {fasting.history.length === 0 ? (
          <Text style={styles.emptyHistory}>
            Aún no hay sesiones registradas. ¡Inicia tu primer ayuno arriba!
          </Text>
        ) : (
          fasting.history.slice(0, 7).map((item) => {
            const endD = item.endedAt ? new Date(item.endedAt) : new Date(item.startedAt);
            const dateLabel = `${endD.getDate()}/${endD.getMonth() + 1}`;
            return (
              <View key={item.id} style={styles.historyRow}>
                <View style={styles.historyLeft}>
                  <Text style={styles.historyTitle}>
                    Protocolo {item.protocol} • {dateLabel}
                  </Text>
                  <Text style={styles.historySub}>
                    Duración: {item.durationHours?.toFixed(1) || '0.0'}h (Meta {item.targetHours}h)
                  </Text>
                </View>
                <View
                  style={[
                    styles.historyBadge,
                    {
                      backgroundColor: item.completedGoal
                        ? 'rgba(16, 185, 129, 0.16)'
                        : 'rgba(245, 158, 11, 0.16)',
                    },
                  ]}
                >
                  <Ionicons
                    name={item.completedGoal ? 'checkmark-circle' : 'time-outline'}
                    size={13}
                    color={item.completedGoal ? '#34D399' : '#FBBF24'}
                  />
                  <Text
                    style={[
                      styles.historyBadgeText,
                      { color: item.completedGoal ? '#34D399' : '#FBBF24' },
                    ]}
                  >
                    {item.completedGoal ? 'Meta' : 'Parcial'}
                  </Text>
                </View>
              </View>
            );
          })
        )}
      </View>

      <View style={styles.safetyNoticeCard}>
        <Ionicons name="information-circle-outline" size={16} color={COLORS.textMuted} />
        <Text style={styles.safetyNoticeText}>
          El ayuno intermitente es opcional y está pensado para adultos sanos. Prioriza tu
          hidratación y consulta a un profesional de la salud ante cualquier duda.
        </Text>
      </View>

      <BreathingGuideModal
        visible={cravingModalVisible}
        initialMode="fasting_craving"
        onClose={() => setCravingModalVisible(false)}
      />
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
  achievementCard: {
    backgroundColor: '#064E3B40',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#10B981',
    marginBottom: 14,
  },
  achievementHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  achievementBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(16, 185, 129, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  achievementTitle: {
    color: '#34D399',
    fontSize: 14,
    fontWeight: '800',
  },
  achievementSub: {
    color: '#D1FAE5',
    fontSize: 11,
    marginTop: 2,
    lineHeight: 16,
  },
  card: {
    backgroundColor: '#0F172A',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1E293B',
    marginBottom: 14,
  },
  sectionLabel: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 10,
  },
  protocolList: {
    gap: 8,
    paddingBottom: 4,
  },
  protocolChip: {
    backgroundColor: '#020617',
    borderWidth: 1,
    borderColor: '#1E293B',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 9,
    alignItems: 'center',
    minWidth: 82,
  },
  protocolChipActive: {
    backgroundColor: '#10B981',
    borderColor: '#10B981',
  },
  protocolName: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '800',
  },
  protocolNameActive: {
    color: '#020617',
  },
  protocolBadge: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '700',
    marginTop: 2,
  },
  customHoursRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    backgroundColor: '#020617',
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  customHoursLabel: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '600',
  },
  customControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepCircleBtn: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  stepCircleText: {
    color: '#38BDF8',
    fontSize: 12,
    fontWeight: '800',
  },
  customHoursValue: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '800',
    minWidth: 34,
    textAlign: 'center',
  },
  protocolDesc: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 10,
    lineHeight: 16,
  },
  heroCard: {
    backgroundColor: '#0F172A',
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: '#1E293B',
    marginBottom: 14,
    alignItems: 'center',
  },
  stagePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
  },
  stagePillText: {
    fontSize: 12,
    fontWeight: '800',
  },
  readyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#020617',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  readyPillText: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '700',
  },
  ringWrap: {
    width: 220,
    height: 220,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
  },
  ringCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  ringCaption: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  ringClock: {
    color: '#F8FAFC',
    fontSize: 30,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
    marginTop: 4,
  },
  ringSubClock: {
    color: '#94A3B8',
    fontSize: 11.5,
    marginTop: 4,
    textAlign: 'center',
  },
  timeMarksRow: {
    flexDirection: 'row',
    width: '100%',
    backgroundColor: '#020617',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginTop: 16,
    alignItems: 'center',
  },
  timeMarkBox: {
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
    alignItems: 'center',
  },
  timeMarkDivider: {
    width: 1,
    height: 28,
    backgroundColor: '#1E293B',
  },
  timeMarkLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '600',
  },
  timeMarkVal: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  nextStageNote: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 10,
  },
  offsetLabel: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 14,
    marginBottom: 8,
  },
  offsetRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 8,
  },
  offsetChip: {
    flex: 1,
    backgroundColor: '#020617',
    borderWidth: 1,
    borderColor: '#1E293B',
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
  },
  offsetChipActive: {
    borderColor: '#38BDF8',
    backgroundColor: 'rgba(56, 189, 248, 0.14)',
  },
  offsetChipText: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '700',
  },
  offsetChipTextActive: {
    color: '#38BDF8',
  },
  startFastBtn: {
    width: '100%',
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#10B981',
    paddingVertical: 13,
    borderRadius: 14,
    gap: 8,
  },
  startFastBtnText: {
    color: '#020617',
    fontSize: 14,
    fontWeight: '800',
  },
  endFastBtn: {
    width: '100%',
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EF444422',
    borderWidth: 1,
    borderColor: '#EF4444',
    paddingVertical: 13,
    borderRadius: 14,
    gap: 8,
  },
  endFastBtnText: {
    color: '#FCA5A5',
    fontSize: 14,
    fontWeight: '800',
  },
  hydrationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1E293B',
    marginBottom: 14,
    gap: 10,
  },
  hydrationInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  hydrationIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(56, 189, 248, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hydrationTitle: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '700',
  },
  hydrationSub: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 2,
    lineHeight: 15,
  },
  addWaterBtn: {
    backgroundColor: '#0284C7',
    paddingHorizontal: 12,
    minHeight: 44,
    justifyContent: 'center',
    borderRadius: 10,
    flexShrink: 0,
  },
  addWaterBtnText: {
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '800',
  },
  stageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#020617',
    borderRadius: 12,
    padding: 11,
    borderWidth: 1,
    borderColor: '#1E293B',
    marginBottom: 8,
    gap: 10,
  },
  stageIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stageTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  stageTitle: {
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
    minWidth: 0,
  },
  stageHoursTag: {
    fontSize: 10,
    fontWeight: '800',
    flexShrink: 0,
  },
  stageDesc: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 2,
    lineHeight: 15,
  },
  statusBadge: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusBadgeText: {
    color: '#020617',
    fontSize: 9,
    fontWeight: '900',
  },
  emptyHistory: {
    color: COLORS.textMuted,
    fontSize: 12,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
  },
  historyLeft: {
    flex: 1,
  },
  historyTitle: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '700',
  },
  historySub: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  historyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    flexShrink: 0,
  },
  historyBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  safetyNoticeCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingHorizontal: 4,
    marginBottom: 8,
  },
  safetyNoticeText: {
    flex: 1,
    color: COLORS.textMuted,
    fontSize: 11,
    lineHeight: 16,
  },
  sosCard: {
    backgroundColor: '#0F172A',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#10B98144',
    marginBottom: 14,
  },
  sosCardCravingActive: {
    borderColor: '#F59E0B',
    backgroundColor: 'rgba(245, 158, 11, 0.08)',
  },
  cravingWindowBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.55)',
    borderRadius: 14,
    padding: 11,
    marginTop: 12,
  },
  cravingWindowTitle: {
    color: '#FBBF24',
    fontSize: 12,
    fontWeight: '800',
  },
  cravingWindowSub: {
    color: '#E2E8F0',
    fontSize: 11,
    lineHeight: 15,
    marginTop: 2,
  },
  cravingWindowBtn: {
    backgroundColor: '#F59E0B',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    flexShrink: 0,
  },
  cravingWindowBtnText: {
    color: '#020617',
    fontSize: 11,
    fontWeight: '800',
  },
  sosTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  sosIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sosTitle: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '700',
  },
  sosSub: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 2,
    lineHeight: 15,
  },
  sosBtn: {
    backgroundColor: '#10B981',
    paddingHorizontal: 11,
    minHeight: 40,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  sosBtnText: {
    color: '#020617',
    fontSize: 11.5,
    fontWeight: '800',
  },
  notifToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
    gap: 8,
  },
  notifToggleText: {
    flex: 1,
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '600',
  },
  notifPill: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  notifPillActive: {
    backgroundColor: '#10B981',
  },
  notifPillText: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '800',
  },
});
