'use strict';

// shadow.askListSpellings — the resilience audit of #369 at c964bf4 (RA-1, RA-2, RA-3): spellings that
// reach an asked action without starting with the literal prefix an ask entry names.
//  - RA-1: `gh auth status -at` glues the token flag `-t` behind the boolean `-a` (`--active`).
//  - RA-2: cobra takes a subcommand's flag before the subcommand's name (`gh -X POST api …`,
//    `gh -R o/r secret set X`), so a `gh <verb> *` entry never sees it. `gh -*` asks on every gh
//    command that starts with a flag; `gh --version` and `gh --help` prompting is accepted.
//  - RA-3: `git credential fill` prints the credential `gh auth git-credential` prints, with or
//    without a leading `-C <dir>` or `-c <k>=<v>`.
// What the ask list still does not see — a wrapper (`bash -c`, `env gh`, `gh.exe`, PowerShell `& gh`)
// or a quoted verb (`gh 'auth' token`) — is OPS-706; how the runtime reads a mid-string `*` is OPS-707.
// `gh auth status` asks on `-t` alone or first in a cluster (`-t`, `-th`, `-ta`), on `-at`, and on
// `--show-token`; a cluster that repeats `-a` before `t` (`-aat`) is not caught, which is pinned below.
//
// Each case runs under both readings of the matcher, as `shadow.claudeSettings.policy.test.js` does:
// lenient (`*` matches any text, a trailing ` *` also the bare command) and strict (every `*` needs one
// character). An ask must hold under both; an unprompted command must meet no ask and no deny under both.

const fs = require('fs');
const path = require('path');

const SETTINGS = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', '..', '.claude', 'settings.json'), 'utf8'));
const { allow = [], ask = [], deny = [] } = SETTINGS.permissions || {};

const esc = (s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
const specs = (list, tool) =>
  list.filter((r) => r.startsWith(`${tool}(`) && r.endsWith(')')).map((r) => r.slice(tool.length + 1, -1));

function toRegex(spec, strict, ci) {
  let work = spec;
  let bare = '';
  if (!strict && work.endsWith(' *') && !work.slice(0, -2).includes('*')) {
    work = work.slice(0, -2);
    bare = '(?: .*)?';
  }
  return new RegExp(`^${work.split('*').map(esc).join(strict ? '.+' : '.*')}${bare}$`, ci ? 'is' : 's');
}
const hits = (list, tool, cmd, strict) =>
  specs(list, tool).some((s) => toRegex(s, strict, tool === 'PowerShell').test(cmd));
function decide(cmd, tool, strict) {
  if (hits(deny, tool, cmd, strict)) return 'deny';
  if (hits(ask, tool, cmd, strict)) return 'ask';
  if (hits(allow, tool, cmd, strict)) return 'allow';
  return 'prompt';
}

const TOOLS = ['Bash', 'PowerShell'];
const READINGS = [['lenient', false], ['strict', true]];

describe('RA-1 · gh auth status prints the token only behind an ask, whatever the flag spelling', () => {
  const asks = [
    'gh auth status -t',
    'gh auth status -th github.com',
    'gh auth status -ta',
    'gh auth status -at',
    'gh auth status -ath github.com',
    'gh auth status -at --hostname github.com',
    'gh auth status --hostname github.com -at',
    'gh auth status --show-token',
    'gh auth status --show-token=true',
  ];
  for (const tool of TOOLS) {
    for (const [name, strict] of READINGS) {
      for (const cmd of asks) {
        it(`${tool} · ${name}: asks: ${cmd}`, () => {
          expect(decide(cmd, tool, strict)).toBe('ask');
        });
      }
    }
  }

  // The pre-merge check runs `gh auth status` (merge.md § Checks); with no token flag it prints none.
  const unprompted = [
    'gh auth status',
    'gh auth status --hostname github.com',
    'gh auth status -h github.com',
    'gh auth status -a',
    'gh auth status --active',
    'gh auth status -a --hostname github.com',
  ];
  for (const tool of TOOLS) {
    for (const [name, strict] of READINGS) {
      for (const cmd of unprompted) {
        it(`${tool} · ${name}: meets no ask and no deny: ${cmd}`, () => {
          expect(decide(cmd, tool, strict)).toBe('prompt');
        });
      }
    }
  }

  // The known gap, pinned so that a change to it is seen: a cluster that repeats `-a` before `t`.
  it('a cluster that repeats -a before t is not caught (the documented limit)', () => {
    expect(decide('gh auth status -aat', 'Bash', false)).toBe('prompt');
  });
});

describe('RA-2 · a gh flag before the subcommand\'s name asks', () => {
  const asks = [
    'gh -X POST api repos/o/r/issues',
    'gh --method=DELETE api repos/o/r/rulesets/1',
    'gh -R o/r secret set X',
    'gh -R o/r release delete v1',
    'gh -R o/r repo delete',
    'gh --repo o/r variable set X --body y',
  ];
  for (const tool of TOOLS) {
    for (const [name, strict] of READINGS) {
      for (const cmd of asks) {
        it(`${tool} · ${name}: asks: ${cmd}`, () => {
          expect(decide(cmd, tool, strict)).toBe('ask');
        });
      }
    }
  }

  // The flows' gh commands start with the subcommand, so `gh -*` reaches none of them.
  const flows = [
    'gh pr list --state open',
    'gh pr view 1 --json state',
    'gh pr checks 369',
    'gh api repos/o/r/pulls/1',
    'gh api user --jq .login',
  ];
  for (const tool of TOOLS) {
    for (const [name, strict] of READINGS) {
      for (const cmd of flows) {
        it(`${tool} · ${name}: no ask: ${cmd}`, () => {
          expect(decide(cmd, tool, strict)).not.toBe('ask');
        });
      }
    }
  }
});

describe('RA-3 · git credential asks, with or without a leading -C or -c', () => {
  const asks = [
    'git credential fill',
    'git credential approve',
    'git -C /x credential fill',
    'git -c x=y credential fill',
    'git credential-manager get',
  ];
  for (const tool of TOOLS) {
    for (const [name, strict] of READINGS) {
      for (const cmd of asks) {
        it(`${tool} · ${name}: asks: ${cmd}`, () => {
          expect(decide(cmd, tool, strict)).toBe('ask');
        });
      }
    }
  }

  // Session start, /merge and its § Checks: their git commands never name a credential.
  const flows = [
    'git fetch origin --prune',
    'git status --porcelain',
    'git diff --stat origin/main...HEAD',
    'git log --oneline -5',
    'git worktree list',
  ];
  for (const tool of TOOLS) {
    for (const [name, strict] of READINGS) {
      for (const cmd of flows) {
        it(`${tool} · ${name}: no ask: ${cmd}`, () => {
          expect(decide(cmd, tool, strict)).not.toBe('ask');
        });
      }
    }
  }
});
