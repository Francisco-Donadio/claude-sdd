import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

export const PLUGIN_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const AGENTS = [
  'explorer', 'spec-writer', 'task-planner', 'architect', 'designer',
  'test-author', 'implementer', 'reviewer', 'verifier', 'archivist',
];
export const REQUIRED_AGENTS = ['implementer', 'verifier'];
export const MODELS = ['haiku', 'sonnet', 'opus', 'fable', 'inherit'];
export const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'];
export const PROFILES = ['auto', 'tiny', 'small', 'standard', 'full'];
export const REVIEW_LOCAL = ['auto', 'none', 'light', 'standard', 'deep'];
export const REVIEW_SECURITY = ['always', 'sensitive-only', 'never'];
export const LIMITS = {
  verifyCycles: [1, 10],
  reviewFixRounds: [0, 5],
  artifactMaxLines: [30, 1000],
  turnLimitRetries: [0, 3],
};

const TOP_LEVEL = ['$schema', 'profile', 'models', 'effort', 'disabled', 'review', 'limits', 'teaching'];

export function validate(config) {
  const errors = [];
  const warnings = [];
  if (!isPlainObject(config)) return { errors: ['config must be a JSON object'], warnings };

  for (const key of Object.keys(config)) {
    if (!TOP_LEVEL.includes(key)) warnings.push(`unknown key "${key}" (kept, ignored by the pipeline)`);
  }
  checkEnum(errors, 'profile', config.profile, PROFILES);
  checkAgentMap(errors, 'models', config.models, MODELS);
  checkAgentMap(errors, 'effort', config.effort, EFFORTS);

  if (config.disabled !== undefined) {
    if (!Array.isArray(config.disabled)) {
      errors.push('disabled must be an array of agent names');
    } else {
      for (const agent of config.disabled) {
        if (!AGENTS.includes(agent)) errors.push(`disabled: unknown agent "${agent}"`);
        else if (REQUIRED_AGENTS.includes(agent)) errors.push(`disabled: "${agent}" is required and cannot be disabled`);
      }
      if (new Set(config.disabled).size !== config.disabled.length) errors.push('disabled: duplicate entries');
    }
  }

  if (config.review !== undefined) {
    if (!isPlainObject(config.review)) {
      errors.push('review must be an object');
    } else {
      for (const key of Object.keys(config.review)) {
        if (!['local', 'security'].includes(key)) errors.push(`review: unknown key "${key}"`);
      }
      checkEnum(errors, 'review.local', config.review.local, REVIEW_LOCAL);
      checkEnum(errors, 'review.security', config.review.security, REVIEW_SECURITY);
    }
  }

  if (config.limits !== undefined) {
    if (!isPlainObject(config.limits)) {
      errors.push('limits must be an object');
    } else {
      for (const [key, value] of Object.entries(config.limits)) {
        const range = LIMITS[key];
        if (!range) errors.push(`limits: unknown key "${key}"`);
        else if (!Number.isInteger(value) || value < range[0] || value > range[1]) {
          errors.push(`limits.${key} must be an integer from ${range[0]} to ${range[1]}`);
        }
      }
    }
  }

  if (config.teaching !== undefined && typeof config.teaching !== 'boolean') {
    errors.push('teaching must be true or false');
  }
  return { errors, warnings };
}

function checkEnum(errors, name, value, allowed) {
  if (value !== undefined && !allowed.includes(value)) {
    errors.push(`${name} must be one of: ${allowed.join(', ')}`);
  }
}

