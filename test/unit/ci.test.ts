import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

type Step = { name?: string; run?: string; uses?: string; if?: string; env?: Record<string, string> };
type Job = { name?: string; needs?: string | string[]; environment?: string; steps: Step[]; permissions?: Record<string, string>; env?: Record<string, string> };
type Workflow = { on: Record<string, unknown>; permissions?: Record<string, string>; jobs: Record<string, Job> };
const load = (file: string) => parse(readFileSync('.github/workflows/' + file, 'utf8')) as Workflow;
const commands = (job: Job) => job.steps.map(s => s.run ?? '').join('\n');
const verify = load('verify.yml');
const release = load('release.yml');

describe('verification workflow', () => {
  it('runs on pull requests and on main with read-only permissions and one run per ref', () => {
    expect(Object.keys(verify.on)).toEqual(expect.arrayContaining(['pull_request', 'push', 'workflow_dispatch']));
    expect(verify.permissions).toEqual({ contents: 'read' });
    expect(JSON.stringify(verify)).not.toContain('pull_request_target');
  });
  it('covers tests, schema checks, security scans and Docker builds', () => {
    const all = Object.values(verify.jobs).map(commands).join('\n');
    const uses = Object.values(verify.jobs).flatMap(j => j.steps.map(s => s.uses ?? '')).join('\n');
    for (const needle of ['prisma validate', 'check-migrations', 'npm run check', 'npm run lint', 'npm audit', 'pip-audit', 'ruff check', 'gitleaks', 'docker compose up -d --build --wait', 'schema-drift.sh', 'test:coverage', 'pytest', 'test:browser', 'postman.mjs', 'docker compose config']) {
      expect(all, needle).toContain(needle);
    }
    expect(uses).toContain('aquasecurity/trivy-action');
    expect(uses).toContain('actions/upload-artifact');
  });
  it('validates the staging and production Compose overlays, not only the local one', () => {
    const all = commands(verify.jobs.static);
    expect(all).toContain('compose.production.yaml');
    expect(all).toContain('compose.staging.yaml');
  });
  it('only references scripts that exist in the repository', () => {
    const text = Object.values(verify.jobs).map(commands).join('\n') + commands(release.jobs.staging);
    const paths = [...text.matchAll(/(?:bash|node)\s+((?:ops|scripts)\/[\w./-]+)/g)].map(m => m[1]);
    expect(paths.length).toBeGreaterThan(3);
    for (const path of paths) expect(existsSync(path), path).toBe(true);
  });
  it('pins actions to a version and never echoes secrets', () => {
    for (const job of Object.values(verify.jobs)) for (const step of job.steps) {
      if (step.uses) expect(step.uses, step.uses).toMatch(/@(v?\d|\d)/);
      expect(step.run ?? '').not.toMatch(/echo .*secrets\./);
    }
  });
  it('scans for vulnerabilities and fails the build on them', () => {
    const scans = verify.jobs.verify.steps.filter(s => s.uses?.includes('trivy'));
    expect(scans).toHaveLength(2);
    for (const scan of scans) expect(scan).toMatchObject({ with: { 'exit-code': '1', severity: 'CRITICAL,HIGH' } });
  });
});
describe('release workflow', () => {
  it('only promotes an existing semantic-version tag whose commit already passed verification on main', () => {
    const script = commands(release.jobs['verified-commit']);
    expect(script).toContain('^v[0-9]+\\.[0-9]+\\.[0-9]+$');
    expect(script).toContain('merge-base --is-ancestor');
    expect(script).toContain('for workflow in verify.yml codeql.yml');
    expect(script).toContain('--workflow "$workflow" --branch main --event push --commit "$sha" --limit 1');
    expect(script).toContain('test "$result" = success');
    expect(script).toContain('test "$GITHUB_REF" = refs/heads/main');
    expect(release.on.push).toEqual({ tags: ['v*'] });
    expect(release.on).toHaveProperty('workflow_dispatch');
  });
  it('deploys to staging first and then production, each behind a named environment and the same verified commit', () => {
    expect(release.jobs.staging.needs).toBe('verified-commit');
    expect(release.jobs.staging.environment).toBe('staging');
    expect(release.jobs.production.needs).toEqual(['verified-commit', 'staging']);
    expect(release.jobs.production.environment).toBe('production');
    for (const name of ['staging', 'production']) {
      const job = release.jobs[name];
      expect(job.env?.DEPLOY_ENV).toBe(name);
      expect(JSON.stringify(job)).toContain('needs.verified-commit.outputs.commit');
      expect(commands(job)).toContain('ops/deploy-ci.sh');
    }
  });
  it('serializes releases and grants only read permissions', () => {
    expect((release as unknown as { concurrency: string }).concurrency).toBe('supplysphere-release');
    expect(release.permissions).toEqual({ contents: 'read', actions: 'read' });
  });
});
describe('static analysis and dependency updates', () => {
  it('runs CodeQL for both languages on pull requests, main and a schedule', () => {
    const codeql = parse(readFileSync('.github/workflows/codeql.yml', 'utf8')) as Workflow & { jobs: { analyze: { strategy: { matrix: { language: string[] } } } } };
    expect(codeql.jobs.analyze.strategy.matrix.language).toEqual(['javascript-typescript', 'python']);
    expect(Object.keys(codeql.on)).toEqual(expect.arrayContaining(['pull_request', 'push', 'schedule']));
  });
  it('updates npm, pip, Docker and GitHub Actions dependencies', () => {
    const config = parse(readFileSync('.github/dependabot.yml', 'utf8')) as { updates: { 'package-ecosystem': string }[] };
    expect(config.updates.map(u => u['package-ecosystem']).sort()).toEqual(['docker', 'github-actions', 'npm', 'pip']);
  });
});

