import { spawnSync } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

export const DEFAULT_IGNORED_DIRECTORIES = ['node_modules', '.git', '.next', 'dist', 'coverage'];

const SKIP_DESCRIPTIONS = {
  'default-directory': 'the default ignored directory list',
  'nested-repository': 'a nested repository or worktree',
  'python-virtualenv': 'a Python virtualenv',
  'python-packages': 'a Python site-packages directory',
  'python-cache': 'a Python cache directory',
  'git-ignore': 'git ignore rules',
};

export const describeSkip = (reason) => SKIP_DESCRIPTIONS[reason];

function directorySkipReason(name, absolutePath) {
  if (DEFAULT_IGNORED_DIRECTORIES.includes(name)) return 'default-directory';
  if (name === 'site-packages') return 'python-packages';
  if (name === '__pycache__') return 'python-cache';
  const entries = readdirSync(absolutePath);
  if (entries.includes('.git')) return 'nested-repository';
  if (entries.includes('pyvenv.cfg')) return 'python-virtualenv';
  return null;
}

/** Git-ignored, untracked paths under `root`, or null when git ignore rules cannot apply to it. */
function readGitIgnored(root) {
  const env = { ...process.env };
  for (const name of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_COMMON_DIR', 'GIT_PREFIX']) delete env[name];
  const git = (args) => spawnSync('git', ['-c', 'core.fsmonitor=false', ...args], {
    cwd: root, env, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024,
  });

  // An ignored manifest directory would otherwise ignore everything it contains.
  if (git(['check-ignore', '-q', '.']).status === 0) return null;
  const listed = git(['ls-files', '-z', '--others', '--ignored', '--exclude-standard', '--directory']);
  if (listed.status !== 0) return null;
  const paths = listed.stdout.split('\0').filter(Boolean);
  if (paths.includes('./')) return null;
  return new Set(paths.map((path) => path.replace(/\/$/, '')));
}

function isFile(entry, absolutePath) {
  if (!entry.isSymbolicLink()) return true;
  try {
    return statSync(absolutePath).isFile();
  } catch {
    return false;
  }
}

/**
 * Every file under `root` that belongs to the repository, as `/`-separated paths relative to it.
 * Directory symlinks are not followed.
 */
export function walkRepository(root) {
  const ignored = readGitIgnored(root);
  const files = [];
  const structuralSkips = [];

  const visit = (parent) => {
    for (const entry of readdirSync(join(root, parent), { withFileTypes: true })) {
      const path = parent ? `${parent}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        const reason = directorySkipReason(entry.name, join(root, path));
        if (reason && reason !== 'default-directory') structuralSkips.push({ path, reason });
        if (!reason && !ignored?.has(path)) visit(path);
        continue;
      }
      if (!ignored?.has(path) && isFile(entry, join(root, path))) files.push(path);
    }
  };
  visit('');

  return { files, structuralSkips, gitIgnoreApplied: ignored !== null, ignored: ignored ?? new Set() };
}

/**
 * Files the walk skipped under `directory` or anywhere below it, as `{ path, reason }`.
 * Used to explain a manifest entry that matches no walked file.
 */
export function findSkippedFiles(root, directory, ignored) {
  const found = [];
  const visit = (parent, inherited) => {
    let entries;
    try {
      entries = readdirSync(join(root, parent), { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const path = parent ? `${parent}/${entry.name}` : entry.name;
      const reason = inherited
        ?? (ignored.has(path) ? 'git-ignore' : null);
      if (entry.isDirectory()) {
        visit(path, reason ?? directorySkipReason(entry.name, join(root, path)));
      } else if (reason) {
        found.push({ path, reason });
      }
    }
  };

  let inherited = null;
  const segments = directory.split('/').filter(Boolean);
  for (let index = 0; index < segments.length && !inherited; index += 1) {
    const path = segments.slice(0, index + 1).join('/');
    try {
      inherited = ignored.has(path) ? 'git-ignore' : directorySkipReason(segments[index], join(root, path));
    } catch {
      return found;
    }
  }
  visit(segments.join('/'), inherited);
  return found;
}
