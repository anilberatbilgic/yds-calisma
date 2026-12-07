// Kullanım: node tools/encrypt-token.mjs
// 1. satır: GitHub token'ı, 2. satır: arkadaşa verilecek parola.
// Çıktı: js/config.js içine konacak ENCRYPTED_TOKEN satırı. Token hiçbir dosyaya yazılmaz.
import readline from 'node:readline';
import { encryptToken, passwordProblem } from '../js/core/crypto.js';

const rl = readline.createInterface({ input: process.stdin, terminal: false });
const lines = [];
if (process.stdin.isTTY) console.error('Önce token, sonra parola yazıp her birinde Enter\'a basın:');
for await (const line of rl) {
  lines.push(line.trim());
  if (lines.length === 2) break;
}
rl.close();
const [token, password] = lines;
if (!token || !password) {
  console.error('Token ve parola gerekli.');
  process.exit(1);
}
const problem = passwordProblem(password);
if (problem) {
  console.error(problem);
  process.exit(1);
}
const blob = await encryptToken(token, password);
console.log(`export const ENCRYPTED_TOKEN = ${JSON.stringify(blob)};`);
