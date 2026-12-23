import {readdirSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
let bad = false;
for (const dir of ['src', 'scripts', 'tests', 'vendor/policy']) {
  for (const name of readdirSync(dir).filter(name => name.endsWith('.mjs'))) {
    const file = join(dir, name);
    const result = spawnSync(process.execPath, ['--check', file], {stdio: 'inherit'});
    if (result.status !== 0 || !readFileSync(file, 'utf8').endsWith('\n')) { console.error(`Lint failed: ${file}`); bad = true; }
  }
}
if (bad) process.exitCode = 1;
else console.log('Syntax and final-newline checks passed');
