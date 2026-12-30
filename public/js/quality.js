export const QUALITY_PRESETS = {
  low: {
    pixelRatio: 0.85, shadows: false, shadowMapSize: 512, bloom: false, motionBlur: false,
    fogFar: 260, trees: 90, poles: 40, buildings: 90, envIntensity: 0.7, rain: false, antialias: false
  },
  medium: {
    pixelRatio: 1, shadows: true, shadowMapSize: 1024, bloom: true, motionBlur: false,
    fogFar: 380, trees: 160, poles: 70, buildings: 140, envIntensity: 0.9, rain: true, antialias: true
  },
  high: {
    pixelRatio: 1.4, shadows: true, shadowMapSize: 2048, bloom: true, motionBlur: true,
    fogFar: 520, trees: 240, poles: 100, buildings: 200, envIntensity: 1.05, rain: true, antialias: true
  },
  ultra: {
    pixelRatio: 2, shadows: true, shadowMapSize: 2048, bloom: true, motionBlur: true,
    fogFar: 700, trees: 320, poles: 140, buildings: 260, envIntensity: 1.15, rain: true, antialias: true
  }
};

export function detectQuality() {
  const mem = navigator.deviceMemory || 4;
  const cores = navigator.hardwareConcurrency || 4;
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  if (isMobile && (cores <= 4 || mem <= 3)) return 'low';
  if (isMobile) return 'medium';
  if (cores >= 8 && mem >= 8) return 'high';
  return 'medium';
}

export function loadSettings() {
  const defaults = {
    quality: detectQuality(),
    lang: 'ar',
    camera: 'chase',
    sound: true,
    tilt: false,
    weather: 'day',
    autoQuality: true,
    name: '',
    carId: 'supercar',
    color: '#c92a2a'
  };
  try {
    const raw = localStorage.getItem('seba2.settings');
    if (!raw) return defaults;
    return { ...defaults, ...JSON.parse(raw) };
  } catch (err) {
    return defaults;
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem('seba2.settings', JSON.stringify(settings));
  } catch (err) {
    /* storage unavailable */
  }
}
