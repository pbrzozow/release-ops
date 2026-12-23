import {digestTree} from './lib.mjs';
console.log(await digestTree(process.argv[2] || 'dist'));
