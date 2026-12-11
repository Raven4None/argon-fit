import React, { useState } from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, HIT_SLOP } from '../theme/tokens';

export type AdPlacement = 'rest_timer' | 'fasting_complete' | 'feed';

interface NativeAdCardProps {
  placement: AdPlacement;
  compact?: boolean;
}

interface LoadedAdMobModule {
  BannerAd: React.ComponentType<{ unitId: string; size: string }>;
  BannerAdSize: { ANCHORED_ADAPTIVE_BANNER: string; BANNER: string };
  TestIds: { BANNER: string };
}

function tryLoadNativeAdMob(): LoadedAdMobModule | null {
  if (Platform.OS === 'web') return null;
  try {
    // Carga dinámica segura para mantener compatibilidad total con Expo Go SDK 57
    const dynamicRequire: (name: string) => unknown = eval('require');
    const mod = dynamicRequire('react-native-google-mobile-ads') as Partial<LoadedAdMobModule>;
    if (mod && mod.BannerAd && mod.BannerAdSize && mod.TestIds) {
      return mod as LoadedAdMobModule;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Tarjeta de anuncio nativo no invasiva estilizada para el tema OLED de ArgonFit.
 * Usa AdMob nativo cuando está compilado en APK/Dev Build y un fallback discreto en Expo Go.
 */
export const NativeAdCard: React.FC<NativeAdCardProps> = ({ placement, compact = false }) => {
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) return null;

  const adMob = tryLoadNativeAdMob();
  if (adMob) {
    const { BannerAd, BannerAdSize, TestIds } = adMob;
    return (
      <View style={[styles.card, compact && styles.cardCompact]}>
        <View style={styles.headerRow}>
          <Text style={styles.sponsoredTag}>Patrocinado</Text>
          <TouchableOpacity
            onPress={() => setDismissed(true)}
            hitSlop={HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel="Ocultar anuncio"
          >
            <Ionicons name="close" size={14} color={COLORS.textMuted} />
          </TouchableOpacity>
        </View>
        <View style={styles.nativeBannerWrap}>
          <BannerAd
            unitId={TestIds.BANNER}
            size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
          />
        </View>
      </View>
    );
  }

  return null;
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#0F172A',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#1E293B',
    marginTop: 12,
  },
  cardCompact: {
    padding: 10,
    marginTop: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  sponsoredTag: {
    color: COLORS.textMuted,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  nativeBannerWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderRadius: 8,
  },
  bodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
  },
  title: {
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '700',
  },
  body: {
    color: '#94A3B8',
    fontSize: 11,
    lineHeight: 15,
    marginTop: 2,
  },
  ctaPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    backgroundColor: '#020617',
  },
  ctaText: {
    fontSize: 11,
    fontWeight: '700',
  },
});