function checkAgentMap(errors, name, map, allowed) {
  if (map === undefined) return;
  if (!isPlainObject(map)) {
    errors.push(`${name} must be an object keyed by agent name`);
    return;
  }
  for (const [agent, value] of Object.entries(map)) {
    if (!AGENTS.includes(agent)) errors.push(`${name}: unknown agent "${agent}"`);
    else checkEnum(errors, `${name}.${agent}`, value, allowed);
  }
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function userConfigPath(env = process.env) {
  const dir = env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
  return path.join(dir, 'sdd.json');
}

export function projectRoot(cwd = process.cwd()) {
  try {
    return execFileSync('git', ['rev-parse', '--show-toplevel'], {
      cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return cwd;
  }
}

export function projectConfigPath(root) {
  return path.join(root, '.claude', 'sdd.json');
}

export function readConfigFile(file) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return {};
    throw err;
  }
  if (!text.trim()) return {};
  try {
    return JSON.parse(text);
  } catch (err) {
    throw new Error(`${file}: invalid JSON (${err.message})`);
  }
}

export function writeConfigFile(file, config) {
  const { errors } = validate(config);
  if (errors.length) throw new Error(`refusing to write invalid config:\n  - ${errors.join('\n  - ')}`);

  const dir = path.dirname(file);
  fs.mkdirSync(dir, { recursive: true });
  for (const target of [dir, file]) {
    const stat = lstatOrNull(target);
    if (stat?.isSymbolicLink()) throw new Error(`refusing to write through a symlink: ${target}`);
  }
  const tmp = path.join(dir, `.sdd.json.${process.pid}.${randomBytes(4).toString('hex')}.tmp`);
  try {
    fs.writeFileSync(tmp, `${JSON.stringify(config, null, 2)}\n`, { flag: 'wx', mode: 0o644 });
    fs.renameSync(tmp, file);
  } catch (err) {
    fs.rmSync(tmp, { force: true });
    throw err;
  }
}

function lstatOrNull(target) {
  try {
    return fs.lstatSync(target);
  } catch {
    return null;
  }
}

export function loadDefaults() {
  const defaults = readConfigFile(path.join(PLUGIN_ROOT, 'defaults.json'));
  delete defaults.$schema;
  return defaults;
}

// Layers are merged leaf by leaf, except `disabled`, which a higher layer replaces whole.
export function resolve(layers) {
  const value = {};
  const source = {};
  for (const { name, config } of layers) {
    for (const [key, val] of Object.entries(config)) {
      if (key === '$schema' || !TOP_LEVEL.includes(key)) continue;
      if (isPlainObject(val)) {
        value[key] ??= {};
        for (const [sub, subVal] of Object.entries(val)) {
          value[key][sub] = subVal;
          source[`${key}.${sub}`] = name;
        }
      } else {
        value[key] = Array.isArray(val) ? [...val] : val;
        source[key] = name;
      }
    }
  }
  return { value, source };
}

export function loadLayers({ cwd = process.cwd(), env = process.env } = {}) {
  const root = projectRoot(cwd);
  const files = { user: userConfigPath(env), project: projectConfigPath(root) };
  return {
    root,
    files,
    layers: [
      { name: 'default', config: loadDefaults() },
      { name: 'user', config: readConfigFile(files.user) },
      { name: 'project', config: readConfigFile(files.project) },
    ],
  };
}

export function getPath(obj, key) {
  return key.split('.').reduce((acc, part) => (acc == null ? undefined : acc[part]), obj);
}

export function setPath(obj, key, value) {
  const parts = key.split('.');
  let node = obj;
  for (const part of parts.slice(0, -1)) {
    if (!isPlainObject(node[part])) node[part] = {};
    node = node[part];
  }
  node[parts.at(-1)] = value;
  return obj;
}

export function unsetPath(obj, key) {
  const parts = key.split('.');
  const parent = parts.length === 1 ? obj : getPath(obj, parts.slice(0, -1).join('.'));
  if (isPlainObject(parent)) delete parent[parts.at(-1)];
  if (parts.length > 1 && isPlainObject(parent) && Object.keys(parent).length === 0) {
    unsetPath(obj, parts.slice(0, -1).join('.'));
  }
  return obj;
}

export function parseValue(key, raw) {
  if (key === 'teaching') {
    if (raw === 'true' || raw === 'on') return true;
    if (raw === 'false' || raw === 'off') return false;
    throw new Error('teaching takes true or false');
  }
  if (key.startsWith('limits.')) {
    if (!/^\d+$/.test(raw)) throw new Error(`${key} takes a whole number`);
    return Number(raw);
  }
  if (key === 'disabled') {
    return raw.trim() === '' ? [] : raw.split(',').map((s) => s.trim()).filter(Boolean);
  }
  return raw;
}

const USAGE = `sdd-config — models, agents and pipeline size for /sdd:run

Usage:
  sdd-config                          interactive menu
  sdd-config show [--scope S] [--json] S = resolved (default) | user | project
  sdd-config get <key>                resolved value and where it came from
  sdd-config set <key> <value> [--scope S]
  sdd-config unset <key> [--scope S]
  sdd-config disable <agent> [--scope S] / enable <agent> [--scope S]
  sdd-config reset [--scope S]        delete every key in that file
  sdd-config validate                 check both files
  sdd-config path                     print the file locations

Scope for writes: user (default, ~/.claude/sdd.json) or project (<repo>/.claude/sdd.json).

Keys:
  profile                 ${PROFILES.join(' | ')}
  models.<agent>          ${MODELS.join(' | ')}
  effort.<agent>          ${EFFORTS.join(' | ')}
  disabled                comma list, e.g. reviewer,archivist
  review.local            ${REVIEW_LOCAL.join(' | ')}
  review.security         ${REVIEW_SECURITY.join(' | ')}
  limits.verifyCycles     ${LIMITS.verifyCycles.join('-')}
  limits.reviewFixRounds  ${LIMITS.reviewFixRounds.join('-')}
  limits.artifactMaxLines ${LIMITS.artifactMaxLines.join('-')}
  limits.turnLimitRetries ${LIMITS.turnLimitRetries.join('-')}
  teaching                true | false

Agents: ${AGENTS.join(', ')}
`;

export async function main(argv, io = defaultIo()) {
  const { positional, scope, json } = parseArgs(argv);
  const [command, ...rest] = positional;
  const ctx = loadLayers({ cwd: io.cwd, env: io.env });

  switch (command) {
    case undefined:
      if (!io.stdin.isTTY) {
        io.out(USAGE);
        return 0;
      }
      return interactive(ctx, io);
    case 'help': case '--help': case '-h':
      io.out(USAGE);
      return 0;
    case 'path':
      io.out(`user:    ${ctx.files.user}\nproject: ${ctx.files.project}\n`);
      return 0;
    case 'show':
      return show(ctx, scope ?? 'resolved', io, json);
    case 'get': {
      requireArgs(rest, 1, 'get <key>');
      const { value, source } = resolve(ctx.layers);
      const val = getPath(value, rest[0]);
      io.out(`${rest[0]} = ${JSON.stringify(val)}${source[rest[0]] ? `  (${source[rest[0]]})` : ''}\n`);
      return 0;
    }
    case 'set': {
      requireArgs(rest, 2, 'set <key> <value>');
      return edit(ctx, scope, io, (cfg) => setPath(cfg, rest[0], parseValue(rest[0], rest.slice(1).join(' '))));
    }
    case 'unset':
      requireArgs(rest, 1, 'unset <key>');
      return edit(ctx, scope, io, (cfg) => unsetPath(cfg, rest[0]));
    case 'disable':
    case 'enable': {
      requireArgs(rest, 1, `${command} <agent>`);
      return edit(ctx, scope, io, (cfg) => {
        const effective = getPath(resolve(ctx.layers).value, 'disabled') ?? [];
        const list = new Set(Array.isArray(cfg.disabled) ? cfg.disabled : effective);
        if (command === 'disable') list.add(rest[0]);
        else list.delete(rest[0]);
        cfg.disabled = [...list];
      });
    }
    case 'reset':
      return edit(ctx, scope, io, (cfg) => {
        for (const key of Object.keys(cfg)) delete cfg[key];
      });
    case 'validate':
      return validateFiles(ctx, io);
    default:
      throw new Error(`unknown command "${command}". Run: sdd-config help`);
  }
}

function parseArgs(argv) {
  const positional = [];
  let scope;
  let json = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--json') json = true;
    else if (arg === '--scope') scope = argv[++i];
    else if (arg.startsWith('--scope=')) scope = arg.slice('--scope='.length);
    else if (arg === '--project') scope = 'project';
    else if (arg === '--user') scope = 'user';
    else positional.push(arg);
  }
  if (scope && !['user', 'project', 'resolved'].includes(scope)) {
    throw new Error('--scope must be user, project or resolved');
  }
  return { positional, scope, json };
}

