// Points git at the repository's hooks (.githooks). Runs from `npm install` via `prepare`.
// Outside a git checkout (an extracted tarball) there is nothing to install.
import { execFileSync } from 'node:child_process';

try {
  execFileSync('git', ['rev-parse', '--git-dir'], { stdio: 'ignore' });
} catch {
  process.exit(0);
}
execFileSync('git', ['config', 'core.hooksPath', '.githooks']);
console.log('git hooks: core.hooksPath set to .githooks');
