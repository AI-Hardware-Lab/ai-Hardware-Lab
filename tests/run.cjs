'use strict';
// Run the same network-free checks with or without npm, on Windows and POSIX.
const {readdirSync} = require('node:fs');
const {spawnSync} = require('node:child_process');
const path = require('node:path');
const cwd = path.resolve(__dirname, '..');

function run(...args) {
  const result = spawnSync(process.execPath, args, {cwd, stdio: 'inherit'});
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
function testsIn(dir) {
  return readdirSync(path.join(cwd, dir)).filter(name => name.endsWith('.test.cjs'))
    .sort().map(name => path.join(dir, name));
}

run('build.cjs');
run('sirius/tests/example.cjs');
run('tests/sync.cjs', '40', '40');
run('--test', ...['analysis', 'devices', 'engine', 'mos'].map(name => 'sim/tests/' + name + '.test.js'),
  ...testsIn('tests'), ...testsIn('sirius/tests'));
