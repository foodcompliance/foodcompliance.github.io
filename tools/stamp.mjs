// Puts a fingerprint of each file behind its address (style.css?v=1a2b3c4d), so a browser never mixes a new page with files it kept from before.
// Run it after every change, before the commit:  node tools/stamp.mjs        Only look, change nothing:  node tools/stamp.mjs --check
import fs from 'fs'; import path from 'path'; import { createHash } from 'crypto'; import { fileURLToPath } from 'url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), look = process.argv.includes('--check'); let old = 0;
const read = f => fs.readFileSync(path.join(root, f), 'utf8'), mark = f => createHash('sha256').update(read(f).replace(/\r\n/g, '\n')).digest('hex').slice(0, 8);
const stamp = (file, pattern) => {
  const was = read(file), now = was.replace(pattern, (all, before, f, after) => before + f + '?v=' + mark(f) + after); if (now === was) return;
  old++; console.log((look ? 'old stamps in ' : 'stamped ') + file); if (!look) fs.writeFileSync(path.join(root, file), now);
};
stamp('reader.js', /(src: ')(vendor\/[\w.-]+\.js)(?:\?v=\w+)?(')/g); // first, because index.html carries the fingerprint of reader.js
stamp('index.html', /((?:src|href)=")((?:[\w-]+\/)*[\w.-]+\.(?:js|css|svg))(?:\?v=\w+)?(")/g);
if (!old) console.log('all stamps are right'); process.exit(look && old ? 1 : 0);
