import React from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, HIT_SLOP, SPACING } from '../theme/tokens';

interface LegalPrivacyModalProps {
  visible: boolean;
  onClose: () => void;
}

/**
 * Centro de Política de Privacidad (privacyPolicy), Uso Limitado de Health Connect y Aviso Médico.
 */
export const LegalPrivacyModal: React.FC<LegalPrivacyModalProps> = ({
  visible,
  onClose,
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modalSheet}>
          <View style={styles.header}>
            <View style={styles.headerTitleWrap}>
              <Ionicons name="shield-checkmark-outline" size={20} color={COLORS.primary} />
              <Text style={styles.headerTitle}>Privacidad y Aviso de Salud</Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              hitSlop={HIT_SLOP}
              accessibilityRole="button"
              accessibilityLabel="Cerrar aviso legal y privacidad"
              style={styles.closeIconBtn}
            >
              <Ionicons name="close" size={22} color={COLORS.textPrimary} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.scrollBody}>
            {/* Sección 1: Aviso Médico y Salud */}
            <View style={styles.sectionCard}>
              <View style={styles.sectionTitleRow}>
                <Ionicons name="medkit-outline" size={18} color={COLORS.warning} />
                <Text style={styles.sectionTitle}>1. Aviso Médico y de Bienestar</Text>
              </View>
              <Text style={styles.bodyText}>
                ArgonFit es una herramienta informativa de acondicionamiento físico y bienestar
                general.{' '}
                <Text style={styles.bold}>
                  No es un dispositivo médico ni sustituye el criterio de un profesional de la salud.
                </Text>{' '}
                No diagnostica, trata, cura ni previene ninguna enfermedad.
              </Text>
              <Text style={styles.bodyText}>
                Las estimaciones de Tasa Metabólica Basal (Mifflin-St Jeor), gasto calórico por METs
                y ventanas de ayuno intermitente son referencias generales destinadas a adultos
                sanos. Consulta con un médico o nutricionista antes de iniciar restricciones
                calóricas o protocolos de ayuno, especialmente si tienes antecedentes médicos,
                trastornos alimentarios, embarazo, lactancia o eres menor de edad.
              </Text>
            </View>

            {/* Sección 2: Política de Privacidad y Health Connect Limited Use */}
            <View style={styles.sectionCard}>
              <View style={styles.sectionTitleRow}>
                <Ionicons name="lock-closed-outline" size={18} color={COLORS.primary} />
                <Text style={styles.sectionTitle}>
                  2. Política de Privacidad (privacyPolicy)
                </Text>
              </View>
              <Text style={styles.bodyText}>
                <Text style={styles.bold}>Almacenamiento Local-First:</Text> Tus registros de
                comidas, entrenamientos, métricas corporales y sesiones de ayuno se almacenan
                localmente en tu dispositivo. Tu clave opcional de Google Gemini se resguarda
                cifrada mediante almacenamiento seguro nativo (SecureStore).
              </Text>
              <Text style={styles.bodyText}>
                <Text style={styles.bold}>Servicios Opcionales:</Text> Al buscar o escanear códigos
                de barras se consulta el catálogo público de OpenFoodFacts. Si habilitas el análisis
                con Google Gemini, se solicita consentimiento explícito previo y solo se envía el
                texto o foto del alimento.
              </Text>
              <View style={styles.limitedUseBox}>
                <Text style={styles.limitedUseTitle}>
                  Uso Limitado de Android Health Connect / Google Health
                </Text>
                <Text style={styles.limitedUseText}>
                  El uso de la información recibida desde Android Health Connect / Google Health
                  cumple estrictamente con las políticas de permisos y Uso Limitado (Limited Use):
                  los datos de salud nunca se venden, no se transfieren a brokers de datos ni se
                  utilizan jamás para publicidad o segmentación en AdMob.
                </Text>
              </View>
            </View>

            {/* Sección 3: Términos de Uso y Control de Datos */}
            <View style={styles.sectionCard}>
              <View style={styles.sectionTitleRow}>
                <Ionicons name="document-text-outline" size={18} color={COLORS.info} />
                <Text style={styles.sectionTitle}>3. Términos de Uso y Control de Datos</Text>
              </View>
              <Text style={styles.bodyText}>
                Tienes control absoluto sobre tu información en la pestaña{' '}
                <Text style={styles.bold}>Resumen → Privacidad, Salud y Control de Datos</Text>:
                puedes revocar el consentimiento de IA, desvincular Health Connect (eligiendo si
                conservar o eliminar los entrenamientos importados) o borrar de forma permanente
                todos tus datos locales en cualquier momento.
              </Text>
            </View>
          </ScrollView>

          <TouchableOpacity
            style={styles.doneBtn}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Entendido"
          >
            <Text style={styles.doneBtnText}>Entendido</Text>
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
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: COLORS.bgSurface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderColor: COLORS.borderStrong,
    maxHeight: '88%',
    padding: SPACING.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  headerTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    color: COLORS.textPrimary,
    fontSize: 17,
    fontWeight: '800',
  },
  closeIconBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
    backgroundColor: COLORS.bgElevated,
  },
  scrollBody: {
    paddingBottom: SPACING.md,
    gap: SPACING.md,
  },
  sectionCard: {
    backgroundColor: COLORS.bgPrimary,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  sectionTitle: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '800',
  },
  bodyText: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    lineHeight: 19,
    marginTop: 4,
  },
  bold: {
    color: COLORS.textPrimary,
    fontWeight: '700',
  },
  limitedUseBox: {
    marginTop: 10,
    backgroundColor: COLORS.primarySoft,
    borderRadius: 12,
    padding: 11,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  limitedUseTitle: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 4,
  },
  limitedUseText: {
    color: COLORS.textPrimary,
    fontSize: 12,
    lineHeight: 18,
  },
  doneBtn: {
    backgroundColor: COLORS.primary,
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.sm,
  },
  doneBtnText: {
    color: COLORS.textOnAccent,
    fontSize: 14,
    fontWeight: '800',
  },
});
