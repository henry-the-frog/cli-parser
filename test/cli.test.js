import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cli } from '../src/index.js';

describe('Basic parsing', () => {
  it('should parse long options', () => {
    const app = cli('test').option('--name', 'Name');
    const r = app.parse(['--name', 'Henry']);
    assert.equal(r.options.name, 'Henry');
  });
  it('should parse short options', () => {
    const app = cli('test').option('-n, --name', 'Name');
    const r = app.parse(['-n', 'Henry']);
    assert.equal(r.options.name, 'Henry');
  });
  it('should parse --key=value syntax', () => {
    const app = cli('test').option('--name', 'Name');
    const r = app.parse(['--name=Henry']);
    assert.equal(r.options.name, 'Henry');
  });
  it('should parse boolean flags', () => {
    const app = cli('test').option('-v, --verbose', 'Verbose', { type: 'boolean' });
    const r = app.parse(['-v']);
    assert.equal(r.options.verbose, true);
  });
  it('should use defaults', () => {
    const app = cli('test').option('--port', 'Port', { default: '3000' });
    const r = app.parse([]);
    assert.equal(r.options.port, '3000');
  });
  it('should parse number type', () => {
    const app = cli('test').option('-p, --port', 'Port', { type: 'number', default: 3000 });
    const r = app.parse(['-p', '8080']);
    assert.equal(r.options.port, 8080);
  });
});

describe('Positional arguments', () => {
  it('should parse positional args', () => {
    const app = cli('test').positional('file', 'Input file');
    const r = app.parse(['input.txt']);
    assert.deepEqual(r.positionals, ['input.txt']);
  });
  it('should collect extra args in _', () => {
    const app = cli('test').positional('file', 'Input');
    const r = app.parse(['input.txt', 'extra1', 'extra2']);
    assert.deepEqual(r._, ['extra1', 'extra2']);
  });
});

describe('Required options', () => {
  it('should report missing required', () => {
    const app = cli('test').option('--name', 'Name', { required: true });
    const r = app.parse([]);
    assert.ok(r.errors);
    assert.ok(r.errors[0].includes('--name'));
  });
  it('should report missing required positional', () => {
    const app = cli('test').positional('file', 'Input', { required: true });
    const r = app.parse([]);
    assert.ok(r.errors);
  });
});

describe('Subcommands', () => {
  it('should route to subcommand', () => {
    let called = false;
    const app = cli('test');
    app.command('init', 'Initialize').option('--force', 'Force', { type: 'boolean' }).action(() => { called = true; });
    app.parse(['init', '--force']);
    assert.ok(called);
  });
});

describe('Help', () => {
  it('should generate help text', () => {
    const app = cli('myapp', 'My application')
      .option('-v, --verbose', 'Verbose output', { type: 'boolean' })
      .option('-p, --port', 'Port number', { default: 3000 })
      .positional('file', 'Input file');
    const help = app.help();
    assert.ok(help.includes('myapp'));
    assert.ok(help.includes('--verbose'));
    assert.ok(help.includes('--port'));
    assert.ok(help.includes('file'));
  });
  it('should return help on --help', () => {
    const app = cli('test').option('--name', 'Name');
    const r = app.parse(['--help']);
    assert.ok(r.help);
    assert.ok(r.helpText);
  });
});

describe('Version', () => {
  it('should return version on --version', () => {
    const app = cli('test').version('1.2.3');
    const r = app.parse(['--version']);
    assert.ok(r.version);
    assert.equal(r.versionText, '1.2.3');
  });
});

describe('Action callback', () => {
  it('should call action with parsed result', () => {
    let result;
    const app = cli('test').option('--name', 'Name').action(r => { result = r; });
    app.parse(['--name', 'Henry']);
    assert.equal(result.options.name, 'Henry');
  });
});

describe('Complex example', () => {
  it('should parse git-like CLI', () => {
    const app = cli('git', 'Version control');
    app.command('clone', 'Clone a repo')
      .positional('url', 'Repository URL')
      .option('--depth', 'Shallow clone depth', { type: 'number' })
      .option('-b, --branch', 'Branch name', { default: 'main' });

    const r = app.parse(['clone', 'https://github.com/test/repo', '--depth', '1', '-b', 'dev']);
    assert.deepEqual(r.positionals, ['https://github.com/test/repo']);
    assert.equal(r.options.depth, 1);
    assert.equal(r.options.branch, 'dev');
  });
});
