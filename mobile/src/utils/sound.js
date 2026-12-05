import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';

const BEEP_SOURCE = require('../../assets/sounds/beep.wav');

let audioModeConfigured = false;
let beepPlayer = null;

const ensureAudioReady = async () => {
  if (!audioModeConfigured) {
    audioModeConfigured = true;
    try {
      await setAudioModeAsync({
        playsInSilentMode: true,
        interruptionMode: 'mixWithOthers',
      });
    } catch {
      // Non-fatal on platforms/browsers that ignore audio mode flags
    }
  }

  if (!beepPlayer) {
    beepPlayer = createAudioPlayer(BEEP_SOURCE);
  }

  return beepPlayer;
};

export const preloadScanBeep = () => {
  ensureAudioReady().catch(() => {});
};

export const playScanBeep = async () => {
  try {
    const player = await ensureAudioReady();
    if (!player) return;
    try {
      await player.seekTo(0);
    } catch {
      // Fresh player may already be positioned at 0
    }
    player.play();
  } catch {
    // Audio feedback is best-effort and must never interrupt scanning
  }
};