describe.skipIf(process.platform === 'win32')('release gate execution with synthetic Git and GitHub responses', () => {
  const sha = 'a'.repeat(40);
  function gate(env: Record<string, string | undefined> = {}) {
    const dir = mkdtempSync(join(process.env.EXEC_TMP || tmpdir(), 'release-gate-'));
    try {
      const output = join(dir, 'output');
      const git = join(dir, 'git');
      const gh = join(dir, 'gh');
      writeFileSync(git, '#!/bin/sh\ncase "$1" in\nshow-ref) exit "${TAG_EXIT:-0}";;\nrev-parse) echo "${COMMIT_SHA}";;\nmerge-base) exit "${ANCESTOR_EXIT:-0}";;\n*) exit 42;;\nesac\n');
      writeFileSync(gh, '#!/bin/sh\ncase "$*" in\n*"--workflow verify.yml"*) echo "${VERIFY_RESULT}";;\n*"--workflow codeql.yml"*) echo "${CODEQL_RESULT}";;\n*) exit 42;;\nesac\n');
      chmodSync(git, 0o755); chmodSync(gh, 0o755);
      const r = spawnSync('bash', ['-c', commands(release.jobs['verified-commit'])], {
        encoding: 'utf8',
        env: { ...process.env, PATH: dir + ':' + process.env.PATH, COMMIT_SHA: sha,
          RELEASE_TAG: 'v1.2.3', GITHUB_EVENT_NAME: 'push', GITHUB_REF: 'refs/tags/v1.2.3',
          GITHUB_OUTPUT: output, VERIFY_RESULT: 'success', CODEQL_RESULT: 'success', ...env }
      });
      return { status: r.status, output: existsSync(output) ? readFileSync(output, 'utf8') : '' };
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }
  it('returns only the exact commit after both checks pass', () => {
    expect(gate()).toEqual({ status: 0, output: 'commit=' + sha + '\n' });
    expect(gate({ GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF: 'refs/heads/main' }).status).toBe(0);
  });
  it.each([
    { VERIFY_RESULT: 'failure' }, { CODEQL_RESULT: 'failure' }, { CODEQL_RESULT: '' },
    { ANCESTOR_EXIT: '1' }, { TAG_EXIT: '1' }, { RELEASE_TAG: 'invalid' },
    { GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF: 'refs/heads/unreviewed' }
  ])('fails closed without a deployable commit for %j', env => {
    const result = gate(env);
    expect(result.status).not.toBe(0);
    expect(result.output).toBe('');
  });
});
