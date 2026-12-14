import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
const root = fileURLToPath(new URL('../', import.meta.url));
const path = name => resolve(root, name);
const read = name => readFileSync(path(name), 'utf8');
const checkOnly = process.argv.includes('--check');
const { version } = JSON.parse(read('package.json'));
const versionPattern = /^\d+\.\d+\.\d+$/;
if (!versionPattern.test(version)) throw new Error('Neplatná verze v package.json.');
const expected = `Alpha ${version}\n`;
const raw = read('changelog_web.txt');
const changelog = raw.replace(/\r\n/g, '\n');
if (changelog.startsWith('\uFEFF') || changelog.includes('\r')) throw new Error('Changelog musí být UTF-8 bez BOM, s LF.');
const blocks = changelog.replace(/\n+$/, '').split('\n\n');
const seen = new Set();
const compare = (a,b) => {const x=a.split('.').map(Number), y=b.split('.').map(Number); return (x[0]-y[0]) || (x[1]-y[1]) || (x[2]-y[2]);};
let previous;
for (const [i, block] of blocks.entries()) {
  const [header, ...notes] = block.split('\n');
  if (!versionPattern.test(header) || !notes.length || notes.some(line => !/^- \S.*$/.test(line))) throw new Error(`Neplatný blok ${i+1}: očekávám holé číslo verze a neprázdné body začínající '- '. Bloky odděl prázdným řádkem.`);
  if (i===0 && header !== version) throw new Error(`První blok musí začínat ${version}, nikoli ${header}.`);
  if (seen.has(header) || (previous && compare(previous,header)<=0)) throw new Error(`Duplicitní nebo nesprávně seřazená verze: ${header}.`);
  seen.add(header); previous=header;
}
const canonical = blocks.join('\n\n')+'\n';
for (const [name, content] of [['version.txt', expected], ['changelog_web.txt', canonical], ['public/version.txt', expected], ['public/changelog_web.txt', canonical]]) {
  if (checkOnly) {
    if (read(name).replace(/\r\n/g, '\n') !== content) throw new Error(`${name} není synchronizovaný. Spusť npm run sync:release.`);
  } else {
    writeFileSync(path(name), content, 'utf8');
  }
}
console.log(`OK: Alpha ${version}, formát webového changelogu a veřejné kopie souhlasí.`);
