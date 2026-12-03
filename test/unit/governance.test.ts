import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
// @ts-expect-error plain ES module script without type declarations
import { checkMigrations } from '../../scripts/check-migrations.mjs';

function sandbox(files: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), 'migrations-'));
  writeFileSync(join(dir, 'migration_lock.toml'), 'provider = "postgresql"\n');
  for (const [name, sql] of Object.entries(files)) { mkdirSync(join(dir, name)); writeFileSync(join(dir, name, 'migration.sql'), sql); }
  return dir;
}
const good = { '202612030001_initial': 'CREATE TABLE a(id int);', '202612030002_more': 'ALTER TABLE a ADD COLUMN b int;' };

describe('migration discipline', () => {
  it('accepts ordered, uniquely numbered migrations and the repository itself', () => {
    expect(checkMigrations({ dir: sandbox(good) }).problems).toEqual([]);
    const real = checkMigrations({});
    expect(real.problems).toEqual([]);
    expect(real.count).toBeGreaterThanOrEqual(6);
  });
  it.each([
    ['a badly named directory', { ...good, 'next-step': 'SELECT 1;' }, 'use <yyyymmddNNNN>'],
    ['a duplicate sequence number', { ...good, '202612030002_again': 'SELECT 1;' }, 'strictly increase'],
    ['an empty migration', { ...good, '202612030003_empty': '  \n' }, 'empty migration'],
    ['an unreviewed destructive statement', { ...good, '202612030003_drop': 'DROP TABLE a;' }, 'reviewed-destructive']
  ])('rejects %s', (_name, files, message) => {
    expect(checkMigrations({ dir: sandbox(files) }).problems.join('\n')).toContain(message);
  });
  it('allows a destructive change that carries a review marker', () => {
    expect(checkMigrations({ dir: sandbox({ ...good, '202612030003_drop': '-- reviewed-destructive\nDROP TABLE a;' }) }).problems).toEqual([]);
  });
  it('rejects a lock file for another database', () => {
    const dir = sandbox(good);
    writeFileSync(join(dir, 'migration_lock.toml'), 'provider = "mysql"\n');
    expect(checkMigrations({ dir }).problems).toContain('migration_lock.toml must name postgresql');
  });
  it('rejects edits to merged migrations but allows new ones', () => {
    const dir = sandbox(good);
    const diff = () => 'M\t' + dir + '/202612030001_initial/migration.sql\nA\t' + dir + '/202612030002_more/migration.sql\n';
    const result = checkMigrations({ dir, base: 'origin/main', diff }).problems;
    expect(result).toHaveLength(1);
    expect(result[0]).toContain('merged migrations are immutable');
    expect(checkMigrations({ dir, base: 'origin/main', diff: () => 'A\t' + dir + '/202612030002_more/migration.sql\n' }).problems).toEqual([]);
  });
});
describe('code ownership and branch rules', () => {
  const owners = readFileSync('.github/CODEOWNERS', 'utf8').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#')).map(l => l.split(/\s+/));
  it('maps every domain-critical path to an owner and points only at paths that exist', () => {
    const covered = (path: string) => owners.some(([pattern]) => pattern === '*' || path === pattern.replace(/^\//, '') || path.startsWith(pattern.replace(/^\//, '')));
    for (const critical of ['api/procurement.ts', 'api/production.ts', 'api/rules.ts', 'api/core.ts', 'api/auth.ts', 'api/limits.ts', 'api/integrations.ts', 'prisma/schema.prisma', 'ops/deploy-host.sh', '.github/workflows/release.yml', 'Dockerfile', 'compose.yaml']) {
      expect(covered(critical), critical).toBe(true);
    }
    for (const [pattern, ...who] of owners) {
      expect(who.length, pattern).toBeGreaterThan(0);
      if (pattern === '*') continue;
      const path = pattern.replace(/^\//, '');
      if (path.includes('*')) {
        const [head, tail = ''] = path.split('*');
        expect(readdirSync('.').some(entry => entry.startsWith(head) && entry.endsWith(tail)), pattern + ' matches nothing').toBe(true);
      } else expect(existsSync(path), pattern + ' does not exist').toBe(true);
    }
  });
  const main = JSON.parse(readFileSync('.github/rulesets/main.json', 'utf8'));
  const rule = (type: string) => main.rules.find((r: { type: string }) => r.type === type);
  it('the branch ruleset blocks force pushes and deletion and requires independent, code-owner review', () => {
    expect(main.enforcement).toBe('active');
    expect(main.bypass_actors).toEqual([]);
    expect(rule('deletion')).toBeDefined();
    expect(rule('non_fast_forward')).toBeDefined();
    expect(rule('pull_request').parameters).toMatchObject({ required_approving_review_count: 1, require_code_owner_review: true, require_last_push_approval: true, dismiss_stale_reviews_on_push: true, required_review_thread_resolution: true });
  });
  it('required status checks are exactly the CI job names, so the ruleset cannot drift from the workflow', () => {
    const workflow = parse(readFileSync('.github/workflows/verify.yml', 'utf8')) as { jobs: Record<string, { name: string }> };
    const jobNames = Object.values(workflow.jobs).map(j => j.name).sort();
    const required = rule('required_status_checks').parameters.required_status_checks.map((c: { context: string }) => c.context).sort();
    expect(required).toEqual(jobNames);
    expect(rule('required_status_checks').parameters.strict_required_status_checks_policy).toBe(true);
  });
  it('release tags are immutable', () => {
    const tags = JSON.parse(readFileSync('.github/rulesets/release-tags.json', 'utf8'));
    expect(tags.target).toBe('tag');
    expect(tags.rules.map((r: { type: string }) => r.type).sort()).toEqual(['deletion', 'non_fast_forward', 'update']);
  });
});
