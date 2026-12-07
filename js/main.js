// Ekranları kaydeder ve uygulamayı başlatır.
import { start, screens } from './app.js';
import { initTheme } from './ui/theme.js';
import { calendarScreen } from './ui/calendar.js';
import { dayScreen } from './ui/day.js';
import { exerciseListScreen, exerciseScreen } from './ui/exercise.js';
import { examListScreen, examScreen } from './ui/exam.js';
import { errorBookScreen } from './ui/errorbook.js';
import { dictionaryScreen } from './ui/dictionary.js';

screens.takvim = calendarScreen;
screens.gun = dayScreen;
screens.alistirmalar = exerciseListScreen;
screens.alistirma = exerciseScreen;
screens.denemeler = examListScreen;
screens.deneme = examScreen;
screens.hatalar = errorBookScreen;
screens.sozluk = dictionaryScreen;

initTheme(document.getElementById('tema'));
start();
