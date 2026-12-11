import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { AuthAccount, AuthProviderType, OAuthClientConfig } from '../types';

WebBrowser.maybeCompleteAuthSession();

const ACCOUNTS_KEY = '@argonfit_accounts_v2';
const SESSION_KEY = 'argonfit_active_session_v2';
const SESSION_FALLBACK_KEY = '@argonfit_session_fallback_v2';
const OAUTH_CONFIG_KEY = '@argonfit_oauth_config_v2';

export function getOAuthRedirectUri(): string {
  return AuthSession.makeRedirectUri({
    scheme: 'argonfit',
    path: 'oauth',
  });
}

async function readActiveSessionId(): Promise<string | null> {
  if (Platform.OS !== 'web') {
    try {
      const val = await SecureStore.getItemAsync(SESSION_KEY);
      if (val) return val;
    } catch {
      // Fallback a AsyncStorage
    }
  }
  return AsyncStorage.getItem(SESSION_FALLBACK_KEY);
}

async function writeActiveSessionId(accountId: string | null): Promise<void> {
  if (Platform.OS !== 'web') {
    try {
      if (accountId) {
        await SecureStore.setItemAsync(SESSION_KEY, accountId);
      } else {
        await SecureStore.deleteItemAsync(SESSION_KEY);
      }
    } catch {
      // Ignorar si SecureStore no está disponible
    }
  }
  if (accountId) {
    await AsyncStorage.setItem(SESSION_FALLBACK_KEY, accountId);
  } else {
    await AsyncStorage.removeItem(SESSION_FALLBACK_KEY);
  }
}

