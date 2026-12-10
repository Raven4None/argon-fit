import React, { useState } from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, HIT_SLOP } from '../theme/tokens';

export type AdPlacement = 'rest_timer' | 'fasting_complete' | 'feed';

interface NativeAdCardProps {
  placement: AdPlacement;
  compact?: boolean;
}

interface AdFallbackCopy {
  badge: string;
  title: string;
  body: string;
  cta: string;
  icon: keyof typeof Ionicons.glyphMap;
  accentColor: string;
}

const FALLBACK_COPY: Record<AdPlacement, AdFallbackCopy> = {
  rest_timer: {
    badge: 'PATROCINADO • ADMOB NATIVE',
    title: 'Hidratación Isotónica & Magnesio',
    body: 'Recupera electrolitos entre series intensas sin azúcares añadidos.',
    cta: 'Ver fórmula',
    icon: 'water-outline',
    accentColor: '#38BDF8',
  },
  fasting_complete: {
    badge: 'PATROCINADO • ADMOB NATIVE',
    title: 'Electrolitos Cero Calorías para Ayuno',
    body: 'Sodio, potasio y magnesio puros ideales para romper o sostener tu ayuno.',
    cta: 'Explorar',
    icon: 'flash-outline',
    accentColor: '#10B981',
  },
  feed: {
    badge: 'PATROCINADO • ADMOB NATIVE',
    title: 'Mancuernas Ajustables & Bandas Pro',
    body: 'Equipa tu espacio en casa con material compacto de alto rendimiento.',
    cta: 'Ver oferta',
    icon: 'barbell-outline',
    accentColor: '#F59E0B',
  },
};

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

  const copy = FALLBACK_COPY[placement];

  return (
    <View style={[styles.card, compact && styles.cardCompact]}>
      <View style={styles.headerRow}>
        <Text style={styles.sponsoredTag}>{copy.badge}</Text>
        <TouchableOpacity
          onPress={() => setDismissed(true)}
          hitSlop={HIT_SLOP}
          accessibilityRole="button"
          accessibilityLabel="Ocultar anuncio"
        >
          <Ionicons name="close" size={15} color={COLORS.textMuted} />
        </TouchableOpacity>
      </View>

      <View style={styles.bodyRow}>
        <View style={[styles.iconBox, { backgroundColor: `${copy.accentColor}1F` }]}>
          <Ionicons name={copy.icon} size={compact ? 18 : 20} color={copy.accentColor} />
        </View>

        <View style={styles.textCol}>
          <Text style={styles.title} numberOfLines={1}>
            {copy.title}
          </Text>
          <Text style={styles.body} numberOfLines={compact ? 2 : 3}>
            {copy.body}
          </Text>
        </View>

        <View style={[styles.ctaPill, { borderColor: `${copy.accentColor}55` }]}>
          <Text style={[styles.ctaText, { color: copy.accentColor }]}>{copy.cta}</Text>
        </View>
      </View>
    </View>
  );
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
