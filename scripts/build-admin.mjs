// Runs in CI only. Encrypts the private links with ADMIN_LOGIN and writes admin.json
// into the output directory. The plaintext links and password never reach the repo or the site.
import { pbkdf2Sync, randomBytes, createCipheriv } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const outDir = process.argv[2] || '.';
const { ADMIN_LOGIN, HOME_SERVER_URL, HOME_VPN_URL } = process.env;

if (!ADMIN_LOGIN || (!HOME_SERVER_URL && !HOME_VPN_URL)) {
  console.warn('ADMIN_LOGIN or link secrets missing; skipping admin.json (modal will reject all passwords).');
  process.exit(0);
}

const links = [];
if (HOME_SERVER_URL) links.push({ label: 'Home server', url: HOME_SERVER_URL.trim() });
if (HOME_VPN_URL) links.push({ label: 'Home VPN', url: HOME_VPN_URL.trim() });

const ITER = 600000;
const salt = randomBytes(16);
const iv = randomBytes(12);
const key = pbkdf2Sync(ADMIN_LOGIN, salt, ITER, 32, 'sha256');
const cipher = createCipheriv('aes-256-gcm', key, iv);
const ct = Buffer.concat([cipher.update(JSON.stringify(links), 'utf8'), cipher.final(), cipher.getAuthTag()]);

writeFileSync(join(outDir, 'admin.json'), JSON.stringify({
  v: 1, i: ITER,
  s: salt.toString('base64'), n: iv.toString('base64'), c: ct.toString('base64'),
}));
console.log('admin.json written (' + links.length + ' links).');
