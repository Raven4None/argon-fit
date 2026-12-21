import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFitness } from '../context/FitnessContext';
import {
  connectAndSubscribeHeartRate,
  disconnectHeartRateWatch,
  DiscoveredBleWatch,
  scanForHeartRateWatches,
  stopWatchScan,
} from '../services/bleHeartRateService';
import { openHealthConnectAppSettings } from '../services/healthConnectService';
import { COLORS, HIT_SLOP, SPACING } from '../theme/tokens';

interface HeartRateMonitorModalProps {
  visible: boolean;
  onClose: () => void;
}

function getHeartZoneInfo(bpm: number, maxHr: number): {
  zone: string;
  label: string;
  color: string;
} {
  const pct = (bpm / Math.max(120, maxHr)) * 100;
  if (pct >= 90) return { zone: 'Z5', label: 'Esfuerzo Máximo', color: COLORS.danger };
  if (pct >= 80) return { zone: 'Z4', label: 'Umbral Anaeróbico', color: COLORS.energy };
  if (pct >= 70) return { zone: 'Z3', label: 'Aeróbico Intenso', color: COLORS.warning };
  if (pct >= 60) return { zone: 'Z2', label: 'Quema de Grasa / Base', color: COLORS.primary };
  return { zone: 'Z1', label: 'Recuperación Suave', color: COLORS.info };
}

