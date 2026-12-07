// Güvenli mini biçimlendirme: önce HTML kaçışı, sonra **kalın**, *eğik*, ---- boşluk,
// boş satır = paragraf, tek satır sonu = <br>.

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function inline(s) {
  return s
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/-{4,}/g, '<span class="bosluk" aria-label="boşluk"></span>');
}

export function renderRichText(str) {
  if (!str) return '';
  return escapeHtml(String(str))
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${inline(p).replace(/\n/g, '<br>')}</p>`)
    .join('');
}