export async function loadAllAccounts(): Promise<AuthAccount[]> {
  try {
    const raw = await AsyncStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function saveAllAccounts(accounts: AuthAccount[]): Promise<void> {
  await AsyncStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

export async function getActiveAccount(): Promise<AuthAccount | null> {
  const sessionId = await readActiveSessionId();
  if (!sessionId) return null;
  const accounts = await loadAllAccounts();
  return accounts.find((a) => a.id === sessionId) || null;
}

export async function clearActiveSession(): Promise<void> {
  await writeActiveSessionId(null);
}

export async function loadOAuthConfig(): Promise<OAuthClientConfig> {
  try {
    const raw = await AsyncStorage.getItem(OAUTH_CONFIG_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export async function saveOAuthConfig(config: OAuthClientConfig): Promise<void> {
  await AsyncStorage.setItem(OAUTH_CONFIG_KEY, JSON.stringify(config));
}

export async function hashPassword(password: string): Promise<string> {
  const normalized = password.trim();
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `argonfit:${normalized}`);
}

export async function registerLocalAccount(params: {
  displayName: string;
  email: string;
  password: string;
}): Promise<AuthAccount> {
  const name = params.displayName.trim();
  const email = params.email.trim().toLowerCase();
  const password = params.password.trim();

  if (name.length < 2) {
    throw new Error('Ingresa tu nombre o apodo (al menos 2 caracteres).');
  }
  if (!email.includes('@') || !email.includes('.')) {
    throw new Error('Ingresa un correo electrónico válido.');
  }
  if (password.length < 6) {
    throw new Error('La contraseña debe tener al menos 6 caracteres.');
  }

  const accounts = await loadAllAccounts();
  const existing = accounts.find((a) => a.email === email && a.provider === 'local');
  if (existing) {
    throw new Error('Ya existe una cuenta local con ese correo. Inicia sesión con ella.');
  }

  const passwordHash = await hashPassword(password);
  const newAccount: AuthAccount = {
    id: `local_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    provider: 'local',
    email,
    displayName: name,
    passwordHash,
    onboardingCompleted: false,
    createdAt: new Date().toISOString(),
  };

  await saveAllAccounts([newAccount, ...accounts]);
  await writeActiveSessionId(newAccount.id);
  return newAccount;
}

export async function loginLocalAccount(params: {
  email: string;
  password: string;
}): Promise<AuthAccount> {
  const email = params.email.trim().toLowerCase();
  const password = params.password.trim();
  if (!email || !password) {
    throw new Error('Ingresa tu correo y contraseña.');
  }

  const accounts = await loadAllAccounts();
  const account = accounts.find((a) => a.email === email && a.provider === 'local');
  if (!account) {
    throw new Error('No encontramos una cuenta local registrada con ese correo.');
  }

  const expectedHash = await hashPassword(password);
  if (account.passwordHash !== expectedHash) {
    throw new Error('Contraseña incorrecta.');
  }

  await writeActiveSessionId(account.id);
  return account;
}

async function upsertSocialAccount(params: {
  provider: AuthProviderType;
  email: string;
  displayName: string;
  avatarUrl?: string;
}): Promise<AuthAccount> {
  const accounts = await loadAllAccounts();
  const normalizedEmail = params.email.trim().toLowerCase();
  const idx = accounts.findIndex(
    (a) => a.email === normalizedEmail && a.provider === params.provider
  );

  if (idx >= 0) {
    const updated: AuthAccount = {
      ...accounts[idx],
      displayName: params.displayName || accounts[idx].displayName,
      avatarUrl: params.avatarUrl || accounts[idx].avatarUrl,
    };
    accounts[idx] = updated;
    await saveAllAccounts(accounts);
    await writeActiveSessionId(updated.id);
    return updated;
  }

  const created: AuthAccount = {
    id: `${params.provider}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    provider: params.provider,
    email: normalizedEmail,
    displayName: params.displayName || normalizedEmail.split('@')[0],
    avatarUrl: params.avatarUrl,
    onboardingCompleted: false,
    createdAt: new Date().toISOString(),
  };

  await saveAllAccounts([created, ...accounts]);
  await writeActiveSessionId(created.id);
  return created;
}

export async function authenticateWithGoogleOAuth(
  config: OAuthClientConfig
): Promise<AuthAccount> {
  const clientId =
    (Platform.OS === 'android'
      ? config.googleAndroidClientId?.trim() || config.googleWebClientId?.trim()
      : config.googleWebClientId?.trim()) || '';

  if (!clientId) {
    throw new Error('OAUTH_GOOGLE_MISSING');
  }

  const redirectUri = getOAuthRedirectUri();
  const discovery: AuthSession.DiscoveryDocument = {
    authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenEndpoint: 'https://oauth2.googleapis.com/token',
    revocationEndpoint: 'https://oauth2.googleapis.com/revoke',
  };

  const request = new AuthSession.AuthRequest({
    clientId,
    scopes: ['openid', 'profile', 'email'],
    redirectUri,
    responseType: AuthSession.ResponseType.Code,
    usePKCE: true,
  });

  const result = await request.promptAsync(discovery);
  if (result.type !== 'success' || !result.params?.code) {
    if (result.type === 'cancel' || result.type === 'dismiss') {
      throw new Error('Inicio con Google cancelado por el usuario.');
    }
    throw new Error('No se recibió autorización válida de Google.');
  }

  const tokenResult = await AuthSession.exchangeCodeAsync(
    {
      clientId,
      code: result.params.code,
      redirectUri,
      extraParams: request.codeVerifier ? { code_verifier: request.codeVerifier } : undefined,
    },
    discovery
  );

  if (!tokenResult.accessToken) {
    throw new Error('Google no devolvió un token de acceso válido.');
  }

  const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${tokenResult.accessToken}` },
  });
  if (!userRes.ok) {
    throw new Error('No se pudo obtener tu perfil desde Google.');
  }

  const userInfo = await userRes.json();
  if (!userInfo?.email) {
    throw new Error('Google no devolvió un correo electrónico verificado.');
  }

  return upsertSocialAccount({
    provider: 'google',
    email: userInfo.email,
    displayName: userInfo.name || userInfo.given_name || 'Usuario',
    avatarUrl: userInfo.picture,
  });
}

export async function authenticateWithFacebookOAuth(
  config: OAuthClientConfig
): Promise<AuthAccount> {
  const appId = config.facebookAppId?.trim() || '';
  if (!appId) {
    throw new Error('OAUTH_FACEBOOK_MISSING');
  }

  const redirectUri = getOAuthRedirectUri();
  const discovery: AuthSession.DiscoveryDocument = {
    authorizationEndpoint: 'https://www.facebook.com/v19.0/dialog/oauth',
  };

  const request = new AuthSession.AuthRequest({
    clientId: appId,
    scopes: ['public_profile', 'email'],
    redirectUri,
    responseType: AuthSession.ResponseType.Token,
  });

  const result = await request.promptAsync(discovery);
  if (result.type !== 'success' || !result.params?.access_token) {
    if (result.type === 'cancel' || result.type === 'dismiss') {
      throw new Error('Inicio con Facebook cancelado por el usuario.');
    }
    throw new Error('No se recibió autorización válida de Facebook.');
  }

  const graphUrl = `https://graph.facebook.com/me?fields=id,name,email,picture.type(large)&access_token=${encodeURIComponent(
    result.params.access_token
  )}`;
  const res = await fetch(graphUrl);
  if (!res.ok) {
    throw new Error('No se pudo consultar tu perfil en Facebook.');
  }
  const fbUser = await res.json();

  return upsertSocialAccount({
    provider: 'facebook',
    email: fbUser.email || `fb_${fbUser.id}@facebook.local`,
    displayName: fbUser.name || 'Usuario Facebook',
    avatarUrl: fbUser?.picture?.data?.url,
  });
}

export async function updateAccountMetadata(
  accountId: string,
  partial: Partial<AuthAccount>
): Promise<AuthAccount | null> {
  const accounts = await loadAllAccounts();
  const idx = accounts.findIndex((a) => a.id === accountId);
  if (idx < 0) return null;
  const updated = { ...accounts[idx], ...partial };
  accounts[idx] = updated;
  await saveAllAccounts(accounts);
  return updated;
}

export async function deleteAccountRecord(accountId: string): Promise<void> {
  const accounts = await loadAllAccounts();
  const filtered = accounts.filter((a) => a.id !== accountId);
  await saveAllAccounts(filtered);
  await writeActiveSessionId(null);
}
