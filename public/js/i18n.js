const STRINGS = {
  en: {
    appTitle: 'Shaware3 Masr',
    appTagline: 'لعبة شوارع مصر — سواقة وحركة وشغل',
    playOnline: 'Play Online',
    garage: 'Garage',
    settings: 'Settings',
    quickMatch: 'Quick Match',
    createRoom: 'Create Room',
    joinRoom: 'Join Room',
    back: 'Back',
    roomCode: 'Room code',
    enterCode: 'Enter room code',
    players: 'Players',
    ready: 'Ready',
    notReady: 'Not ready',
    startRace: 'Start Race',
    leave: 'Leave',
    lobby: 'Lobby',
    map: 'Map',
    laps: 'Laps',
    city: 'Modern City',
    circuit: 'Race Circuit',
    mountain: 'Mountain Road',
    selectCar: 'Select car',
    selected: 'Selected',
    color: 'Color',
    speed: 'Speed',
    accel: 'Acceleration',
    handling: 'Handling',
    braking: 'Braking',
    engine: 'Engine',
    mass: 'Weight',
    topSpeed: 'Top speed',
    drive: 'Test drive',
    loading: 'Loading',
    pressToStart: 'Tap to start',
    position: 'Position',
    lap: 'Lap',
    time: 'Time',
    results: 'Results',
    bestLap: 'Best lap',
    totalTime: 'Total time',
    autoQuality: 'Automatic quality',
    winner: 'Winner',
    you: 'You',
    disconnected: 'Connection lost. Reconnecting...',
    reconnected: 'Reconnected',
    namePlaceholder: 'Your name',
    playerName: 'Player name',
    quality: 'Graphics quality',
    low: 'Low',
    medium: 'Medium',
    high: 'High',
    ultra: 'Ultra',
    language: 'Language',
    camera: 'Camera',
    sound: 'Sound',
    tiltSteer: 'Tilt to steer',
    on: 'On',
    off: 'Off',
    roomNotFound: 'Room not found',
    roomFull: 'Room is full',
    cameraChase: 'Chase',
    cameraHood: 'Hood',
    cameraCockpit: 'Cockpit',
    cameraCinematic: 'Cinematic',
    gear: 'Gear',
    kmh: 'km/h',
    backToLobby: 'Back to lobby',
    waitingForHost: 'Waiting for the host to start',
    hostOnly: 'Only the host can start the race',
    single: 'Drive solo',
    connected: 'Online',
    offline: 'Offline',
    weather: 'Time of day',
    day: 'Day',
    night: 'Night',
    rain: 'Rain',
    mapMountainDesc: 'Climbing switchbacks, bumps and guard rails.',
    mapCityDesc: 'Downtown grid, bridges and neon at night.',
    mapCircuitDesc: 'Closed circuit with wide corners and long straights.'
  },
  ar: {
    appTitle: 'شوارع مصر',
    appTagline: 'سواقة وحركة وشغل في شوارع مصر',
    playOnline: 'العب أونلاين',
    garage: 'الجراج',
    settings: 'الإعدادات',
    quickMatch: 'لعب سريع',
    createRoom: 'اعمل غرفة',
    joinRoom: 'ادخل غرفة',
    back: 'رجوع',
    roomCode: 'كود الغرفة',
    enterCode: 'اكتب كود الغرفة',
    players: 'اللاعبين',
    ready: 'جاهز',
    notReady: 'مش جاهز',
    startRace: 'ابدأ السباق',
    leave: 'خروج',
    lobby: 'غرفة الانتظار',
    map: 'الخريطة',
    laps: 'اللفات',
    city: 'مدينة حديثة',
    circuit: 'حلبة سباق',
    mountain: 'طريق جبلي',
    selectCar: 'اختر العربية',
    selected: 'مختارة',
    color: 'اللون',
    speed: 'السرعة',
    accel: 'التسارع',
    handling: 'التحكم',
    braking: 'الفرامل',
    engine: 'المحرك',
    mass: 'الوزن',
    topSpeed: 'أقصى سرعة',
    drive: 'جرّب السواقة',
    loading: 'جاري التحميل',
    pressToStart: 'اضغط للبدء',
    position: 'المركز',
    lap: 'اللفة',
    time: 'الوقت',
    results: 'النتائج',
    bestLap: 'أفضل لفة',
    totalTime: 'الوقت الكلي',
    autoQuality: 'جودة تلقائية',
    winner: 'الفائز',
    you: 'أنت',
    disconnected: 'الاتصال انقطع. جاري إعادة الاتصال...',
    reconnected: 'تم إعادة الاتصال',
    namePlaceholder: 'اسمك',
    playerName: 'اسم اللاعب',
    quality: 'جودة الجرافيك',
    low: 'منخفضة',
    medium: 'متوسطة',
    high: 'عالية',
    ultra: 'فائقة',
    language: 'اللغة',
    camera: 'الكاميرا',
    sound: 'الصوت',
    tiltSteer: 'توجيه بإمالة الموبايل',
    on: 'مفتوح',
    off: 'مقفول',
    roomNotFound: 'الغرفة غير موجودة',
    roomFull: 'الغرفة مليانة',
    cameraChase: 'خلفية',
    cameraHood: 'الكبوت',
    cameraCockpit: 'داخل العربية',
    cameraCinematic: 'سينمائية',
    gear: 'الغيار',
    kmh: 'كم/س',
    backToLobby: 'ارجع للغرفة',
    waitingForHost: 'مستني صاحب الغرفة يبدأ',
    hostOnly: 'صاحب الغرفة بس هو اللي يبدأ',
    single: 'سواقة لوحدك',
    connected: 'متصل',
    offline: 'غير متصل',
    weather: 'وقت اليوم',
    day: 'نهار',
    night: 'ليل',
    rain: 'مطر',
    mapMountainDesc: 'منحنيات صاعدة ومطبات وحواجز على الطريق.',
    mapCityDesc: 'شوارع وسط البلد والكوبري والنيون بالليل.',
    mapCircuitDesc: 'حلبة مقفولة بمنحنيات واسعة وطرق مستقيمة.'
  }
};

let lang = 'ar';

export function setLang(next) {
  lang = next === 'en' ? 'en' : 'ar';
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.body.classList.toggle('rtl', lang === 'ar');
  return lang;
}

export function getLang() {
  return lang;
}

export function t(key) {
  const table = STRINGS[lang] || STRINGS.ar;
  return table[key] || STRINGS.en[key] || key;
}

export function localized(obj) {
  if (!obj) return '';
  return obj[lang] || obj.en || '';
}

export function applyStaticText(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    const value = t(key);
    if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') el.placeholder = value;
    else el.textContent = value;
  });
}