function requireArgs(rest, n, usage) {
  if (rest.length < n) throw new Error(`usage: sdd-config ${usage}`);
}

function edit(ctx, scope = 'user', io, mutate) {
  if (scope === 'resolved') throw new Error('writes need --scope user or --scope project');
  const file = ctx.files[scope];
  const config = readConfigFile(file);
  mutate(config);
  writeConfigFile(file, config);
  io.out(`saved ${file}\n`);
  return 0;
}

function show(ctx, scope, io, json = false) {
  if (scope === 'resolved' && json) {
    const resolved = resolve(ctx.layers);
    const { errors } = validate(resolved.value);
    io.out(`${JSON.stringify({ ...resolved, files: ctx.files, errors }, null, 2)}\n`);
  } else if (scope === 'resolved') {
    io.out(formatResolved(resolve(ctx.layers)));
    io.out(`\nuser:    ${ctx.files.user}\nproject: ${ctx.files.project}\n`);
  } else {
    io.out(`${ctx.files[scope]}\n${JSON.stringify(readConfigFile(ctx.files[scope]), null, 2)}\n`);
  }
  return 0;
}

export function formatResolved({ value, source }) {
  const lines = [];
  const row = (key, val) => lines.push(`  ${key.padEnd(26)} ${String(val).padEnd(16)} ${source[key] ?? ''}`);
  lines.push('Pipeline');
  row('profile', value.profile);
  row('review.local', value.review?.local);
  row('review.security', value.review?.security);
  row('teaching', value.teaching);
  for (const key of Object.keys(LIMITS)) row(`limits.${key}`, value.limits?.[key]);
  lines.push('Agents');
  const disabled = value.disabled ?? [];
  for (const agent of AGENTS) {
    const model = value.models?.[agent] ?? 'inherit';
    const effort = value.effort?.[agent];
    const flags = [effort ? `effort ${effort}` : '', disabled.includes(agent) ? 'DISABLED' : ''].filter(Boolean).join(', ');
    lines.push(`  ${agent.padEnd(14)} ${model.padEnd(8)} ${flags.padEnd(24)} ${source[`models.${agent}`] ?? ''}`);
  }
  if (disabled.length) lines.push(`  disabled from: ${source.disabled}`);
  return `${lines.join('\n')}\n`;
}

