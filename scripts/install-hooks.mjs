// Runs after `npm install`. Points git at .githooks/ so the pre-commit check is always on.
import { execFileSync } from 'node:child_process';

try {
  execFileSync('git', ['config', 'core.hooksPath', '.githooks'], { stdio: 'ignore' });
} catch {
  console.warn('Not a git checkout, so the pre-commit hook was not installed.');
}
