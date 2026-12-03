// Migration discipline: ordered, uniquely numbered, never edited after merge.
// Usage: node scripts/check-migrations.mjs [baseRef]   (baseRef, for example origin/main, enables the immutability check)
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const defaultDiff = (base, dir) => execFileSync('git', ['diff', '--name-status', base + '...HEAD', '--', dir], { encoding: 'utf8' });

/** Returns a list of problems (empty when the migrations are acceptable). `diff` is injectable for tests. */
export function checkMigrations({ dir = 'prisma/migrations', base, diff = defaultDiff } = {}) {
  const names = readdirSync(dir).filter(n => statSync(dir + '/' + n).isDirectory()).sort();
  const problems = [];
  let previous = '';
  for (const name of names) {
    if (!/^\d{12}_[a-z0-9_]+$/.test(name)) problems.push(name + ': use <yyyymmddNNNN>_<snake_case_description>');
    if (name.slice(0, 12) <= previous.slice(0, 12)) problems.push(name + ': sequence must strictly increase (previous ' + previous + ')');
    previous = name;
    const sql = readFileSync(dir + '/' + name + '/migration.sql', 'utf8');
    if (!sql.trim()) problems.push(name + ': empty migration');
    if (/\bDROP\s+(TABLE|COLUMN)\b/i.test(sql) && !/-- reviewed-destructive/i.test(sql)) problems.push(name + ': destructive statement needs a "-- reviewed-destructive" comment and review');
  }
  if (!/provider\s*=\s*"postgresql"/.test(readFileSync(dir + '/migration_lock.toml', 'utf8'))) problems.push('migration_lock.toml must name postgresql');
  if (base) {
    for (const line of diff(base, dir).split('\n').filter(Boolean)) {
      const [status, file] = line.split('\t');
      if (status !== 'A' && file.endsWith('migration.sql')) problems.push(file + ': an existing migration was ' + status + ' (merged migrations are immutable; add a new one)');
    }
  }
  return { problems, count: names.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const base = process.argv[2] || undefined;
  const { problems, count } = checkMigrations({ base });
  if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
  console.log('Migrations OK: ' + count + ' ordered, unique' + (base ? ', none edited since ' + base : ''));
}
