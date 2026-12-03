import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import {
  AGENTS, EFFORTS, LIMITS, MODELS, PLUGIN_ROOT, PROFILES, REVIEW_LOCAL, REVIEW_SECURITY,
  loadDefaults, main, parseValue, resolve, setPath, unsetPath, validate,
} from './sdd-config.mjs';

function sandbox() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'sdd-config-'));
  const home = path.join(base, 'home');
  const repo = path.join(base, 'repo');
  fs.mkdirSync(home);
  fs.mkdirSync(repo);
  let output = '';
  const io = {
    cwd: repo,
    env: { CLAUDE_CONFIG_DIR: home },
    stdin: { isTTY: false },
    stdout: null,
    out: (text) => { output += text; },
  };
  return {
    io,
    userFile: path.join(home, 'sdd.json'),
    projectFile: path.join(repo, '.claude', 'sdd.json'),
    output: () => output,
    run: (...argv) => main(argv, io),
    read: (file) => JSON.parse(fs.readFileSync(file, 'utf8')),
  };
}

test('plugin defaults are valid and cover every agent', () => {
  const defaults = loadDefaults();
  assert.deepEqual(validate(defaults).errors, []);
  assert.deepEqual(Object.keys(defaults.models).sort(), [...AGENTS].sort());
});

test('schema enums match the validator constants', () => {
  const schema = JSON.parse(fs.readFileSync(path.join(PLUGIN_ROOT, 'sdd.schema.json'), 'utf8'));
  assert.deepEqual(schema.$defs.agent.enum, AGENTS);
  assert.deepEqual(schema.$defs.model.enum, MODELS);
  assert.deepEqual(schema.$defs.effort.enum, EFFORTS);
  assert.deepEqual(schema.properties.profile.enum, PROFILES);
  assert.deepEqual(schema.properties.review.properties.local.enum, REVIEW_LOCAL);
  assert.deepEqual(schema.properties.review.properties.security.enum, REVIEW_SECURITY);
  for (const [key, [min, max]] of Object.entries(LIMITS)) {
    const prop = schema.properties.limits.properties[key];
    assert.deepEqual([prop.minimum, prop.maximum], [min, max], key);
  }
});

test('validate checks the turnLimitRetries range', () => {
  assert.deepEqual(validate({ limits: { turnLimitRetries: 0 } }).errors, []);
  assert.equal(validate({ limits: { turnLimitRetries: 4 } }).errors.length, 1);
});

test('every agent file has a default model in defaults.json', () => {
  const files = fs.readdirSync(path.join(PLUGIN_ROOT, 'agents')).map((f) => f.replace(/\.md$/, ''));
  assert.deepEqual(files.sort(), [...AGENTS].sort());
});

test('validate rejects bad values and required agents', () => {
  const { errors } = validate({
    profile: 'huge',
    models: { implementer: 'gpt', ghost: 'opus' },
    disabled: ['verifier', 'nobody'],
    review: { local: 'paranoid' },
    limits: { verifyCycles: 0 },
    teaching: 'yes',
  });
  assert.equal(errors.length, 8);
});

test('validate warns on unknown top-level keys but does not fail', () => {
  const { errors, warnings } = validate({ custom: 1 });
  assert.deepEqual(errors, []);
  assert.equal(warnings.length, 1);
});

test('resolve: project beats user beats default, leaf by leaf, with sources', () => {
  const { value, source } = resolve([
    { name: 'default', config: { models: { explorer: 'haiku', implementer: 'sonnet' }, disabled: [] } },
    { name: 'user', config: { models: { implementer: 'opus' }, disabled: ['reviewer'] } },
    { name: 'project', config: { models: { explorer: 'sonnet' } } },
  ]);
  assert.deepEqual(value.models, { explorer: 'sonnet', implementer: 'opus' });
  assert.equal(source['models.explorer'], 'project');
  assert.equal(source['models.implementer'], 'user');
  assert.deepEqual(value.disabled, ['reviewer']);
  assert.equal(source.disabled, 'user');
});

test('resolve: a project can re-enable everything with an empty disabled list', () => {
  const { value } = resolve([
    { name: 'user', config: { disabled: ['reviewer'] } },
    { name: 'project', config: { disabled: [] } },
  ]);
  assert.deepEqual(value.disabled, []);
});