export const HeartRateMonitorModal: React.FC<HeartRateMonitorModalProps> = ({
  visible,
  onClose,
}) => {
  const {
    profile,
    todayMetrics,
    liveBleBpm,
    bleConnectedDeviceName,
    setLiveBleState,
    triggerAmazfitSync,
  } = useFitness();

  const [scanning, setScanning] = useState(false);
  const [connectingId, setConnectingId] = useState<string | null>(null);
  const [watches, setWatches] = useState<DiscoveredBleWatch[]>([]);
  const [bleStatus, setBleStatus] = useState<string | null>(null);
  const [hcSyncing, setHcSyncing] = useState(false);
  const [hcMessage, setHcMessage] = useState<string | null>(null);
  const [sessionReadings, setSessionReadings] = useState<number[]>([]);
  const [reduceMotion, setReduceMotion] = useState(false);

  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((val) => mounted && setReduceMotion(Boolean(val)))
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (val) =>
      setReduceMotion(Boolean(val))
    );
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);

  useEffect(() => {
    if (!visible) {
      void stopWatchScan();
      setScanning(false);
    }
  }, [visible]);

  useEffect(() => {
    if (!liveBleBpm) return;
    setSessionReadings((prev) => [...prev.slice(-59), liveBleBpm]);
    if (reduceMotion) {
      pulseAnim.setValue(1);
      return;
    }
    Animated.sequence([
      Animated.timing(pulseAnim, {
        toValue: 1.15,
        duration: 140,
        useNativeDriver: true,
      }),
      Animated.timing(pulseAnim, {
        toValue: 1.0,
        duration: 240,
        useNativeDriver: true,
      }),
    ]).start();
  }, [liveBleBpm, reduceMotion, pulseAnim]);

  const maxHrEstimated = Math.round(208 - 0.7 * (profile.age || 30));
  const displayBpm = liveBleBpm ?? todayMetrics.latestHeartRate ?? null;
  const activeZone = displayBpm ? getHeartZoneInfo(displayBpm, maxHrEstimated) : null;

  const sessionAvg =
    sessionReadings.length > 0
      ? Math.round(sessionReadings.reduce((a, b) => a + b, 0) / sessionReadings.length)
      : null;
  const sessionMax = sessionReadings.length > 0 ? Math.max(...sessionReadings) : null;

  const handleStartScan = async () => {
    setWatches([]);
    setBleStatus('Buscando reloj Amazfit con difusión cardíaca activa...');
    setScanning(true);
    const started = await scanForHeartRateWatches(
      (device) => {
        setWatches((prev) => {
          if (prev.some((w) => w.id === device.id)) return prev;
          return [...prev, device].sort(
            (a, b) =>
              Number(b.advertisesHeartRateService) - Number(a.advertisesHeartRateService)
          );
        });
      },
      (errMsg) => {
        setBleStatus(errMsg);
        setScanning(false);
      }
    );

    if (started) {
      setTimeout(() => {
        void stopWatchScan();
        setScanning(false);
      }, 12000);
    }
  };

  const handleConnectWatch = async (watch: DiscoveredBleWatch) => {
    setConnectingId(watch.id);
    setBleStatus(`Conectando con ${watch.name}...`);
    const ok = await connectAndSubscribeHeartRate(
      watch.id,
      (bpm) => {
        setLiveBleState(bpm, watch.name);
      },
      (errMsg) => {
        setBleStatus(errMsg);
        setLiveBleState(null, null);
      }
    );
    setConnectingId(null);
    if (ok) {
      setSessionReadings([]);
      setBleStatus(`Recibiendo pulsaciones en vivo desde ${watch.name}.`);
    }
  };

  const handleDisconnectBle = async () => {
    await disconnectHeartRateWatch();
    setLiveBleState(null, null);
    setBleStatus('Monitor Bluetooth en vivo desconectado.');
  };

  const handleSyncHealthConnect = async () => {
    setHcSyncing(true);
    setHcMessage(null);
    const res = await triggerAmazfitSync();
    setHcMessage(res.message);
    setHcSyncing(false);
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.headerRow}>
            <View style={styles.headerTitleWrap}>
              <Ionicons name="heart" size={20} color={COLORS.danger} />
              <Text style={styles.title}>Monitor de Pulsaciones (BPM)</Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              hitSlop={HIT_SLOP}
              accessibilityRole="button"
              accessibilityLabel="Cerrar monitor de pulsaciones"
            >
              <Ionicons name="close" size={24} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.scrollBody}>
            {/* Lectura Principal */}
            <View style={styles.heroCard}>
              <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
                <Ionicons
                  name={liveBleBpm ? 'heart' : 'heart-outline'}
                  size={36}
                  color={activeZone?.color || COLORS.textMuted}
                />
              </Animated.View>
              <Text
                style={styles.bpmBig}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
              >
                {displayBpm !== null ? `${displayBpm}` : '--'}
                <Text style={styles.bpmUnit}> BPM</Text>
              </Text>
              <Text style={styles.bpmSource}>
                {liveBleBpm
                  ? `En vivo por Bluetooth • ${bleConnectedDeviceName}`
                  : todayMetrics.latestHeartRate
                  ? `Último registro Health Connect (${todayMetrics.latestHeartRateAt || 'hoy'})`
                  : 'Sin lectura cardíaca registrada hoy'}
              </Text>

              {activeZone && (
                <View
                  style={[
                    styles.zonePill,
                    {
                      borderColor: activeZone.color,
                      backgroundColor: `${activeZone.color}22`,
                    },
                  ]}
                >
                  <Text style={[styles.zoneText, { color: activeZone.color }]}>
                    {activeZone.zone} • {activeZone.label}
                  </Text>
                </View>
              )}

              {sessionAvg !== null && (
                <Text style={styles.sessionStats}>
                  Sesión BLE: Promedio {sessionAvg} bpm • Máximo {sessionMax} bpm
                </Text>
              )}
            </View>

            {/* Sección 1: Bluetooth BLE en vivo desde Amazfit */}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>1. Pulso en Vivo (Bluetooth Amazfit)</Text>
              <Text style={styles.sectionHint}>
                En tu Amazfit: Ajustes → Frecuencia Cardíaca (o Entreno) → activa &quot;Difusión
                de frecuencia cardíaca&quot; y toca Buscar reloj.
              </Text>

              <View style={styles.actionRow}>
                {bleConnectedDeviceName ? (
                  <TouchableOpacity
                    style={[styles.btn, styles.btnDanger]}
                    onPress={handleDisconnectBle}
                  >
                    <Ionicons name="bluetooth-outline" size={16} color={COLORS.danger} />
                    <Text style={[styles.btnText, { color: COLORS.danger }]}>
                      Desconectar ({bleConnectedDeviceName})
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    style={[styles.btn, styles.btnPrimary]}
                    onPress={scanning ? () => { void stopWatchScan(); setScanning(false); } : handleStartScan}
                  >
                    {scanning ? (
                      <ActivityIndicator size="small" color={COLORS.textOnAccent} />
                    ) : (
                      <Ionicons name="bluetooth" size={16} color={COLORS.textOnAccent} />
                    )}
                    <Text style={styles.btnPrimaryText}>
                      {scanning ? 'Buscando reloj...' : 'Buscar Amazfit BLE'}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

              {bleStatus && <Text style={styles.statusText}>{bleStatus}</Text>}

              {watches.map((w) => (
                <TouchableOpacity
                  key={w.id}
                  style={styles.watchRow}
                  onPress={() => handleConnectWatch(w)}
                  disabled={connectingId === w.id}
                >
                  <View style={{ flex: 1, minWidth: 0, paddingRight: 8 }}>
                    <Text style={styles.watchName}>{w.name}</Text>
                    <Text style={styles.watchMeta}>
                      {w.advertisesHeartRateService
                        ? 'Servicio FC 0x180D detectado'
                        : 'Dispositivo Bluetooth cercano'}
                      {w.rssi !== null ? ` • Señal ${w.rssi} dBm` : ''}
                    </Text>
                  </View>
                  <View style={styles.connectTag}>
                    <Text style={styles.connectTagText}>
                      {connectingId === w.id ? 'Conectando...' : 'Conectar'}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>

            {/* Sección 2: Historial diario vía Zepp -> Health Connect */}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>2. Historial del Día (Zepp → Health Connect)</Text>
              <View style={styles.statsGrid}>
                <View style={styles.statBox}>
                  <Text style={styles.statLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>FC Reposo</Text>
                  <Text style={styles.statVal} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
                    {todayMetrics.restingHeartRate !== undefined
                      ? `${todayMetrics.restingHeartRate} bpm`
                      : '--'}
                  </Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={styles.statLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>Promedio</Text>
                  <Text style={styles.statVal} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
                    {todayMetrics.avgHeartRate !== undefined
                      ? `${todayMetrics.avgHeartRate} bpm`
                      : '--'}
                  </Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={styles.statLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>Máxima</Text>
                  <Text style={styles.statVal} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
                    {todayMetrics.maxHeartRate !== undefined
                      ? `${todayMetrics.maxHeartRate} bpm`
                      : '--'}
                  </Text>
                </View>
              </View>

              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={[styles.btn, styles.btnSecondary]}
                  onPress={handleSyncHealthConnect}
                  disabled={hcSyncing}
                >
                  {hcSyncing ? (
                    <ActivityIndicator size="small" color={COLORS.info} />
                  ) : (
                    <Ionicons name="sync-outline" size={16} color={COLORS.info} />
                  )}
                  <Text style={[styles.btnText, { color: COLORS.info }]}>
                    Sincronizar Health Connect
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.btn, styles.btnOutline]}
                  onPress={() => {
                    void openHealthConnectAppSettings();
                  }}
                >
                  <Ionicons name="settings-outline" size={16} color={COLORS.textSecondary} />
                  <Text style={[styles.btnText, { color: COLORS.textSecondary }]}>Permisos</Text>
                </TouchableOpacity>
              </View>

              {hcMessage && <Text style={styles.statusText}>{hcMessage}</Text>}

              {todayMetrics.heartRateSamples && todayMetrics.heartRateSamples.length > 0 && (
                <View style={styles.samplesWrap}>
                  <Text style={styles.samplesHeader}>Últimas lecturas registradas hoy:</Text>
                  <View style={styles.samplesChipGrid}>
                    {todayMetrics.heartRateSamples.slice(-8).map((s, idx) => (
                      <View key={`${s.timestamp}-${idx}`} style={styles.sampleChip}>
                        <Text style={styles.sampleChipTime}>{s.timestamp}</Text>
                        <Text style={styles.sampleChipBpm}>{s.bpm} bpm</Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.88)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: COLORS.bgSurface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '90%',
    borderTopWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitleWrap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary },
  scrollBody: { padding: SPACING.lg, paddingBottom: 36, gap: 12 },

  heroCard: {
    backgroundColor: COLORS.bgPrimary,
    borderRadius: 18,
    padding: 18,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  bpmBig: {
    fontSize: 44,
    fontWeight: '900',
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
    marginTop: 6,
  },
  bpmUnit: { fontSize: 16, fontWeight: '700', color: COLORS.textMuted },
  bpmSource: { fontSize: 12, color: COLORS.textSecondary, marginTop: 4, textAlign: 'center' },
  zonePill: {
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  zoneText: { fontSize: 12, fontWeight: '800' },
  sessionStats: { fontSize: 11.5, color: COLORS.textMuted, marginTop: 8 },

  sectionCard: {
    backgroundColor: COLORS.bgPrimary,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: COLORS.textPrimary, marginBottom: 4 },
  sectionHint: { fontSize: 12, color: COLORS.textMuted, lineHeight: 17, marginBottom: 10 },
  actionRow: { flexDirection: 'row', gap: 8 },
  btn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  btnPrimary: { backgroundColor: COLORS.primary },
  btnPrimaryText: { color: COLORS.textOnAccent, fontSize: 13, fontWeight: '800' },
  btnSecondary: {
    backgroundColor: COLORS.infoSoft,
    borderWidth: 1,
    borderColor: COLORS.info,
  },
  btnOutline: {
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    flex: 0.45,
  },
  btnDanger: {
    backgroundColor: COLORS.dangerSoft,
    borderWidth: 1,
    borderColor: COLORS.danger,
  },
  btnText: { fontSize: 12.5, fontWeight: '700' },
  statusText: { fontSize: 11.5, color: COLORS.textSecondary, marginTop: 8, lineHeight: 16 },

  watchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    padding: 10,
    borderRadius: 12,
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  watchName: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary },
  watchMeta: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  connectTag: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primary,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
    flexShrink: 0,
  },
  connectTagText: { color: COLORS.primary, fontSize: 11.5, fontWeight: '800' },

  statsGrid: { flexDirection: 'row', gap: 8, marginBottom: 10, marginTop: 6 },
  statBox: {
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
    backgroundColor: COLORS.bgSurface,
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  statLabel: { fontSize: 11, color: COLORS.textMuted },
  statVal: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
    marginTop: 3,
  },

  samplesWrap: { marginTop: 10 },
  samplesHeader: { fontSize: 11.5, color: COLORS.textMuted, marginBottom: 6 },
  samplesChipGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  sampleChip: {
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  sampleChipTime: { fontSize: 10, color: COLORS.textMuted },
  sampleChipBpm: { fontSize: 11.5, fontWeight: '800', color: COLORS.danger },
});
