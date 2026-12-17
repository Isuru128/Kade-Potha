import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  connectBluetoothPrinter,
  disconnectBluetoothPrinter,
  getSavedPrinter,
  isNativeBluetoothSupported,
  listPairedPrinters,
  printBill58mm,
  printTestPage58mm,
  verifySavedPrinter,
} from '../services/printer';

const PrinterContext = createContext(null);

export const PrinterProvider = ({ children }) => {
  const [connectedPrinter, setConnectedPrinter] = useState(null);
  const [pairedDevices, setPairedDevices] = useState([]);
  const [scanning, setScanning] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [printing, setPrinting] = useState(false);

  const nativeBluetoothSupported = isNativeBluetoothSupported();

  useEffect(() => {
    let active = true;
    (async () => {
      const saved = await getSavedPrinter();
      const verified = await verifySavedPrinter(saved);
      if (active && verified) {
        setConnectedPrinter(verified);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const refreshDevices = useCallback(async () => {
    setScanning(true);
    try {
      const res = await listPairedPrinters();
      setPairedDevices(res.devices || []);
      return res;
    } finally {
      setScanning(false);
    }
  }, []);

  const connectPrinter = useCallback(async (device) => {
    setConnecting(true);
    try {
      const saved = await connectBluetoothPrinter(device);
      setConnectedPrinter(saved);
      return saved;
    } finally {
      setConnecting(false);
    }
  }, []);

  const connectRawBtBridge = useCallback(async () => {
    return connectPrinter({
      name: '58mm Printer (RawBT)',
      address: 'rawbt-bridge',
      mode: 'rawbt',
    });
  }, [connectPrinter]);

  const disconnectPrinter = useCallback(async () => {
    setConnecting(true);
    try {
      await disconnectBluetoothPrinter();
      setConnectedPrinter(null);
    } finally {
      setConnecting(false);
    }
  }, []);

  const printReceipt = useCallback(
    async (bill, shop) => {
      if (!connectedPrinter) {
        return { printed: false, reason: 'not_connected' };
      }
      setPrinting(true);
      try {
        return await printBill58mm(bill, shop, connectedPrinter);
      } finally {
        setPrinting(false);
      }
    },
    [connectedPrinter]
  );

  const printTest = useCallback(
    async (shop) => {
      if (!connectedPrinter) {
        return { printed: false, reason: 'not_connected' };
      }
      setPrinting(true);
      try {
        return await printTestPage58mm(shop, connectedPrinter);
      } finally {
        setPrinting(false);
      }
    },
    [connectedPrinter]
  );

  const value = useMemo(
    () => ({
      connectedPrinter,
      isConnected: Boolean(connectedPrinter),
      pairedDevices,
      scanning,
      connecting,
      printing,
      nativeBluetoothSupported,
      refreshDevices,
      connectPrinter,
      connectRawBtBridge,
      disconnectPrinter,
      printReceipt,
      printTest,
    }),
    [
      connectedPrinter,
      pairedDevices,
      scanning,
      connecting,
      printing,
      nativeBluetoothSupported,
      refreshDevices,
      connectPrinter,
      connectRawBtBridge,
      disconnectPrinter,
      printReceipt,
      printTest,
    ]
  );

  return (
    <PrinterContext.Provider value={value}>{children}</PrinterContext.Provider>
  );
};

export const usePrinter = () => {
  const ctx = useContext(PrinterContext);
  if (!ctx) {
    throw new Error('usePrinter must be used within a PrinterProvider');
  }
  return ctx;
};