test('setPath / unsetPath prune empty parents', () => {
  const obj = setPath({}, 'models.explorer', 'opus');
  assert.deepEqual(obj, { models: { explorer: 'opus' } });
  assert.deepEqual(unsetPath(obj, 'models.explorer'), {});
});

test('parseValue converts by key', () => {
  assert.equal(parseValue('teaching', 'off'), false);
  assert.equal(parseValue('limits.verifyCycles', '2'), 2);
  assert.deepEqual(parseValue('disabled', 'reviewer, archivist'), ['reviewer', 'archivist']);
  assert.throws(() => parseValue('limits.verifyCycles', 'two'));
});

test('cli set writes the chosen scope and preserves unknown keys', async () => {
  const s = sandbox();
  fs.writeFileSync(s.userFile, JSON.stringify({ custom: 'keep' }));
  assert.equal(await s.run('set', 'models.implementer', 'opus'), 0);
  assert.deepEqual(s.read(s.userFile), { custom: 'keep', models: { implementer: 'opus' } });

  assert.equal(await s.run('set', 'review.local', 'light', '--scope', 'project'), 0);
  assert.deepEqual(s.read(s.projectFile), { review: { local: 'light' } });
});

test('cli refuses invalid values and leaves the file untouched', async () => {
  const s = sandbox();
  await assert.rejects(s.run('set', 'models.implementer', 'gpt-4'), /must be one of/);
  await assert.rejects(s.run('disable', 'verifier'), /required/);
  assert.equal(fs.existsSync(s.userFile), false);
});

test('cli disable / enable and get report the source', async () => {
  const s = sandbox();
  await s.run('disable', 'reviewer');
  await s.run('disable', 'archivist');
  await s.run('enable', 'archivist');
  assert.deepEqual(s.read(s.userFile).disabled, ['reviewer']);
  await s.run('get', 'disabled');
  assert.match(s.output(), /\["reviewer"\]\s+\(user\)/);
});

test('cli refuses to write through a symlink', async () => {
  const s = sandbox();
  const target = path.join(path.dirname(s.userFile), 'elsewhere.json');
  fs.writeFileSync(target, '{}');
  fs.symlinkSync(target, s.userFile);
  await assert.rejects(s.run('set', 'profile', 'small'), /symlink/);
  assert.equal(fs.readFileSync(target, 'utf8'), '{}');
});

test('cli validate flags a broken file', async () => {
  const s = sandbox();
  fs.writeFileSync(s.userFile, '{"profile": "huge"}');
  assert.equal(await s.run('validate'), 1);
  assert.match(s.output(), /INVALID/);
});

test('cli reset empties only the chosen file', async () => {
  const s = sandbox();
  await s.run('set', 'profile', 'small');
  await s.run('set', 'profile', 'full', '--project');
  await s.run('reset', '--scope', 'project');
  assert.deepEqual(s.read(s.projectFile), {});
  assert.equal(s.read(s.userFile).profile, 'small');
});

test('interactive menu: pick user scope, set a model, disable an agent, save', async () => {
  const { PassThrough } = await import('node:stream');
  const s = sandbox();
  const stdin = new PassThrough();
  stdin.isTTY = true;
  s.io.stdin = stdin;
  s.io.stdout = new PassThrough();
  const answers = ['1', '1', '7', '3', '3', '7', '9'];
  const done = s.run();
  for (const a of answers) {
    await new Promise((r) => setImmediate(r));
    stdin.write(`${a}\n`);
  }
  assert.equal(await done, 0);
  assert.deepEqual(s.read(s.userFile), { models: { implementer: 'opus' }, disabled: ['reviewer'] });
});

test('show --json returns resolved values, sources and errors', async () => {
  const s = sandbox();
  await s.run('set', 'models.explorer', 'sonnet', '--project');
  await s.run('show', '--json');
  const out = JSON.parse(s.output().split('\n').slice(1).join('\n'));
  assert.equal(out.value.models.explorer, 'sonnet');
  assert.equal(out.source['models.explorer'], 'project');
  assert.deepEqual(out.errors, []);
});
