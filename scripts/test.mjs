import {mkdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
const kind = process.argv[2];
if (!['unit', 'integration'].includes(kind)) throw new Error('Invalid test suite');
mkdirSync('reports', {recursive: true});
const result = spawnSync(process.execPath, ['--test', '--test-reporter=spec', '--test-reporter-destination=stdout', '--test-reporter=junit', `--test-reporter-destination=reports/${kind}.xml`, `tests/${kind}.test.mjs`], {stdio: 'inherit'});
process.exitCode = result.status ?? 1;
