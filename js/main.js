// Ekranları kaydeder ve uygulamayı başlatır.
import { start, screens } from './app.js';
import { applySavedTheme } from './ui/theme.js';
import { icon } from './ui/icons.js';
import { calendarScreen } from './ui/calendar.js';
import { dayScreen } from './ui/day.js';
import { exerciseScreen } from './ui/exercise.js';
import { examScreen } from './ui/exam.js';
import { todayScreen } from './ui/today.js';
import { studyScreen } from './ui/study.js';
import { progressScreen } from './ui/progress-screen.js';
import { settingsScreen } from './ui/settings.js';
import { errorBookScreen } from './ui/errorbook.js';
import { dictionaryScreen } from './ui/dictionary.js';

screens.bugun = todayScreen;
screens.takvim = calendarScreen;
screens.gun = dayScreen;
screens.calis = studyScreen;
screens.alistirma = exerciseScreen;
screens.deneme = examScreen;
screens.ilerleme = progressScreen;
screens.hatalar = errorBookScreen;
screens.sozluk = dictionaryScreen;
screens.ayarlar = settingsScreen;

applySavedTheme();
for (const el of document.querySelectorAll('[data-simge]')) el.innerHTML = icon(el.dataset.simge);
start();
