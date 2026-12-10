import React from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SPACING } from '../theme/tokens';

interface AIConsentModalProps {
  visible: boolean;
  hasPhoto?: boolean;
  onAcceptGemini: () => void;
  onUseLocalOffline: () => void;
  onCancel: () => void;
}

/**
 * Modal de consentimiento explícito antes de enviar datos a Google Gemini API (Apple 5.1.2 / EU AI Act).
 */
export const AIConsentModal: React.FC<AIConsentModalProps> = ({
  visible,
  hasPhoto = false,
  onAcceptGemini,
  onUseLocalOffline,
  onCancel,
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <View style={styles.iconBox}>
              <Ionicons name="sparkles-outline" size={22} color={COLORS.info} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Consentimiento de Análisis con IA</Text>
              <Text style={styles.subtitle}>Proveedor externo: Google Gemini API</Text>
            </View>
          </View>

          <Text style={styles.paragraph}>
            Tienes configurada una clave de{' '}
            <Text style={styles.bold}>Google Gemini API (generativelanguage.googleapis.com)</Text>.
            Antes de procesar tu comida en la nube, confirma cómo deseas continuar:
          </Text>

          <View style={styles.infoBox}>
            <View style={styles.bulletRow}>
              <Ionicons name="checkmark-circle-outline" size={16} color={COLORS.primary} />
              <Text style={styles.bulletText}>
                <Text style={styles.bold}>Datos enviados:</Text>{' '}
                {hasPhoto
                  ? 'únicamente la fotografía del plato y el texto descriptivo opcional.'
                  : 'únicamente la descripción de texto de tu comida.'}
              </Text>
            </View>
            <View style={styles.bulletRow}>
              <Ionicons name="shield-checkmark-outline" size={16} color={COLORS.primary} />
              <Text style={styles.bulletText}>
                <Text style={styles.bold}>Privacidad protegida:</Text> jamás se envían pasos,
                frecuencia cardíaca, peso ni datos de Health Connect.
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={onAcceptGemini}
            accessibilityRole="button"
            accessibilityLabel="Autorizar envío a Google Gemini"
          >
            <Ionicons name="cloud-upload-outline" size={18} color={COLORS.textOnAccent} />
            <Text style={styles.primaryBtnText}>Autorizar envío a Google Gemini</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={onUseLocalOffline}
            accessibilityRole="button"
            accessibilityLabel="Usar solo motor local offline"
          >
            <Ionicons name="phone-portrait-outline" size={17} color={COLORS.info} />
            <Text style={styles.secondaryBtnText}>Usar solo motor local offline</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.cancelBtn}
            onPress={onCancel}
            accessibilityRole="button"
            accessibilityLabel="Cancelar análisis"
          >
            <Text style={styles.cancelBtnText}>Cancelar</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.9)',
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  card: {
    backgroundColor: COLORS.bgSurface,
    borderRadius: 22,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    marginBottom: SPACING.md,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.infoSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
  subtitle: {
    color: COLORS.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  paragraph: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: SPACING.md,
  },
  bold: {
    color: COLORS.textPrimary,
    fontWeight: '700',
  },
  infoBox: {
    backgroundColor: COLORS.bgPrimary,
    borderRadius: 14,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: SPACING.sm,
    marginBottom: SPACING.lg,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.sm,
  },
  bulletText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 17,
    flex: 1,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    minHeight: 46,
    borderRadius: 12,
    gap: 8,
  },
  primaryBtnText: {
    color: COLORS.textOnAccent,
    fontSize: 13,
    fontWeight: '800',
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.bgElevated,
    minHeight: 46,
    borderRadius: 12,
    gap: 8,
    marginTop: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  secondaryBtnText: {
    color: COLORS.info,
    fontSize: 13,
    fontWeight: '700',
  },
  cancelBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    marginTop: SPACING.xs,
  },
  cancelBtnText: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
});
