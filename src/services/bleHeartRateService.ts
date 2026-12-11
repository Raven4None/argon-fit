import { PermissionsAndroid, Platform } from 'react-native';

export const HEART_RATE_SERVICE_UUID = '0000180d-0000-1000-8000-00805f9b34fb';
export const HEART_RATE_MEASUREMENT_CHAR_UUID = '00002a37-0000-1000-8000-00805f9b34fb';

export interface DiscoveredBleWatch {
  id: string;
  name: string;
  rssi: number | null;
  advertisesHeartRateService: boolean;
}

type BlePlxModule = typeof import('react-native-ble-plx');
type BleManagerInstance = import('react-native-ble-plx').BleManager;
type BleSubscription = import('react-native-ble-plx').Subscription;

let managerSingleton: BleManagerInstance | null = null;
let activeMonitorSub: BleSubscription | null = null;
let connectedDeviceId: string | null = null;

function loadBlePlx(): BlePlxModule | null {
  if (Platform.OS === 'web') return null;
  try {
    const dynamicRequire: (name: string) => unknown = eval('require');
    return dynamicRequire('react-native-ble-plx') as BlePlxModule;
  } catch {
    return null;
  }
}

function getBleManager(): BleManagerInstance | null {
  const mod = loadBlePlx();
  if (!mod || !mod.BleManager) return null;
  if (!managerSingleton) {
    managerSingleton = new mod.BleManager();
  }
  return managerSingleton;
}

/**
 * Decodificador Base64 puro en TypeScript (sin depender de Buffer de Node).
 */
function decodeBase64ToBytes(base64: string): Uint8Array {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const clean = base64.replace(/[^A-Za-z0-9+/=]/g, '');
  const bytes: number[] = [];

  for (let i = 0; i < clean.length; i += 4) {
    const c1 = chars.indexOf(clean[i]);
    const c2 = chars.indexOf(clean[i + 1]);
    const c3 = clean[i + 2] === '=' ? -1 : chars.indexOf(clean[i + 2]);
    const c4 = clean[i + 3] === '=' ? -1 : chars.indexOf(clean[i + 3]);

    if (c1 < 0 || c2 < 0) continue;
    bytes.push((c1 << 2) | (c2 >> 4));
    if (c3 >= 0) {
      bytes.push(((c2 & 0x0f) << 4) | (c3 >> 2));
      if (c4 >= 0) {
        bytes.push(((c3 & 0x03) << 6) | c4);
      }
    }
  }
  return new Uint8Array(bytes);
}

/**
 * Parsea la característica estándar Bluetooth GATT 0x2A37 (Heart Rate Measurement).
 */
export function parseHeartRateMeasurementBase64(base64Value: string): number | null {
  if (!base64Value) return null;
  const bytes = decodeBase64ToBytes(base64Value);
  if (bytes.length < 2) return null;

  const flags = bytes[0];
  const isUint16 = (flags & 0x01) !== 0;

  let bpm = 0;
  if (isUint16) {
    if (bytes.length < 3) return null;
    bpm = bytes[1] | (bytes[2] << 8);
  } else {
    bpm = bytes[1];
  }

  return bpm > 25 && bpm < 245 ? bpm : null;
}

export async function requestBlePermissions(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;

  const apiLevel = typeof Platform.Version === 'number' ? Platform.Version : 33;
  try {
    if (apiLevel >= 31) {
      const result = await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
      ]);
      return (
        result[PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN] ===
          PermissionsAndroid.RESULTS.GRANTED &&
        result[PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT] ===
          PermissionsAndroid.RESULTS.GRANTED
      );
    }

    const granted = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
    );
    return granted === PermissionsAndroid.RESULTS.GRANTED;
  } catch {
    return false;
  }
}

