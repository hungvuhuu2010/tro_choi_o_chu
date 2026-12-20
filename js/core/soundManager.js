export function createSoundManager() {
  const customUrls = {
    select: null,
    correct: null,
    wrong: null
  };
  let audioCtx = null;

  function getAudioContext() {
    if (typeof window === 'undefined') return null;
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        audioCtx = new AudioContextClass();
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function revokeChannelUrl(type) {
    if (customUrls[type]) {
      URL.revokeObjectURL(customUrls[type]);
      customUrls[type] = null;
    }
  }

  function setSoundFile(type, file) {
    if (!Object.prototype.hasOwnProperty.call(customUrls, type)) return;
    revokeChannelUrl(type);
    if (file) {
      customUrls[type] = URL.createObjectURL(file);
    }
  }

  function playTone(ctx, { type = 'sine', freqStart, freqEnd, delay = 0, duration = 0.15, gainPeak = 0.15 }) {
    const startTime = ctx.currentTime + delay;
    const endTime = startTime + duration;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, startTime);
    if (typeof freqEnd === 'number') {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), endTime);
    }

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(gainPeak, startTime + Math.min(0.02, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, endTime);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(endTime + 0.02);
  }

  function playSynth(type) {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (type === 'select') {
      playTone(ctx, {
        type: 'sine',
        freqStart: 540,
        freqEnd: 780,
        duration: 0.13,
        gainPeak: 0.14
      });
    } else if (type === 'correct') {
      playTone(ctx, { type: 'triangle', freqStart: 523.25, delay: 0.0, duration: 0.12, gainPeak: 0.16 });
      playTone(ctx, { type: 'triangle', freqStart: 659.25, delay: 0.1, duration: 0.12, gainPeak: 0.16 });
      playTone(ctx, { type: 'triangle', freqStart: 783.99, delay: 0.2, duration: 0.22, gainPeak: 0.18 });
    } else if (type === 'wrong') {
      playTone(ctx, { type: 'sawtooth', freqStart: 230, freqEnd: 145, delay: 0.0, duration: 0.18, gainPeak: 0.13 });
      playTone(ctx, { type: 'sawtooth', freqStart: 175, freqEnd: 115, delay: 0.17, duration: 0.22, gainPeak: 0.13 });
    }
  }

  function play(type) {
    const url = customUrls[type];
    if (url) {
      const audio = new Audio(url);
      audio.play().catch(() => playSynth(type));
      return;
    }
    playSynth(type);
  }

  function dispose() {
    Object.keys(customUrls).forEach((type) => revokeChannelUrl(type));
    if (audioCtx && typeof audioCtx.close === 'function') {
      audioCtx.close().catch(() => {});
      audioCtx = null;
    }
  }

  return {
    setSoundFile,
    play,
    dispose
  };
}