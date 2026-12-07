// Sesli okuma (telefonun kendi İngilizce sesiyle). Desteklenmiyorsa düğme hiç gösterilmez.
export function canSpeak() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance === 'function';
}

let voice = null;
function pickVoice() {
  if (voice) return voice;
  const list = window.speechSynthesis.getVoices();
  voice = list.find((v) => v.lang === 'en-US' && /Samantha|Alex|Google US/i.test(v.name))
    || list.find((v) => v.lang === 'en-US')
    || list.find((v) => v.lang?.startsWith('en'))
    || null;
  return voice;
}

export function speak(text) {
  if (!canSpeak() || !text) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-US';
  u.rate = 0.92;
  const v = pickVoice();
  if (v) u.voice = v;
  synth.speak(u);
}