function validateFiles(ctx, io) {
  let failed = false;
  for (const scope of ['user', 'project']) {
    const file = ctx.files[scope];
    if (!fs.existsSync(file)) {
      io.out(`${scope}: ${file} (not present)\n`);
      continue;
    }
    let config;
    try {
      config = readConfigFile(file);
    } catch (err) {
      io.out(`${scope}: ${err.message}\n`);
      failed = true;
      continue;
    }
    const { errors, warnings } = validate(config);
    io.out(`${scope}: ${file} ${errors.length ? 'INVALID' : 'ok'}\n`);
    for (const e of errors) io.out(`  error: ${e}\n`);
    for (const w of warnings) io.out(`  warning: ${w}\n`);
    if (errors.length) failed = true;
  }
  return failed ? 1 : 0;
}

async function interactive(ctx, io) {
  const rl = readline.createInterface({ input: io.stdin, output: io.stdout });
  const ask = async (question, options) => {
    io.out(`\n${question}\n`);
    options.forEach((opt, i) => io.out(`  ${i + 1}) ${opt}\n`));
    for (;;) {
      const answer = (await rl.question('> ')).trim();
      if (answer === '' || answer === 'q') return -1;
      const n = Number(answer);
      if (Number.isInteger(n) && n >= 1 && n <= options.length) return n - 1;
      io.out(`  enter 1-${options.length}, or Enter to go back\n`);
    }
  };

  try {
    const scopeIdx = await ask('Which file do you want to edit?', [
      `user     ${ctx.files.user}  (your defaults, every project)`,
      `project  ${ctx.files.project}  (this repo, overrides user)`,
    ]);
    if (scopeIdx < 0) return 0;
    const scope = scopeIdx === 0 ? 'user' : 'project';
    const file = ctx.files[scope];
    const draft = readConfigFile(file);
    const layerIdx = ctx.layers.findIndex((l) => l.name === scope);
    const current = () => resolve(ctx.layers.map((l, i) => (i === layerIdx ? { name: scope, config: draft } : l)));

    for (;;) {
      const choice = await ask(`Editing ${scope} config — choose a section (Enter = quit without saving)`, [
        'Models per agent',
        'Reasoning effort per agent',
        'Enable / disable agents',
        'Review & security',
        'Default pipeline size (profile)',
        'Limits',
        'Teaching explanations',
        'Show the resulting config',
        'Save and exit',
      ]);
      if (choice < 0) {
        io.out('not saved\n');
        return 0;
      }
      const { value } = current();
      if (choice === 0 || choice === 1) {
        const [mapKey, values] = choice === 0 ? ['models', MODELS] : ['effort', EFFORTS];
        const agentIdx = await ask(`Which agent? (current ${mapKey})`, AGENTS.map((a) => `${a.padEnd(14)} ${value[mapKey]?.[a] ?? '-'}`));
        if (agentIdx < 0) continue;
        const agent = AGENTS[agentIdx];
        const valIdx = await ask(`${mapKey} for ${agent}`, [...values, `unset in ${scope} (fall back to the layer below)`]);
        if (valIdx < 0) continue;
        if (valIdx === values.length) unsetPath(draft, `${mapKey}.${agent}`);
        else setPath(draft, `${mapKey}.${agent}`, values[valIdx]);
      } else if (choice === 2) {
        const optional = AGENTS.filter((a) => !REQUIRED_AGENTS.includes(a));
        const list = new Set(value.disabled ?? []);
        const idx = await ask('Toggle an agent (implementer and verifier always run)', optional.map((a) => `${list.has(a) ? '[off]' : '[on] '} ${a}`));
        if (idx < 0) continue;
        if (list.has(optional[idx])) list.delete(optional[idx]);
        else list.add(optional[idx]);
        draft.disabled = [...list];
      } else if (choice === 3) {
        const which = await ask('Which setting?', [
          `local code review   ${value.review?.local}`,
          `/security-review    ${value.review?.security}`,
        ]);
        if (which < 0) continue;
        const [key, values] = which === 0 ? ['review.local', REVIEW_LOCAL] : ['review.security', REVIEW_SECURITY];
        const idx = await ask(key, values);
        if (idx >= 0) setPath(draft, key, values[idx]);
      } else if (choice === 4) {
        const idx = await ask('Default pipeline size', PROFILES);
        if (idx >= 0) draft.profile = PROFILES[idx];
      } else if (choice === 5) {
        const keys = Object.keys(LIMITS);
        const idx = await ask('Which limit?', keys.map((k) => `${k.padEnd(18)} ${value.limits?.[k]}  (${LIMITS[k].join('-')})`));
        if (idx < 0) continue;
        const raw = (await rl.question(`${keys[idx]} = `)).trim();
        try {
          setPath(draft, `limits.${keys[idx]}`, parseValue(`limits.${keys[idx]}`, raw));
          const { errors } = validate(draft);
          if (errors.length) throw new Error(errors.join('; '));
        } catch (err) {
          unsetPath(draft, `limits.${keys[idx]}`);
          io.out(`  ${err.message}\n`);
        }
      } else if (choice === 6) {
        const idx = await ask('Explain decisions at checkpoints?', ['on (more output)', 'off (leaner)']);
        if (idx >= 0) draft.teaching = idx === 0;
      } else if (choice === 7) {
        io.out(`\n${formatResolved(current())}`);
      } else {
        writeConfigFile(file, draft);
        io.out(`saved ${file}\n`);
        return 0;
      }
    }
  } finally {
    rl.close();
  }
}

function defaultIo() {
  return {
    cwd: process.cwd(),
    env: process.env,
    stdin: process.stdin,
    stdout: process.stdout,
    out: (text) => process.stdout.write(text),
  };
}
