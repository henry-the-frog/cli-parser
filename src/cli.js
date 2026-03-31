// cli.js — CLI argument parser

export class CLI {
  constructor(name, description = '') {
    this.name = name;
    this.description = description;
    this._options = [];
    this._positionals = [];
    this._commands = new Map();
    this._action = null;
    this._version = null;
  }

  version(v) { this._version = v; return this; }

  option(flags, description, { default: def, type = 'string', required = false } = {}) {
    const parts = flags.split(',').map(s => s.trim());
    const long = parts.find(p => p.startsWith('--'))?.slice(2);
    const short = parts.find(p => p.startsWith('-') && !p.startsWith('--'))?.slice(1);
    const isBoolean = type === 'boolean';
    this._options.push({ long, short, description, default: def ?? (isBoolean ? false : undefined), type, required, isBoolean });
    return this;
  }

  positional(name, description, { required = true } = {}) {
    this._positionals.push({ name, description, required });
    return this;
  }

  command(name, description) {
    const cmd = new CLI(name, description);
    cmd._parent = this;
    this._commands.set(name, cmd);
    return cmd;
  }

  action(fn) { this._action = fn; return this; }

  parse(argv = process.argv.slice(2)) {
    // Check for subcommand
    if (this._commands.size > 0 && argv.length > 0 && this._commands.has(argv[0])) {
      return this._commands.get(argv[0]).parse(argv.slice(1));
    }

    const result = { options: {}, positionals: [], command: null, _: [] };

    // Set defaults
    for (const opt of this._options) {
      const key = opt.long || opt.short;
      result.options[key] = opt.default;
    }

    // Parse
    let i = 0;
    let posIdx = 0;

    while (i < argv.length) {
      const arg = argv[i];

      if (arg === '--help' || arg === '-h') {
        return { help: true, helpText: this.help() };
      }
      if (arg === '--version' || arg === '-V') {
        return { version: true, versionText: this._version || '0.0.0' };
      }

      if (arg.startsWith('--')) {
        const [name, value] = arg.slice(2).split('=');
        const opt = this._options.find(o => o.long === name);
        if (opt) {
          if (opt.isBoolean) {
            result.options[name] = value !== undefined ? value !== 'false' : true;
          } else {
            result.options[name] = value ?? argv[++i];
          }
          if (opt.type === 'number') result.options[name] = Number(result.options[name]);
        }
      } else if (arg.startsWith('-') && arg.length === 2) {
        const opt = this._options.find(o => o.short === arg[1]);
        if (opt) {
          if (opt.isBoolean) {
            result.options[opt.long || opt.short] = true;
          } else {
            const value = argv[++i];
            const key = opt.long || opt.short;
            result.options[key] = opt.type === 'number' ? Number(value) : value;
          }
        }
      } else {
        if (posIdx < this._positionals.length) {
          result.positionals.push(arg);
          posIdx++;
        } else {
          result._.push(arg);
        }
      }
      i++;
    }

    // Validate required
    const errors = [];
    for (const opt of this._options) {
      if (opt.required && result.options[opt.long || opt.short] === undefined) {
        errors.push(`Missing required option: --${opt.long || opt.short}`);
      }
    }
    for (let j = 0; j < this._positionals.length; j++) {
      if (this._positionals[j].required && j >= result.positionals.length) {
        errors.push(`Missing required argument: ${this._positionals[j].name}`);
      }
    }
    if (errors.length > 0) result.errors = errors;

    // Run action
    if (this._action && !result.errors) {
      this._action(result);
    }

    return result;
  }

  help() {
    const lines = [];
    lines.push(`${this.name}${this.description ? ' — ' + this.description : ''}`);
    lines.push('');

    if (this._positionals.length > 0) {
      lines.push('Arguments:');
      for (const p of this._positionals) {
        lines.push(`  ${p.name}${p.required ? '' : ' (optional)'}  ${p.description || ''}`);
      }
      lines.push('');
    }

    if (this._options.length > 0) {
      lines.push('Options:');
      for (const o of this._options) {
        const flags = [o.short ? `-${o.short}` : '', o.long ? `--${o.long}` : ''].filter(Boolean).join(', ');
        const def = o.default !== undefined && o.default !== false ? ` (default: ${o.default})` : '';
        lines.push(`  ${flags}  ${o.description || ''}${def}`);
      }
      lines.push('');
    }

    if (this._commands.size > 0) {
      lines.push('Commands:');
      for (const [name, cmd] of this._commands) {
        lines.push(`  ${name}  ${cmd.description || ''}`);
      }
    }

    return lines.join('\n');
  }
}

export function cli(name, description) {
  return new CLI(name, description);
}
