import { Linking, NativeModules, PermissionsAndroid, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  asciiToBase64,
  buildEscPosReceipt58mm,
  buildEscPosTestPage58mm,
} from '../utils/escpos';

export const PRINTER_STORAGE_KEY = '@kade_potha_bt_printer';

let cachedBtModule = undefined;
let activeNativeDevice = null;

// Safely resolve native Bluetooth Classic module (present in Expo Dev Build / APK, absent in Expo Go)
const getBluetoothClassic = () => {
  if (cachedBtModule !== undefined) return cachedBtModule;

  if (Platform.OS !== 'android') {
    cachedBtModule = null;
    return null;
  }

  try {
    if (!NativeModules?.RNBluetoothClassic) {
      cachedBtModule = null;
      return null;
    }
    // Use indirect require so Metro does not fail bundling when package is optional
    const moduleName = 'react-native-bluetooth-classic';
    const dynamicRequire = globalThis.require;
    if (typeof dynamicRequire !== 'function') {
      cachedBtModule = null;
      return null;
    }
    const mod = dynamicRequire(moduleName);
    cachedBtModule = mod?.default || mod || null;
  } catch {
    cachedBtModule = null;
  }
  return cachedBtModule;
};

export const isNativeBluetoothSupported = () => Boolean(getBluetoothClassic());

export const requestBluetoothPermissions = async () => {
  if (Platform.OS !== 'android') return true;
  if (Number(Platform.Version) < 31) return true;

  try {
    const perms = [
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
    ].filter(Boolean);

    if (perms.length === 0) return true;
    const results = await PermissionsAndroid.requestMultiple(perms);
    return Object.values(results).every(
      (res) => res === PermissionsAndroid.RESULTS.GRANTED
    );
  } catch {
    return false;
  }
};

