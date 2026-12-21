import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFitness } from '../context/FitnessContext';
import { BreathingModeId, MindfulnessMoodTag } from '../types';
import {
  BREATHING_MODE_ORDER,
  BREATHING_PROTOCOLS,
  MINDFULNESS_MOOD_META,
  MINDFULNESS_MOOD_ORDER,
  triggerBreathingHaptic,
} from '../utils/mindfulnessProtocols';
import { COLORS, HIT_SLOP, SPACING } from '../theme/tokens';

interface BreathingPacerInlineProps {
  active: boolean;
  mode: BreathingModeId;
  hapticsEnabled: boolean;
}

/**
 * Guía visual y háptica compacta pensada para acompañar el descanso entre series.
 */
export const BreathingPacerInline: React.FC<BreathingPacerInlineProps> = ({
  active,
  mode,
  hapticsEnabled,
}) => {
  const protocol = BREATHING_PROTOCOLS[mode];
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [phaseLeftSec, setPhaseLeftSec] = useState(protocol.phases[0].seconds);
  const [reduceMotion, setReduceMotion] = useState(false);

  const scaleAnim = useRef(new Animated.Value(0.74)).current;
  const activeAnimRef = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((val) => {
        if (mounted) setReduceMotion(Boolean(val));
      })
      .catch(() => {});

    const sub = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (val) => setReduceMotion(Boolean(val))
    );
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);

  useEffect(() => {
    setPhaseIdx(0);
    setPhaseLeftSec(protocol.phases[0].seconds);
    scaleAnim.setValue(0.74);
  }, [mode, active, protocol, scaleAnim]);

  useEffect(() => {
    if (!active) {
      activeAnimRef.current?.stop();
      return;
    }

    const phase = protocol.phases[phaseIdx];
    triggerBreathingHaptic(phase.kind, hapticsEnabled);

    const targetScale =
      phase.kind === 'inhale' || phase.kind === 'hold' ? 1.0 : 0.72;

    if (reduceMotion) {
      scaleAnim.setValue(targetScale);
    } else if (phase.kind === 'inhale' || phase.kind === 'exhale') {
      activeAnimRef.current?.stop();
      const anim = Animated.timing(scaleAnim, {
        toValue: targetScale,
        duration: phase.seconds * 1000,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      });
      activeAnimRef.current = anim;
      anim.start();
    } else {
      scaleAnim.setValue(targetScale);
    }
  }, [active, phaseIdx, protocol, hapticsEnabled, reduceMotion, scaleAnim]);

  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => {
      setPhaseLeftSec((prev) => {
        if (prev <= 1) {
          setPhaseIdx((curIdx) => {
            const nextIdx = (curIdx + 1) % protocol.phases.length;
            setPhaseLeftSec(protocol.phases[nextIdx].seconds);
            return nextIdx;
          });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [active, protocol]);

  const currentPhase = protocol.phases[phaseIdx];

  return (
    <View style={[styles.inlineCard, { borderColor: `${protocol.color}55` }]}>
      <View style={styles.inlineOrbWrap}>
        <Animated.View
          style={[
            styles.inlineOrbOuter,
            {
              borderColor: `${protocol.color}66`,
              backgroundColor: `${protocol.color}22`,
              transform: [{ scale: scaleAnim }],
            },
          ]}
        >
          <View
            style={[styles.inlineOrbCore, { backgroundColor: protocol.color }]}
          />
        </Animated.View>
      </View>

      <View style={styles.inlineTextCol}>
        <Text style={[styles.inlineModeLabel, { color: protocol.color }]}>
          {protocol.shortLabel} ({protocol.cadenceLabel})
        </Text>
        <Text style={styles.inlinePhaseText}>
          {currentPhase.label} • {phaseLeftSec}s
        </Text>
      </View>

      <View style={styles.inlineHapticBadge}>
        <Ionicons
          name={hapticsEnabled ? 'radio-outline' : 'volume-mute-outline'}
          size={14}
          color={hapticsEnabled ? protocol.color : COLORS.textMuted}
        />
        <Text style={styles.inlineHapticText}>
          {hapticsEnabled ? 'Háptico' : 'Visual'}
        </Text>
      </View>
    </View>
  );
};

interface BreathingGuideModalProps {
  visible: boolean;
  initialMode?: BreathingModeId;
  initialDurationSec?: number;
  onClose: () => void;
}

const DURATION_OPTIONS = [
  { label: '1 min', seconds: 60 },
  { label: '2 min', seconds: 120 },
  { label: '3 min', seconds: 180 },
  { label: '5 min', seconds: 300 },
  { label: '10 min', seconds: 600 },
];

function formatMMSS(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

const STRESS_LEVELS: (1 | 2 | 3 | 4 | 5)[] = [1, 2, 3, 4, 5];

export const BreathingGuideModal: React.FC<BreathingGuideModalProps> = ({
  visible,
  initialMode = 'recovery',
  initialDurationSec,
  onClose,
}) => {
  const {
    mindfulnessSettings,
    liveBleBpm,
    bleConnectedDeviceName,
    updateMindfulnessSettings,
    addMindfulnessSession,
    updateMindfulnessSession,
  } = useFitness();

  const [selectedMode, setSelectedMode] = useState<BreathingModeId>(initialMode);
  const [targetDurationSec, setTargetDurationSec] = useState<number>(
    BREATHING_PROTOCOLS[initialMode].defaultDurationSec
  );
  const [isRunning, setIsRunning] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [phaseLeftSec, setPhaseLeftSec] = useState(
    BREATHING_PROTOCOLS[initialMode].phases[0].seconds
  );
  const [cyclesCompleted, setCyclesCompleted] = useState(0);
  const [sessionCompleted, setSessionCompleted] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  const [startBpm, setStartBpm] = useState<number | null>(null);
  const [endBpm, setEndBpm] = useState<number | undefined>(undefined);
  const [stressBefore, setStressBefore] = useState<1 | 2 | 3 | 4 | 5 | undefined>(
    undefined
  );
  const [stressAfter, setStressAfter] = useState<1 | 2 | 3 | 4 | 5 | undefined>(
    undefined
  );
  const [moodTag, setMoodTag] = useState<MindfulnessMoodTag | undefined>(undefined);

  const scaleAnim = useRef(new Animated.Value(0.64)).current;
  const activeAnimRef = useRef<Animated.CompositeAnimation | null>(null);
  const startBpmRef = useRef<number | null>(null);
  const latestBpmRef = useRef<number | null>(null);
  const savedSessionIdRef = useRef<string | null>(null);
  const stressBeforeRef = useRef<1 | 2 | 3 | 4 | 5 | undefined>(undefined);
  const stressAfterRef = useRef<1 | 2 | 3 | 4 | 5 | undefined>(undefined);
  const moodTagRef = useRef<MindfulnessMoodTag | undefined>(undefined);

  useEffect(() => {
    stressBeforeRef.current = stressBefore;
  }, [stressBefore]);

  useEffect(() => {
    stressAfterRef.current = stressAfter;
  }, [stressAfter]);

  useEffect(() => {
    moodTagRef.current = moodTag;
  }, [moodTag]);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((val) => {
        if (mounted) setReduceMotion(Boolean(val));
      })
      .catch(() => {});

    const sub = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (val) => setReduceMotion(Boolean(val))
    );
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);

  useEffect(() => {
    if (!visible) {
      setIsRunning(false);
      activeAnimRef.current?.stop();
      savedSessionIdRef.current = null;
      startBpmRef.current = null;
      latestBpmRef.current = null;
      return;
    }
    const proto = BREATHING_PROTOCOLS[initialMode];
    setSelectedMode(initialMode);
    setTargetDurationSec(initialDurationSec ?? proto.defaultDurationSec);
    setIsRunning(false);
    setElapsedSec(0);
    setPhaseIdx(0);
    setPhaseLeftSec(proto.phases[0].seconds);
    setCyclesCompleted(0);
    setSessionCompleted(false);
    setStartBpm(null);
    setEndBpm(undefined);
    setStressBefore(undefined);
    setStressAfter(undefined);
    setMoodTag(undefined);
    startBpmRef.current = null;
    latestBpmRef.current = liveBleBpm ?? null;
    savedSessionIdRef.current = null;
    scaleAnim.setValue(0.64);
  }, [visible, initialMode, initialDurationSec, scaleAnim]);

  useEffect(() => {
    if (liveBleBpm !== null) {
      latestBpmRef.current = liveBleBpm;
      if (visible && isRunning && !sessionCompleted && startBpmRef.current === null) {
        startBpmRef.current = liveBleBpm;
        setStartBpm(liveBleBpm);
      }
    }
  }, [visible, isRunning, sessionCompleted, liveBleBpm]);

  const protocol = BREATHING_PROTOCOLS[selectedMode];

  const handleSelectMode = (nextMode: BreathingModeId) => {
    const proto = BREATHING_PROTOCOLS[nextMode];
    setSelectedMode(nextMode);
    setTargetDurationSec(proto.defaultDurationSec);
    setIsRunning(false);
    setElapsedSec(0);
    setPhaseIdx(0);
    setPhaseLeftSec(proto.phases[0].seconds);
    setCyclesCompleted(0);
    setSessionCompleted(false);
    setStartBpm(null);
    setEndBpm(undefined);
    startBpmRef.current = null;
    savedSessionIdRef.current = null;
    scaleAnim.setValue(0.64);
  };

  useEffect(() => {
    if (!visible || !isRunning || sessionCompleted) {
      activeAnimRef.current?.stop();
      return;
    }

    const phase = protocol.phases[phaseIdx];
    triggerBreathingHaptic(phase.kind, mindfulnessSettings.hapticsEnabled);

    const targetScale =
      phase.kind === 'inhale' || phase.kind === 'hold' ? 1.0 : 0.64;

    if (reduceMotion) {
      scaleAnim.setValue(targetScale);
    } else if (phase.kind === 'inhale' || phase.kind === 'exhale') {
      activeAnimRef.current?.stop();
      const anim = Animated.timing(scaleAnim, {
        toValue: targetScale,
        duration: phase.seconds * 1000,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      });
      activeAnimRef.current = anim;
      anim.start();
    } else {
      scaleAnim.setValue(targetScale);
    }
  }, [
    visible,
    isRunning,
    sessionCompleted,
    phaseIdx,
    protocol,
    mindfulnessSettings.hapticsEnabled,
    reduceMotion,
    scaleAnim,
  ]);

  useEffect(() => {
    if (!visible || !isRunning || sessionCompleted) return;

    const id = setInterval(() => {
      setElapsedSec((prevElapsed) => {
        const nextElapsed = prevElapsed + 1;
        if (nextElapsed >= targetDurationSec) {
          setIsRunning(false);
          setSessionCompleted(true);
          triggerBreathingHaptic('complete', mindfulnessSettings.hapticsEnabled);
          return targetDurationSec;
        }
        return nextElapsed;
      });

      setPhaseLeftSec((prevLeft) => {
        if (prevLeft <= 1) {
          setPhaseIdx((curIdx) => {
            const nextIdx = (curIdx + 1) % protocol.phases.length;
            if (nextIdx === 0) {
              setCyclesCompleted((c) => c + 1);
            }
            setPhaseLeftSec(protocol.phases[nextIdx].seconds);
            return nextIdx;
          });
          return 0;
        }
        return prevLeft - 1;
      });
    }, 1000);

    return () => clearInterval(id);
  }, [
    visible,
    isRunning,
    sessionCompleted,
    targetDurationSec,
    protocol,
    mindfulnessSettings.hapticsEnabled,
  ]);

  useEffect(() => {
    if (!visible) {
      savedSessionIdRef.current = null;
      return;
    }
    if (sessionCompleted && !savedSessionIdRef.current) {
      const capturedStart = startBpmRef.current;
      const capturedEnd = latestBpmRef.current ?? liveBleBpm ?? undefined;
      const computedDelta =
        capturedStart !== null && capturedEnd !== undefined
          ? capturedEnd - capturedStart
          : undefined;
      if (capturedEnd !== undefined) {
        setEndBpm(capturedEnd);
      }

      const createdId = addMindfulnessSession({
        mode: selectedMode,
        modeLabel: protocol.title,
        durationSeconds: elapsedSec || targetDurationSec,
        cyclesCompleted: Math.max(1, cyclesCompleted),
        startBpm: capturedStart ?? undefined,
        endBpm: capturedEnd,
        bpmDelta: computedDelta,
        stressBefore: stressBeforeRef.current,
        stressAfter: stressAfterRef.current,
        moodTag: moodTagRef.current,
      });
      savedSessionIdRef.current = createdId;
    }
  }, [
    visible,
    sessionCompleted,
    selectedMode,
    protocol.title,
    elapsedSec,
    targetDurationSec,
    cyclesCompleted,
    liveBleBpm,
    addMindfulnessSession,
  ]);

  const handleSaveEarlyAndClose = () => {
    if (!sessionCompleted && elapsedSec >= 20 && !savedSessionIdRef.current) {
      const capturedStart = startBpmRef.current;
      const capturedEnd = latestBpmRef.current ?? liveBleBpm ?? undefined;
      const computedDelta =
        capturedStart !== null && capturedEnd !== undefined
          ? capturedEnd - capturedStart
          : undefined;

      savedSessionIdRef.current = addMindfulnessSession({
        mode: selectedMode,
        modeLabel: protocol.title,
        durationSeconds: elapsedSec,
        cyclesCompleted: Math.max(1, cyclesCompleted),
        startBpm: capturedStart ?? undefined,
        endBpm: capturedEnd,
        bpmDelta: computedDelta,
        stressBefore: stressBeforeRef.current,
        stressAfter: stressAfterRef.current,
        moodTag: moodTagRef.current,
      });
    }
    onClose();
  };

  const handleReset = () => {
    savedSessionIdRef.current = null;
    startBpmRef.current = null;
    setStartBpm(null);
    setEndBpm(undefined);
    setStressAfter(undefined);
    setMoodTag(undefined);
    setIsRunning(false);
    setElapsedSec(0);
    setPhaseIdx(0);
    setPhaseLeftSec(protocol.phases[0].seconds);
    setCyclesCompleted(0);
    setSessionCompleted(false);
    scaleAnim.setValue(0.64);
  };

  const handleToggleStressBefore = (level: 1 | 2 | 3 | 4 | 5) => {
    const next = stressBefore === level ? undefined : level;
    setStressBefore(next);
  };

  const handleSelectStressAfter = (level: 1 | 2 | 3 | 4 | 5) => {
    const next = stressAfter === level ? undefined : level;
    setStressAfter(next);
    if (savedSessionIdRef.current) {
      updateMindfulnessSession(savedSessionIdRef.current, { stressAfter: next });
    }
  };

  const handleSelectMoodTag = (tag: MindfulnessMoodTag) => {
    const next = moodTag === tag ? undefined : tag;
    setMoodTag(next);
    if (savedSessionIdRef.current) {
      updateMindfulnessSession(savedSessionIdRef.current, { moodTag: next });
    }
  };

  const currentPhase = protocol.phases[phaseIdx];
  const remainingSec = Math.max(0, targetDurationSec - elapsedSec);
  const liveDelta =
    startBpm !== null && liveBleBpm !== null ? liveBleBpm - startBpm : null;
  const finalDelta =
    startBpm !== null && endBpm !== undefined ? endBpm - startBpm : null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={handleSaveEarlyAndClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modalCard}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.modalScrollContent}
          >
          <View style={styles.topRow}>
            <View style={styles.badgePill}>
              <Ionicons name={protocol.icon} size={15} color={protocol.color} />
              <Text style={[styles.badgeText, { color: protocol.color }]}>
                GUÍA VISUAL & HÁPTICA
              </Text>
            </View>

            <View style={styles.topActions}>
              <TouchableOpacity
                style={[
                  styles.hapticBtn,
                  mindfulnessSettings.hapticsEnabled && {
                    borderColor: `${protocol.color}66`,
                    backgroundColor: `${protocol.color}18`,
                  },
                ]}
                onPress={() =>
                  void updateMindfulnessSettings({
                    hapticsEnabled: !mindfulnessSettings.hapticsEnabled,
                  })
                }
                hitSlop={HIT_SLOP}
                accessibilityRole="button"
                accessibilityLabel="Alternar vibración háptica"
              >
                <Ionicons
                  name={
                    mindfulnessSettings.hapticsEnabled
                      ? 'radio-outline'
                      : 'volume-mute-outline'
                  }
                  size={15}
                  color={
                    mindfulnessSettings.hapticsEnabled
                      ? protocol.color
                      : COLORS.textMuted
                  }
                />
                <Text
                  style={[
                    styles.hapticBtnText,
                    {
                      color: mindfulnessSettings.hapticsEnabled
                        ? protocol.color
                        : COLORS.textMuted,
                    },
                  ]}
                >
                  Háptico
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.closeBtn}
                onPress={handleSaveEarlyAndClose}
                hitSlop={HIT_SLOP}
                accessibilityRole="button"
                accessibilityLabel="Cerrar guía de respiración"
              >
                <Ionicons name="close" size={20} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Selector de Modos */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.modeRow}
          >
            {BREATHING_MODE_ORDER.map((mId) => {
              const p = BREATHING_PROTOCOLS[mId];
              const active = selectedMode === mId;
              return (
                <TouchableOpacity
                  key={mId}
                  style={[
                    styles.modeChip,
                    active && {
                      backgroundColor: p.color,
                      borderColor: p.color,
                    },
                  ]}
                  onPress={() => handleSelectMode(mId)}
                  accessibilityRole="button"
                >
                  <Text
                    style={[
                      styles.modeChipText,
                      active && { color: COLORS.textOnAccent },
                    ]}
                  >
                    {p.shortLabel} ({p.cadenceLabel})
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <Text style={styles.modeTitle}>{protocol.title}</Text>
          <Text style={styles.modeDesc}>{protocol.description}</Text>

          {/* Biofeedback Cardíaco en Vivo (BLE 0x180D) */}
          {liveBleBpm !== null && (
            <View style={styles.bleLivePill}>
              <Ionicons name="heart" size={14} color={COLORS.danger} />
              <Text style={styles.bleLiveText}>
                {liveBleBpm} bpm
                {bleConnectedDeviceName ? ` • ${bleConnectedDeviceName}` : ''}
              </Text>
              {liveDelta !== null && (
                <Text
                  style={[
                    styles.bleDeltaText,
                    { color: liveDelta <= 0 ? COLORS.primary : COLORS.warning },
                  ]}
                >
                  ({liveDelta > 0 ? `+${liveDelta}` : liveDelta} bpm)
                </Text>
              )}
            </View>
          )}

          {/* Check-in Rápido Pre-Sesión (Opcional) */}
          {!isRunning && elapsedSec === 0 && !sessionCompleted && (
            <View style={styles.checkInBox}>
              <Text style={styles.checkInLabel}>Estrés ahora (opcional, 1–5)</Text>
              <View style={styles.stressRow}>
                {STRESS_LEVELS.map((lvl) => {
                  const active = stressBefore === lvl;
                  return (
                    <TouchableOpacity
                      key={lvl}
                      style={[
                        styles.stressChip,
                        active && {
                          backgroundColor: `${protocol.color}26`,
                          borderColor: protocol.color,
                        },
                      ]}
                      onPress={() => handleToggleStressBefore(lvl)}
                      hitSlop={HIT_SLOP}
                      accessibilityRole="button"
                      accessibilityLabel={`Nivel de estrés inicial ${lvl}`}
                    >
                      <Text
                        style={[
                          styles.stressChipText,
                          active && { color: protocol.color },
                        ]}
                      >
                        {lvl}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          {/* Orbe Visual Animado */}
          <View style={styles.orbArena}>
            <View
              style={[
                styles.orbRingGuide,
                { borderColor: `${protocol.color}33` },
              ]}
            />
            <Animated.View
              style={[
                styles.orbAnimated,
                {
                  backgroundColor: `${protocol.color}28`,
                  borderColor: protocol.color,
                  transform: [{ scale: scaleAnim }],
                },
              ]}
            >
              <Text style={[styles.phaseCount, { color: protocol.color }]}>
                {sessionCompleted ? 'OK' : `${phaseLeftSec}s`}
              </Text>
              <Text style={styles.phaseLabel}>
                {sessionCompleted
                  ? 'Completado'
                  : isRunning
                  ? currentPhase.label
                  : 'Listo'}
              </Text>
            </Animated.View>
          </View>

          {/* Métricas de Sesión */}
          <View style={styles.statsStrip}>
            <View style={styles.statCol}>
              <Text style={styles.statLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.74}>Restante</Text>
              <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.74}>{formatMMSS(remainingSec)}</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCol}>
              <Text style={styles.statLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.74}>Ciclos</Text>
              <Text style={[styles.statValue, { color: protocol.color }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.74}>
                {cyclesCompleted}
              </Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCol}>
              <Text style={styles.statLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.74}>Ritmo</Text>
              <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.74}>{protocol.cadenceLabel}</Text>
            </View>
          </View>

          {/* Duración */}
          <View style={styles.durationRow}>
            {DURATION_OPTIONS.map((opt) => {
              const active = targetDurationSec === opt.seconds;
              return (
                <TouchableOpacity
                  key={opt.seconds}
                  style={[
                    styles.durChip,
                    active && {
                      borderColor: protocol.color,
                      backgroundColor: `${protocol.color}1C`,
                    },
                  ]}
                  onPress={() => {
                    setTargetDurationSec(opt.seconds);
                    setIsRunning(false);
                    setElapsedSec(0);
                    setPhaseIdx(0);
                    setPhaseLeftSec(protocol.phases[0].seconds);
                    setCyclesCompleted(0);
                    setSessionCompleted(false);
                  }}
                >
                  <Text
                    style={[
                      styles.durChipText,
                      active && { color: protocol.color },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {sessionCompleted && (
            <View style={styles.completedCard}>
              <View style={styles.completedHeaderRow}>
                <Ionicons name="checkmark-circle" size={18} color={COLORS.primary} />
                <Text style={styles.completedText}>
                  Sesión registrada ({Math.round(targetDurationSec / 60)} min •{' '}
                  {Math.max(1, cyclesCompleted)} ciclos)
                </Text>
              </View>

              {startBpm !== null && endBpm !== undefined && finalDelta !== null && (
                <View style={styles.bpmResultPill}>
                  <Ionicons name="heart" size={14} color={COLORS.danger} />
                  <Text style={styles.bpmResultText}>
                    Pulso BLE: {startBpm} → {endBpm} bpm ({finalDelta > 0 ? `+${finalDelta}` : finalDelta} bpm)
                  </Text>
                </View>
              )}

              <View style={styles.postCheckInSection}>
                <Text style={styles.checkInLabel}>¿Cómo quedó tu estrés? (opcional)</Text>
                <View style={styles.stressRow}>
                  {STRESS_LEVELS.map((lvl) => {
                    const active = stressAfter === lvl;
                    return (
                      <TouchableOpacity
                        key={lvl}
                        style={[
                          styles.stressChip,
                          active && {
                            backgroundColor: COLORS.primarySoft,
                            borderColor: COLORS.primary,
                          },
                        ]}
                        onPress={() => handleSelectStressAfter(lvl)}
                        hitSlop={HIT_SLOP}
                      >
                        <Text
                          style={[
                            styles.stressChipText,
                            active && { color: COLORS.primary },
                          ]}
                        >
                          {lvl}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <View style={styles.moodRow}>
                  {MINDFULNESS_MOOD_ORDER.map((tag) => {
                    const meta = MINDFULNESS_MOOD_META[tag];
                    const active = moodTag === tag;
                    return (
                      <TouchableOpacity
                        key={tag}
                        style={[
                          styles.moodChip,
                          active && {
                            backgroundColor: `${meta.color}24`,
                            borderColor: meta.color,
                          },
                        ]}
                        onPress={() => handleSelectMoodTag(tag)}
                      >
                        <Ionicons
                          name={meta.icon}
                          size={12}
                          color={active ? meta.color : COLORS.textMuted}
                        />
                        <Text
                          style={[
                            styles.moodChipText,
                            active && { color: meta.color },
                          ]}
                        >
                          {meta.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </View>
          )}

          {/* Controles Principales */}
          <View style={styles.controlsRow}>
            <TouchableOpacity
              style={styles.resetBtn}
              onPress={handleReset}
              accessibilityRole="button"
              accessibilityLabel="Reiniciar sesión"
            >
              <Ionicons name="refresh" size={18} color={COLORS.textSecondary} />
              <Text style={styles.resetText}>Reiniciar</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.mainActionBtn, { backgroundColor: protocol.color }]}
              onPress={() => {
                if (sessionCompleted) {
                  handleSaveEarlyAndClose();
                } else {
                  setIsRunning((r) => !r);
                }
              }}
              accessibilityRole="button"
            >
              <Ionicons
                name={
                  sessionCompleted
                    ? 'checkmark'
                    : isRunning
                    ? 'pause'
                    : 'play'
                }
                size={18}
                color={COLORS.textOnAccent}
              />
              <Text style={styles.mainActionText}>
                {sessionCompleted
                  ? 'Cerrar'
                  : isRunning
                  ? 'Pausar'
                  : elapsedSec > 0
                  ? 'Continuar'
                  : 'Iniciar'}
              </Text>
            </TouchableOpacity>
          </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  inlineCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bgPrimary,
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    marginTop: 10,
    gap: 10,
  },
  inlineOrbWrap: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineOrbOuter: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineOrbCore: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  inlineTextCol: {
    flex: 1,
  },
  inlineModeLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  inlinePhaseText: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 2,
  },
  inlineHapticBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.bgSurface,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  inlineHapticText: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: '700',
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.94)',
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  modalCard: {
    backgroundColor: COLORS.bgSurface,
    borderRadius: 24,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    maxHeight: '92%',
  },
  modalScrollContent: {
    paddingBottom: 2,
  },
  bleLivePill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    maxWidth: '100%',
    gap: 6,
    alignSelf: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.38)',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginTop: 8,
  },
  bleLiveText: {
    color: COLORS.textPrimary,
    fontSize: 11.5,
    fontWeight: '700',
  },
  bleDeltaText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  checkInBox: {
    marginTop: 10,
    backgroundColor: COLORS.bgPrimary,
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  checkInLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 6,
    textAlign: 'center',
  },
  stressRow: {
    flexDirection: 'row',
    gap: 6,
  },
  stressChip: {
    flex: 1,
    minHeight: 34,
    borderRadius: 9,
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stressChipText: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    fontWeight: '800',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  badgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.bgPrimary,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  hapticBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 9,
    minHeight: 36,
    borderRadius: 10,
  },
  hapticBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.bgElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeRow: {
    gap: 8,
    paddingBottom: 8,
  },
  modeChip: {
    backgroundColor: COLORS.bgPrimary,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
  },
  modeChipText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '800',
  },
  modeTitle: {
    color: COLORS.textPrimary,
    fontSize: 17,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 6,
  },
  modeDesc: {
    color: COLORS.textMuted,
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 17,
    marginTop: 4,
  },
  orbArena: {
    width: 190,
    height: 190,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 14,
  },
  orbRingGuide: {
    position: 'absolute',
    width: 184,
    height: 184,
    borderRadius: 92,
    borderWidth: 1.5,
    borderStyle: 'dashed',
  },
  orbAnimated: {
    width: 176,
    height: 176,
    borderRadius: 88,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  phaseCount: {
    fontSize: 34,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  phaseLabel: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '700',
    marginTop: 2,
    textAlign: 'center',
  },
  statsStrip: {
    flexDirection: 'row',
    backgroundColor: COLORS.bgPrimary,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  statCol: {
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
    paddingHorizontal: 4,
    alignItems: 'center',
  },
  statDivider: {
    width: 1,
    height: 24,
    backgroundColor: COLORS.border,
  },
  statLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '600',
  },
  statValue: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '800',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  durationRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  durChip: {
    flex: 1,
    backgroundColor: COLORS.bgPrimary,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
  },
  durChipText: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  completedCard: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primary,
    borderWidth: 1,
    padding: 12,
    borderRadius: 14,
    marginTop: 12,
    gap: 8,
  },
  completedHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bpmResultPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.bgPrimary,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  bpmResultText: {
    color: COLORS.textPrimary,
    fontSize: 12,
    fontWeight: '700',
  },
  postCheckInSection: {
    marginTop: 2,
    gap: 8,
  },
  moodRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    justifyContent: 'center',
  },
  moodChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: COLORS.bgPrimary,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  moodChipText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '700',
  },
  completedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primary,
    borderWidth: 1,
    padding: 10,
    borderRadius: 12,
    marginTop: 12,
  },
  completedText: {
    color: COLORS.textPrimary,
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  controlsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  resetBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.bgElevated,
    minHeight: 46,
    borderRadius: 12,
    gap: 6,
  },
  resetText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  mainActionBtn: {
    flex: 1.6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
    borderRadius: 12,
    gap: 8,
  },
  mainActionText: {
    color: COLORS.textOnAccent,
    fontSize: 14,
    fontWeight: '800',
  },
});
