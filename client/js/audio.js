let audioEnabled = true;
let audioCtx = null;

export function isAudioEnabled() {
  return audioEnabled;
}

export function toggleAudio() {
  audioEnabled = !audioEnabled;
  return audioEnabled;
}

export function playTone(freq = 520, duration = 0.12, type = 'sine', vol = 0.11) {
  if (!audioEnabled) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch (e) {}
}

export function playDealOfferSound() {
  playTone(587, 0.09, 'triangle', 0.12);
  setTimeout(() => playTone(880, 0.14, 'triangle', 0.12), 90);
}

export function playChatPing() {
  playTone(720, 0.06, 'sine', 0.06);
}

export function playVictoryFanfare() {
  [523, 659, 784, 1046].forEach((f, idx) => {
    setTimeout(() => playTone(f, 0.18, 'triangle', 0.14), idx * 110);
  });
}