export const getSavedPrinter = async () => {
  try {
    const raw = await AsyncStorage.getItem(PRINTER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const savePrinter = async (printer) => {
  try {
    if (!printer) {
      await AsyncStorage.removeItem(PRINTER_STORAGE_KEY);
    } else {
      await AsyncStorage.setItem(PRINTER_STORAGE_KEY, JSON.stringify(printer));
    }
  } catch {
    // Non-fatal storage error
  }
};

export const isRawBtInstalled = async () => {
  if (Platform.OS !== 'android') return false;
  try {
    return await Linking.canOpenURL('rawbt:base64,');
  } catch {
    return false;
  }
};

export const verifySavedPrinter = async (saved) => {
  if (!saved?.address) return null;

  if (saved.mode === 'rawbt') {
    const installed = await isRawBtInstalled();
    if (!installed) {
      await savePrinter(null);
      return null;
    }
    return saved;
  }

  if (saved.mode === 'bluetooth_classic') {
    if (!isNativeBluetoothSupported()) {
      return null;
    }
    return saved;
  }

  return null;
};

export const listPairedPrinters = async () => {
  const bt = getBluetoothClassic();
  if (!bt) {
    return {
      nativeSupported: false,
      devices: [],
    };
  }

  const granted = await requestBluetoothPermissions();
  if (!granted) {
    throw new Error('Please allow Bluetooth permission in your phone settings to find your printer.');
  }

  const enabled = await bt.isBluetoothEnabled();
  if (!enabled) {
    throw new Error('Bluetooth is turned off. Please turn on Bluetooth on your phone and try again.');
  }

  const bonded = await bt.getBondedDevices();
  const devices = (bonded || []).map((d) => ({
    name: d.name || 'Bluetooth Printer',
    address: d.address || d.id,
    mode: 'bluetooth_classic',
  }));

  return {
    nativeSupported: true,
    devices,
  };
};

export const connectBluetoothPrinter = async (printer) => {
  if (!printer?.address) {
    throw new Error('Please select a Bluetooth printer from the list.');
  }

  // RawBT bridge mode (works on Android when RawBT app is installed)
  if (printer.mode === 'rawbt') {
    if (Platform.OS !== 'android') {
      throw new Error('RawBT receipt printing is only available on Android phones.');
    }
    const installed = await isRawBtInstalled();
    if (!installed) {
      throw new Error(
        'Please install the free RawBT app from the Play Store first, then pair your 58mm printer in Bluetooth settings.'
      );
    }
    await savePrinter(printer);
    return printer;
  }

  const bt = getBluetoothClassic();
  if (!bt) {
    throw new Error(
      'Direct Bluetooth printing is not available on this phone setup. Please connect using the RawBT 58mm option instead.'
    );
  }

  const granted = await requestBluetoothPermissions();
  if (!granted) {
    throw new Error('Please allow Bluetooth permission in your phone settings to connect your printer.');
  }

  const enabled = await bt.isBluetoothEnabled();
  if (!enabled) {
    throw new Error('Bluetooth is turned off. Please turn on Bluetooth on your phone and try again.');
  }

  let device;
  try {
    device = await bt.connectToDevice(printer.address, {
      delimiter: '',
      charset: 'ascii',
    });
  } catch {
    throw new Error(
      'Could not connect to the Bluetooth printer. Make sure it is turned on, paired, and nearby.'
    );
  }

  const connected = device ? await device.isConnected().catch(() => false) : false;
  if (!connected) {
    throw new Error(
      'Could not connect to the Bluetooth printer. Make sure it is turned on, paired, and nearby.'
    );
  }

  activeNativeDevice = device;
  const saved = {
    name: device.name || printer.name || '58mm Printer',
    address: device.address || printer.address,
    mode: 'bluetooth_classic',
  };
  await savePrinter(saved);
  return saved;
};

export const disconnectBluetoothPrinter = async () => {
  try {
    if (activeNativeDevice) {
      const stillConnected = await activeNativeDevice.isConnected();
      if (stillConnected) {
        await activeNativeDevice.disconnect();
      }
    }
  } catch {
    // Ignore disconnect errors on already closed sockets
  } finally {
    activeNativeDevice = null;
    await savePrinter(null);
  }
};

const sendEscPosPayload = async (escPosString, savedPrinter) => {
  if (!savedPrinter) {
    return { printed: false, reason: 'not_connected' };
  }

  // Mode 1: RawBT Android Bluetooth print bridge
  if (savedPrinter.mode === 'rawbt') {
    if (Platform.OS !== 'android') {
      throw new Error('RawBT receipt printing is only available on Android phones.');
    }
    const base64Payload = asciiToBase64(escPosString);
    const url = `rawbt:base64,${base64Payload}`;
    const canOpen = await Linking.canOpenURL(url);
    if (!canOpen) {
      throw new Error(
        'Please install the free RawBT app from the Play Store to print 58mm bills on this phone.'
      );
    }
    await Linking.openURL(url);
    return { printed: true, mode: 'rawbt' };
  }

  // Mode 2: Direct native Bluetooth Classic SPP
  const bt = getBluetoothClassic();
  if (!bt) {
    throw new Error(
      'Direct Bluetooth printing is not available right now. Please reconnect using the RawBT 58mm option in Profile.'
    );
  }

  const enabled = await bt.isBluetoothEnabled().catch(() => true);
  if (!enabled) {
    throw new Error('Bluetooth is turned off. Please turn on Bluetooth on your phone and try again.');
  }

  let device = activeNativeDevice;
  const connected = device ? await device.isConnected().catch(() => false) : false;

  if (!connected) {
    try {
      device = await bt.connectToDevice(savedPrinter.address, {
        delimiter: '',
        charset: 'ascii',
      });
      activeNativeDevice = device;
    } catch {
      throw new Error(
        'Could not reach your Bluetooth printer. Please check that it is turned on and nearby.'
      );
    }
  }

  try {
    await device.write(escPosString, 'ascii');
  } catch {
    throw new Error(
      'Could not print the receipt. Please check that the printer is turned on, has paper, and is nearby.'
    );
  }
  return { printed: true, mode: 'bluetooth_classic' };
};

export const printBill58mm = async (bill, shop, savedPrinter) => {
  const escPos = buildEscPosReceipt58mm(bill, shop);
  return sendEscPosPayload(escPos, savedPrinter);
};

export const printTestPage58mm = async (shop, savedPrinter) => {
  const escPos = buildEscPosTestPage58mm(shop);
  return sendEscPosPayload(escPos, savedPrinter);
};
