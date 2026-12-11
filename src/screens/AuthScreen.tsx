import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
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
  getOAuthRedirectUri,
  loadOAuthConfig,
  saveOAuthConfig,
} from '../services/authService';
import { COLORS, HIT_SLOP, SPACING } from '../theme/tokens';

export const AuthScreen: React.FC = () => {
  const { registerLocal, loginLocal, loginWithGoogle, loginWithFacebook } = useFitness();

  const [mode, setMode] = useState<'register' | 'login'>('register');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Modal de configuración OAuth real (Google / Facebook Client IDs)
  const [oauthModalVisible, setOauthModalVisible] = useState(false);
  const [googleAndroidId, setGoogleAndroidId] = useState('');
  const [googleWebId, setGoogleWebId] = useState('');
  const [facebookAppId, setFacebookAppId] = useState('');
  const [oauthNote, setOauthNote] = useState<string | null>(null);

  useEffect(() => {
    loadOAuthConfig()
      .then((cfg) => {
        setGoogleAndroidId(cfg.googleAndroidClientId || '');
        setGoogleWebId(cfg.googleWebClientId || '');
        setFacebookAppId(cfg.facebookAppId || '');
      })
      .catch(() => {});
  }, []);

  const handleLocalSubmit = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      if (mode === 'register') {
        await registerLocal({ displayName, email, password });
      } else {
        await loginLocal({ email, password });
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'No se pudo completar el acceso.');
    } finally {
      setLoading(false);
    }
  };

  const handleGooglePress = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      await loginWithGoogle();
    } catch (err: any) {
      if (err?.message === 'OAUTH_GOOGLE_MISSING') {
        setOauthNote(
          'Falta configurar tu Google OAuth Client ID (Android o Web) para autenticar con Gmail.'
        );
        setOauthModalVisible(true);
      } else {
        setErrorMsg(err?.message || 'Error al autenticar con Google.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleFacebookPress = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      await loginWithFacebook();
    } catch (err: any) {
      if (err?.message === 'OAUTH_FACEBOOK_MISSING') {
        setOauthNote(
          'Falta configurar tu Facebook App ID de Meta Developers para iniciar sesión con Facebook.'
        );
        setOauthModalVisible(true);
      } else {
        setErrorMsg(err?.message || 'Error al autenticar con Facebook.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSaveOAuth = async () => {
    await saveOAuthConfig({
      googleAndroidClientId: googleAndroidId.trim(),
      googleWebClientId: googleWebId.trim(),
      facebookAppId: facebookAppId.trim(),
    });
    setOauthModalVisible(false);
    setOauthNote(null);
  };

  const redirectUri = getOAuthRedirectUri();

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.brandBlock}>
          <View style={styles.logoCircle}>
            <Ionicons name="fitness" size={32} color={COLORS.primary} />
          </View>
          <Text style={styles.brandTitle}>ArgonFit</Text>
          <Text style={styles.brandSubtitle}>
            Crea tu cuenta para personalizar tus saludos, metas calóricas reales y métricas del
            reloj Amazfit desde 0.
          </Text>
        </View>

        {/* Tabs Crear Cuenta Local vs Iniciar Sesión */}
        <View style={styles.modeSwitch}>
          <TouchableOpacity
            style={[styles.modeBtn, mode === 'register' && styles.modeBtnActive]}
            onPress={() => {
              setMode('register');
              setErrorMsg(null);
            }}
          >
            <Text style={[styles.modeBtnText, mode === 'register' && styles.modeBtnTextActive]}>
              Crear Cuenta (Local)
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.modeBtn, mode === 'login' && styles.modeBtnActive]}
            onPress={() => {
              setMode('login');
              setErrorMsg(null);
            }}
          >
            <Text style={[styles.modeBtnText, mode === 'login' && styles.modeBtnTextActive]}>
              Ya tengo cuenta
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          {mode === 'register' && (
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>¿Cómo te llamamos? (saludos personalizados)</Text>
              <TextInput
                style={styles.input}
                placeholder="Ej. Agustín"
                placeholderTextColor={COLORS.textMuted}
                value={displayName}
                onChangeText={setDisplayName}
                autoCapitalize="words"
              />
            </View>
          )}

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Correo electrónico</Text>
            <TextInput
              style={styles.input}
              placeholder="tu@correo.com"
              placeholderTextColor={COLORS.textMuted}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Contraseña</Text>
            <TextInput
              style={styles.input}
              placeholder="Mínimo 6 caracteres"
              placeholderTextColor={COLORS.textMuted}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
          </View>

          {errorMsg && (
            <View style={styles.errorBanner}>
              <Ionicons name="alert-circle-outline" size={16} color={COLORS.danger} />
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          )}

          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={handleLocalSubmit}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={COLORS.textOnAccent} />
            ) : (
              <>
                <Ionicons
                  name={mode === 'register' ? 'person-add' : 'log-in'}
                  size={18}
                  color={COLORS.textOnAccent}
                />
                <Text style={styles.primaryBtnText}>
                  {mode === 'register' ? 'Crear Cuenta y Medir Metas' : 'Entrar a mi Cuenta'}
                </Text>
              </>
            )}
          </TouchableOpacity>

          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>o accede con OAuth</Text>
            <View style={styles.dividerLine} />
          </View>

          <View style={styles.socialCol}>
            <TouchableOpacity
              style={styles.socialBtn}
              onPress={handleGooglePress}
              disabled={loading}
            >
              <Ionicons name="logo-google" size={18} color="#EA4335" />
              <Text style={styles.socialBtnText}>Continuar con Gmail (Google)</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.socialBtn}
              onPress={handleFacebookPress}
              disabled={loading}
            >
              <Ionicons name="logo-facebook" size={18} color="#3B82F6" />
              <Text style={styles.socialBtnText}>Continuar con Facebook</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.oauthSettingsLink}
            onPress={() => {
              setOauthNote(null);
              setOauthModalVisible(true);
            }}
            hitSlop={HIT_SLOP}
          >
            <Ionicons name="key-outline" size={14} color={COLORS.info} />
            <Text style={styles.oauthSettingsText}>
              Configurar Client ID de Google / Facebook App ID
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Modal para credenciales reales OAuth 2.0 */}
      <Modal
        visible={oauthModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setOauthModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Credenciales OAuth Reales</Text>
              <TouchableOpacity
                onPress={() => setOauthModalVisible(false)}
                hitSlop={HIT_SLOP}
              >
                <Ionicons name="close" size={22} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            {oauthNote && <Text style={styles.modalWarn}>{oauthNote}</Text>}

            <Text style={styles.modalHelp}>
              ArgonFit usa OAuth 2.0 real (sin accesos simulados). Para usar Gmail o Facebook en tu
              APK, pega tus IDs oficiales usando paquete <Text style={styles.bold}>com.raven.argonfit</Text>{' '}
              y redirect URI <Text style={styles.bold}>{redirectUri}</Text>.
            </Text>

            <Text style={styles.label}>Google Android Client ID</Text>
            <TextInput
              style={styles.input}
              placeholder="123456-xxxx.apps.googleusercontent.com"
              placeholderTextColor={COLORS.textMuted}
              value={googleAndroidId}
              onChangeText={setGoogleAndroidId}
              autoCapitalize="none"
            />

            <Text style={[styles.label, { marginTop: 10 }]}>Google Web Client ID (opcional)</Text>
            <TextInput
              style={styles.input}
              placeholder="123456-yyyy.apps.googleusercontent.com"
              placeholderTextColor={COLORS.textMuted}
              value={googleWebId}
              onChangeText={setGoogleWebId}
              autoCapitalize="none"
            />

            <Text style={[styles.label, { marginTop: 10 }]}>Facebook App ID</Text>
            <TextInput
              style={styles.input}
              placeholder="123456789012345"
              placeholderTextColor={COLORS.textMuted}
              value={facebookAppId}
              onChangeText={setFacebookAppId}
              autoCapitalize="none"
            />

            <TouchableOpacity style={[styles.primaryBtn, { marginTop: 14 }]} onPress={handleSaveOAuth}>
              <Text style={styles.primaryBtnText}>Guardar Credenciales</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bgPrimary },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: SPACING.lg,
    paddingBottom: 40,
  },
  brandBlock: { alignItems: 'center', marginBottom: 18 },
  logoCircle: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  brandTitle: { fontSize: 28, fontWeight: '900', color: COLORS.textPrimary },
  brandSubtitle: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
    maxWidth: 340,
  },

  modeSwitch: {
    flexDirection: 'row',
    backgroundColor: COLORS.bgSurface,
    borderRadius: 14,
    padding: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
  },
  modeBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
  modeBtnActive: { backgroundColor: COLORS.bgElevated },
  modeBtnText: { fontSize: 12.5, fontWeight: '600', color: COLORS.textMuted },
  modeBtnTextActive: { color: COLORS.textPrimary, fontWeight: '800' },

  card: {
    backgroundColor: COLORS.bgSurface,
    borderRadius: 20,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  fieldGroup: { marginBottom: 12 },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: 6,
  },
  input: {
    backgroundColor: COLORS.bgPrimary,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
    color: COLORS.textPrimary,
  },

  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.dangerSoft,
    borderWidth: 1,
    borderColor: COLORS.danger,
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  errorText: { flex: 1, fontSize: 12, color: '#FCA5A5', lineHeight: 17 },

  primaryBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: { color: COLORS.textOnAccent, fontSize: 14, fontWeight: '800' },

  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 16,
  },
  dividerLine: { flex: 1, height: 1, backgroundColor: COLORS.borderStrong },
  dividerText: { fontSize: 11.5, color: COLORS.textMuted, fontWeight: '600' },

  socialCol: { gap: 10 },
  socialBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  socialBtnText: { fontSize: 13.5, fontWeight: '700', color: COLORS.textPrimary },

  oauthSettingsLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 14,
  },
  oauthSettingsText: { fontSize: 12, color: COLORS.info, fontWeight: '600' },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.88)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: COLORS.bgSurface,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: SPACING.lg,
    borderTopWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  modalTitle: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary },
  modalWarn: {
    backgroundColor: COLORS.warningSoft,
    borderWidth: 1,
    borderColor: COLORS.warning,
    color: '#FDE68A',
    padding: 10,
    borderRadius: 10,
    fontSize: 12,
    marginBottom: 10,
  },
  modalHelp: {
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 17,
    marginBottom: 12,
  },
  bold: { fontWeight: '800', color: COLORS.textPrimary },
});
