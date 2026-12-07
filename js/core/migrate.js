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

// Aynı telefonda başka bir hesapla giriş yapılırsa önceki hesabın kayıtları (içerik, sonuçlar, deneme taslakları) silinir;
// yoksa yeni hesaba yüklenirlerdi. İlk çalışmada yalnızca sahip yazılır. true = temizlik yapıldı.
export async function claimDevice(store, userId) {
  const owner = await store.get('sahip');
  if (owner === userId) return false;
  let cleared = false;
  if (owner !== undefined) {
    for (const prefix of ['file:', 'taslak:']) for (const key of await store.keys(prefix)) await store.del(key);
    cleared = true;
  }
  await store.set('sahip', userId);
  return cleared;
}