export async function scanForHeartRateWatches(
  onDeviceFound: (watch: DiscoveredBleWatch) => void,
  onError: (message: string) => void
): Promise<boolean> {
  const manager = getBleManager();
  if (!manager) {
    onError(
      'El módulo Bluetooth nativo (react-native-ble-plx) requiere el APK instalado, no Expo Go.'
    );
    return false;
  }

  const hasPerms = await requestBlePermissions();
  if (!hasPerms) {
    onError('Debes aceptar permisos de Bluetooth cercano para detectar tu reloj Amazfit.');
    return false;
  }

  try {
    const btState = await manager.state();
    if (btState !== 'PoweredOn') {
      onError('Enciende el Bluetooth de tu teléfono antes de buscar el Amazfit.');
      return false;
    }

    const seenIds = new Set<string>();
    await manager.startDeviceScan(null, { allowDuplicates: false }, (err, device) => {
      if (err) {
        onError(err.message || 'Error escaneando dispositivos Bluetooth.');
        return;
      }
      if (!device || seenIds.has(device.id)) return;

      const rawName = (device.localName || device.name || '').trim();
      const lower = rawName.toLowerCase();
      const uuids = (device.serviceUUIDs || []).map((u) => u.toLowerCase());
      const advertisesHr = uuids.some(
        (u) => u === '180d' || u === HEART_RATE_SERVICE_UUID
      );
      const looksLikeWatch =
        advertisesHr ||
        lower.includes('amazfit') ||
        lower.includes('zepp') ||
        lower.includes('active') ||
        lower.includes('band') ||
        lower.includes('watch') ||
        lower.includes('gts') ||
        lower.includes('gtr') ||
        lower.includes('bip') ||
        lower.includes('balance') ||
        lower.includes('t-rex');

      if (!looksLikeWatch) return;

      seenIds.add(device.id);
      onDeviceFound({
        id: device.id,
        name: rawName || 'Reloj BLE compatible',
        rssi: typeof device.rssi === 'number' ? device.rssi : null,
        advertisesHeartRateService: advertisesHr,
      });
    });

    return true;
  } catch (err: any) {
    onError(err?.message || 'No se pudo iniciar la búsqueda Bluetooth.');
    return false;
  }
}

export async function stopWatchScan(): Promise<void> {
  try {
    await managerSingleton?.stopDeviceScan();
  } catch {
    // Ignorar si no había escaneo activo
  }
}

export async function disconnectHeartRateWatch(): Promise<void> {
  try {
    activeMonitorSub?.remove();
    activeMonitorSub = null;
    if (connectedDeviceId && managerSingleton) {
      await managerSingleton.cancelDeviceConnection(connectedDeviceId).catch(() => {});
    }
  } finally {
    connectedDeviceId = null;
  }
}

export async function connectAndSubscribeHeartRate(
  deviceId: string,
  onBpm: (bpm: number) => void,
  onStatusError: (msg: string) => void
): Promise<boolean> {
  const manager = getBleManager();
  if (!manager) {
    onStatusError('Bluetooth BLE no disponible en este entorno.');
    return false;
  }

  await stopWatchScan();
  await disconnectHeartRateWatch();

  try {
    const device = await manager.connectToDevice(deviceId, { timeout: 10000 });
    connectedDeviceId = device.id;
    await device.discoverAllServicesAndCharacteristics();

    const services = await device.services();
    const hasHrService = services.some((s) =>
      s.uuid.toLowerCase().includes('180d')
    );

    if (!hasHrService) {
      await disconnectHeartRateWatch();
      onStatusError(
        'Este dispositivo no está emitiendo el servicio cardíaco 0x180D. Activa "Difusión de frecuencia cardíaca" en tu Amazfit.'
      );
      return false;
    }

    activeMonitorSub = manager.monitorCharacteristicForDevice(
      device.id,
      HEART_RATE_SERVICE_UUID,
      HEART_RATE_MEASUREMENT_CHAR_UUID,
      (error, characteristic) => {
        if (error) {
          onStatusError('Conexión BLE cerrada o fuera de alcance.');
          return;
        }
        if (characteristic?.value) {
          const bpm = parseHeartRateMeasurementBase64(characteristic.value);
          if (bpm !== null) {
            onBpm(bpm);
          }
        }
      }
    );

    return true;
  } catch (err: any) {
    await disconnectHeartRateWatch();
    onStatusError(
      err?.message ||
        'No se pudo conectar al Amazfit. Verifica que la difusión cardíaca esté activa.'
    );
    return false;
  }
}
