import React, { useState } from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { NativeAdCard } from './NativeAdCard';
import { BreathingPacerInline } from './BreathingGuideModal';
import { useFitness } from '../context/FitnessContext';
import { COLORS, HIT_SLOP } from '../theme/tokens';

interface RestTimerModalProps {
  visible: boolean;
  remainingSec: number;
  totalSec: number;
  exerciseName: string;
  lastSetSummary: string;
  onAdjustSeconds: (delta: number) => void;
  onSelectPreset: (seconds: number) => void;
  onMinimize: () => void;
  onSkipOrFinish: () => void;
}

function formatMMSS(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const RestTimerModal: React.FC<RestTimerModalProps> = ({
  visible,
  remainingSec,
  totalSec,
  exerciseName,
  lastSetSummary,
  onAdjustSeconds,
  onSelectPreset,
  onMinimize,
  onSkipOrFinish,
}) => {
  const { mindfulnessSettings } = useFitness();
  const [breathingActive, setBreathingActive] = useState(true);

  const isFinished = remainingSec === 0;
  const size = 200;
  const strokeWidth = 12;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const safeTotal = Math.max(1, totalSec);
  const progress = isFinished ? 1 : Math.min(1, Math.max(0, remainingSec / safeTotal));
  const strokeDashoffset = circumference * (1 - progress);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onMinimize}
    >
      <View style={styles.overlay}>
        <View style={styles.modalCard}>
          {/* Top Bar */}
          <View style={styles.topRow}>
            <View style={styles.liveTag}>
              <Ionicons
                name={isFinished ? 'checkmark-circle' : 'timer-outline'}
                size={15}
                color={isFinished ? '#10B981' : '#38BDF8'}
              />
              <Text style={styles.liveTagText}>
                {isFinished ? 'DESCANSO COMPLETADO' : 'REST TIMER PRO'}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.minimizeBtn}
              onPress={onMinimize}
              hitSlop={HIT_SLOP}
              accessibilityRole="button"
              accessibilityLabel="Minimizar reloj de descanso"
            >
              <Ionicons name="chevron-down" size={16} color={COLORS.textSecondary} />
              <Text style={styles.minimizeText}>Minimizar</Text>
            </TouchableOpacity>
          </View>

          {/* Exercise Info */}
          <Text style={styles.exerciseTitle} numberOfLines={2}>
            {exerciseName}
          </Text>
          {lastSetSummary ? (
            <View style={styles.summaryPill}>
              <Text style={styles.summaryPillText}>{lastSetSummary}</Text>
            </View>
          ) : null}

          {/* Circular Progress Ring */}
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
                stroke={isFinished ? '#10B981' : '#38BDF8'}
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
              <Text
                style={[
                  styles.timeText,
                  isFinished && { color: '#10B981' },
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
              >
                {formatMMSS(remainingSec)}
              </Text>
              <Text
                style={styles.timeSubText}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
              >
                {isFinished
                  ? '¡Listo para la siguiente!'
                  : `de ${formatMMSS(safeTotal)}`}
              </Text>
            </View>
          </View>

          {isFinished && (
            <View style={styles.finishedAlertRow}>
              <Ionicons name="fitness-outline" size={16} color="#34D399" />
              <Text style={styles.finishedAlert}>
                ¡Descanso completado! A darle a la siguiente serie
              </Text>
            </View>
          )}

          {/* Breathing Recovery Toggle & Inline Guide (4-6) */}
          {!isFinished && (
            <View style={styles.breathingBlock}>
              <TouchableOpacity
                style={[
                  styles.breathingToggleChip,
                  breathingActive && styles.breathingToggleChipActive,
                ]}
                onPress={() => setBreathingActive((b) => !b)}
                hitSlop={HIT_SLOP}
                accessibilityRole="button"
                accessibilityLabel="Activar o desactivar respiración de recuperación 4-6"
              >
                <Ionicons
                  name="leaf-outline"
                  size={14}
                  color={breathingActive ? COLORS.info : COLORS.textMuted}
                />
                <Text
                  style={[
                    styles.breathingToggleText,
                    breathingActive && { color: COLORS.info },
                  ]}
                >
                  {breathingActive
                    ? 'Respiración 4-6 activa (Bajar pulsaciones)'
                    : 'Activar respiración guiada 4-6'}
                </Text>
              </TouchableOpacity>

              {breathingActive && (
                <BreathingPacerInline
                  active={visible && breathingActive && !isFinished}
                  mode="recovery"
                  hapticsEnabled={mindfulnessSettings.hapticsEnabled}
                />
              )}
            </View>
          )}

          {/* Quick Adjustments */}
          <View style={styles.adjustRow}>
            <TouchableOpacity
              style={styles.adjustBtn}
              onPress={() => onAdjustSeconds(-15)}
            >
              <Text style={styles.adjustBtnText}>-15s</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.adjustBtn}
              onPress={() => onAdjustSeconds(15)}
            >
              <Text style={styles.adjustBtnText}>+15s</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.adjustBtn}
              onPress={() => onAdjustSeconds(30)}
            >
              <Text style={styles.adjustBtnText}>+30s</Text>
            </TouchableOpacity>
          </View>

          {/* Presets */}
          <View style={styles.presetRow}>
            {[45, 60, 90, 120].map((sec) => {
              const active = totalSec === sec && !isFinished;
              return (
                <TouchableOpacity
                  key={sec}
                  style={[styles.presetChip, active && styles.presetChipActive]}
                  onPress={() => onSelectPreset(sec)}
                >
                  <Text
                    style={[
                      styles.presetChipText,
                      active && styles.presetChipTextActive,
                    ]}
                  >
                    {sec}s
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Anuncio Nativo Discreto durante la pausa */}
          <NativeAdCard placement="rest_timer" compact />

          {/* Primary CTA */}
          <TouchableOpacity
            style={[
              styles.primaryBtn,
              isFinished ? styles.primaryBtnGreen : styles.primaryBtnSkip,
            ]}
            onPress={onSkipOrFinish}
          >
            <Ionicons
              name={isFinished ? 'play' : 'play-skip-forward'}
              size={18}
              color={isFinished ? '#020617' : '#F8FAFC'}
            />
            <Text
              style={[
                styles.primaryBtnText,
                isFinished ? { color: '#020617' } : { color: '#F8FAFC' },
              ]}
            >
              {isFinished ? '¡Iniciar Siguiente Serie!' : 'Saltar Descanso'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.92)',
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: {
    backgroundColor: '#0F172A',
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  liveTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#020617',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  liveTagText: {
    color: '#CBD5E1',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  minimizeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#1E293B',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  minimizeText: {
    color: '#CBD5E1',
    fontSize: 11,
    fontWeight: '700',
  },
  exerciseTitle: {
    color: '#F8FAFC',
    fontSize: 17,
    fontWeight: '800',
    textAlign: 'center',
  },
  summaryPill: {
    alignSelf: 'center',
    marginTop: 6,
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    borderWidth: 1,
    borderColor: '#10B98155',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  summaryPillText: {
    color: '#34D399',
    fontSize: 12,
    fontWeight: '700',
  },
  ringWrap: {
    alignSelf: 'center',
    width: 200,
    height: 200,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
  },
  ringCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeText: {
    color: '#F8FAFC',
    fontSize: 40,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  timeSubText: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 2,
  },
  finishedAlertRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
  },
  finishedAlert: {
    color: '#34D399',
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  breathingBlock: {
    marginTop: 10,
  },
  breathingToggleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    alignSelf: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: '#020617',
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  breathingToggleChipActive: {
    borderColor: '#38BDF866',
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
  },
  breathingToggleText: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '700',
  },
  adjustRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  adjustBtn: {
    flex: 1,
    backgroundColor: '#1E293B',
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
  },
  adjustBtnText: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '800',
  },
  presetRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  presetChip: {
    flex: 1,
    backgroundColor: '#020617',
    borderWidth: 1,
    borderColor: '#1E293B',
    paddingVertical: 7,
    borderRadius: 10,
    alignItems: 'center',
  },
  presetChipActive: {
    borderColor: '#38BDF8',
    backgroundColor: 'rgba(56, 189, 248, 0.14)',
  },
  presetChipText: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '700',
  },
  presetChipTextActive: {
    color: '#38BDF8',
  },
  primaryBtn: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    borderRadius: 14,
    gap: 8,
  },
  primaryBtnGreen: {
    backgroundColor: '#10B981',
  },
  primaryBtnSkip: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
});
