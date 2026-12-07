// Eski sürümden (GitHub anahtarıyla çalışan) yükseltme: anahtarı siler, kayıtların GitHub sürüm bilgisini sıfırlar.
// Gönderilmemiş (dirty) sonuçlar olduğu gibi kalır ve ilk fırsatta Supabase'e gider.
export async function migrateLegacy(store) {
  if ((await store.get('token')) === undefined) return false;
  for (const key of await store.keys('file:')) {
    const rec = await store.get(key);
    if (rec) await store.set(key, { ...rec, sha: null });
  }
  await store.del('token');
  return true;
}
