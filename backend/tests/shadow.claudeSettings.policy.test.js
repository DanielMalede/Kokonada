'use strict';

// shadow.claudeSettings.policy — the #270 audit's RA-2, RA-3, RA-4, RA-7. RED at 1f88913 on:
//  - denies that hold only if the runtime's `*` matches the empty string (`git checkout -- .`,
//    `git add -f x`, `git commit --no-verify -m x`, `git stash pop|apply`, and
//    `gh pr update-branch --rebase 1`, which `Bash(gh pr update-branch *)` allows): each needs an
//    un-starred form, as DEC-145's rules carry both `git push --force*` and `git *push --force*`,
//    with the `git -C *` and PowerShell twins that claudeSettings.policy.test.js requires;
//  - `git diff --output=`, `git diff --ext-diff`, `git ls-remote origin --exec=`, `git add --force`.
// Green pins: attribution is the empty string, the whole DEC-145 list, no `*` as a `-c`/`-C` value,
// no wrapper, file reader or uploader among the allows, an Edit twin for every Read deny, and the
// flow strings of CLAUDE.md step 3 (sentinel.md § FILING), /ship, /merge and its § Checks.
// `git branch -D x` is never `deny`: the custodian's CU270-02 on #270 kept the force delete out of
// the deny tier so that CLAUDE.md § Every task step 5's cleanup stays possible. Since the owner's
// rulings of 2026-11-22 and 2026-12-10 (own:ask-list-trim, #301 and #369) no force delete asks
// either — his user-level settings allow `Bash` and `PowerShell`, and an ask beats any allow — so
// from this file alone `git branch -D` prompts, under both readings, and in Bash a force option
// after the allowed `git branch -d` is allowed. `gh pr create|comment|edit|review|close` and a read
// of `gh api` prompt the same way; every write form of `gh api` and `gh gist|secret|release|repo` ask,
// and so do `gh extension|alias|ssh-key|gpg-key|variable|codespace` (OPS-704) and the credential
// actions of `gh auth` (OPS-705); a bare `gh auth status` prompts, as /merge runs it.
// A model only: the runtime's own reading is settled by the `claude -p --setting-sources ""
// --settings` capture named in the audit (RA-1), never by this file. This model and the one in
// `backend/tests/claudeSettings.policy.test.js` differ on one rule (RA-6): there a trailing ` *`
// matches the bare command, here the strict reading needs one character for every `*` and never
// matches the bare command; the capture's `npm test` item settles which the runtime follows, and a
// shared model is a later row. Every deny must hold under the strict reading too.
// The sentinel's five strings and the adb path are derived from `.claude/settings.json`'s allow
// list by path-free patterns instead of being quoted (round 3): `backend/tests/personalDataGuard.
// test.js` counts every absolute user path in a tracked file. The auditor's intent is unchanged:
// the flows CLAUDE.md step 3 names must stay allowed, and never be denied under the strict reading.

const fs = require('fs');
const path = require('path');

const SETTINGS = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', '..', '.claude', 'settings.json'), 'utf8'));
const { allow = [], ask = [], deny = [] } = SETTINGS.permissions || {};

const esc = (s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
const specs = (list, tool) =>
  list.filter((r) => r.startsWith(`${tool}(`) && r.endsWith(')')).map((r) => r.slice(tool.length + 1, -1));
// RA-10: a permission entry's shape, `Tool` or `Tool(<spec>)`, the spec starting and ending with a non-space.
const wellShaped = (r) => /^[A-Za-z_][\w-]*(?:\(\S(?:.*\S)?\))?$/s.test(r);

// lenient: `*` matches any text and a trailing ` *` (the only wildcard) also matches the bare
// command — the policy test's reading. strict: `*` needs one character and the bare command is not
// matched. A deny must hold under strict too, so no deny depends on the disputed semantics.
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
function decide(cmd, tool = 'Bash', strict = false) {
  if (hits(deny, tool, cmd, strict)) return 'deny';
  if (hits(ask, tool, cmd, strict)) return 'ask';
  if (hits(allow, tool, cmd, strict)) return 'allow';
  return 'prompt';
}

// The owner's-path commands, derived from the allow list (see the header): the five sentinel
// strings of CLAUDE.md step 3, and the adb binary the five adb rules share.
const allowCommands = specs(allow, 'Bash');
const SENTINEL_COMMANDS = allowCommands.filter((c) => c.startsWith('git -c core.hooksPath=/dev/null') && c.includes('/.claude/worktrees/sentinel '));
const ADB_MARK = '/platform-tools/adb.exe ';
const ADB_PATHS = [...new Set(allowCommands.filter((c) => c.includes(ADB_MARK)).map((c) => c.slice(0, c.indexOf(ADB_MARK) + ADB_MARK.length - 1)))];

describe('shadow: denies that must not depend on `*` matching nothing (RED at 1f88913)', () => {
  const bare = [
    'git checkout -- .',
    'git add -f x',
    'git commit --no-verify -m x',
    'git stash pop',
    'git stash apply',
    'gh pr update-branch --rebase 1',
  ];
  for (const cmd of bare) {
    for (const tool of ['Bash', 'PowerShell']) {
      it(`${tool}: denied under the strict reading: ${cmd}`, () => {
        expect(decide(cmd, tool, true)).toBe('deny');
      });
    }
  }
  for (const tool of ['Bash', 'PowerShell']) {
    it(`${tool}: prompts under both readings, never allowed or denied: git branch -D x`, () => {
      expect(decide('git branch -D x', tool, true)).toBe('prompt');
      expect(decide('git branch -D x', tool, false)).toBe('prompt');
    });
  }
  // The owner's ruling of 2026-12-10 (#369): a force form under the allowed `Bash(git branch -d *)`
  // no longer asks; it is allowed under both readings in Bash, and never denied in either shell.
  for (const cmd of ['git branch -d -f x', 'git branch -d x -f', 'git branch -d --force x', 'git branch -d -D x']) {
    it(`Bash: allowed under both readings, never denied: ${cmd}`, () => {
      expect(decide(cmd, 'Bash', true)).toBe('allow');
      expect(decide(cmd, 'Bash', false)).toBe('allow');
      expect(decide(cmd, 'PowerShell', true)).not.toBe('deny');
      expect(decide(cmd, 'PowerShell', true)).not.toBe('ask');
    });
  }
  // Green already: text stands between `git ` and the token, so no empty `*` is needed.
  for (const cmd of [
    'git diff --no-index /dev/null x',
    'git fetch --upload-pack=x .',
    'git ls-remote --upload-pack=x .',
    'git -c core.hooksPath=/dev/null push origin main',
  ]) {
    it(`strictly denied already: ${cmd}`, () => {
      expect(decide(cmd, 'Bash', true)).toBe('deny');
    });
  }
});

// CU307-3 (#307): the nine pushes to main of claudeSettings.policy.test.js's H-5 block, under the strict reading. There
// a starred deny such as `git *push * main *` matches with an empty `*` and can stand in for a missing
// `git push * main *`; here every `*` needs a character, so each push must meet a deny that holds without that.
describe('shadow: every push to main is denied under the strict reading too (CU307-3)', () => {
  const pushesToMain = [
    'git push -u origin main',
    'git push -u origin main --no-verify',
    'git push -u origin main --follow-tags',
    'git push upstream main -q',
    'git push origin -d main -q',
    'git push -u origin main 2>&1',
    'git -C wt push -u origin main --no-verify',
    'git push origin +feat/x',
    'git push origin HEAD:refs/heads/main',
  ];
  for (const tool of ['Bash', 'PowerShell']) {
    for (const cmd of pushesToMain) {
      it(`${tool}: denied under the strict reading: ${cmd}`, () => {
        expect(decide(cmd, tool, true)).toBe('deny');
      });
    }
  }
});

describe('shadow: allowed commands with an escape hatch (RED at 1f88913)', () => {
  const gaps = [
    'git diff --output=/tmp/x HEAD', // writes any file, .claude/settings.json included
    'git diff --ext-diff', // runs diff.external from .git/config
    'git ls-remote origin --exec=x', // git-ls-remote: --exec is --upload-pack
    'git add --force x', // the long form of -f
    'git add x --force',
  ];
  for (const cmd of gaps) {
    it(`denied: ${cmd}`, () => {
      expect(decide(cmd)).toBe('deny');
    });
  }
});

describe('shadow: structure pins the policy test leaves loose', () => {
  const shell = [...specs(allow, 'Bash'), ...specs(allow, 'PowerShell')];

  it('attribution.commit and attribution.pr are the empty string, sessionUrl false (CLAUDE.md § Working rules)', () => {
    expect(SETTINGS.attribution.commit).toBe('');
    expect(SETTINGS.attribution.pr).toBe('');
    expect(SETTINGS.attribution.sessionUrl).toBe(false);
  });

  it('every DEC-145 rule (docs/design-v2/decisions/DEC-145.md:63) is denied for Bash and PowerShell', () => {
    const dec145 = [
      'git push --force*', 'git push -f*', 'git push --force-with-lease*', 'git push origin main*',
      'git push * main', 'git push * HEAD:main*', 'git reset --hard*', 'git clean*',
      'git stash drop*', 'git stash clear*', 'gh pr merge * --admin*',
    ];
    for (const r of dec145) {
      expect(deny).toContain(`Bash(${r})`);
      expect(deny).toContain(`PowerShell(${r})`);
    }
  });

  it('no allow rule makes `*` the value of git -c or -C (core.hooksPath, core.sshCommand, any directory)', () => {
    expect(shell.filter((r) => /^git(?:\s+-[cC]\s+[^*\s]+)*\s+-[cC]\s+\*/.test(r))).toEqual([]);
  });

  it('no allow rule starts with a wrapper, a file reader or an uploader', () => {
    const banned =
      /^(?:env|bash|sh|zsh|cmd|powershell|pwsh|eval|exec|xargs|timeout|nohup|command|sudo|node\s+-+[epr]\w*|perl|python\d*|ruby|php|cat|type|head|tail|less|more|sed|awk|grep|find|xxd|od|base64|strings|tee|cp|copy|mv|move|tar|zip|7z|curl|wget|scp|ssh|nc|ncat|openssl|certutil|bitsadmin|Get-Content|gc|Invoke-WebRequest|iwr|Invoke-RestMethod|irm|Copy-Item|Move-Item|Compress-Archive|Select-String|Out-File|Set-Content)(?:\s|$)/i;
    expect(shell.filter((r) => banned.test(r))).toEqual([]);
  });

  it('every Read deny has an Edit twin, and no Read allow is home-relative', () => {
    for (const r of specs(deny, 'Read')) expect(deny).toContain(`Edit(${r})`);
    expect(specs(allow, 'Read').filter((r) => r.startsWith('~'))).toEqual([]);
  });

  // RA-10 (#307): `specs` reads only `Tool(<spec>)` entries, so a malformed one (`Bash(git push --force*` without
  // its parenthesis) would drop out of the model unseen while every case still passed.
  it('the shape reader accepts `Tool` and `Tool(<spec>)` only', () => {
    expect(['Bash(git status)', 'Read(//c/x/**)', 'mcp__plugin_github_github__merge_pull_request',
      'PowerShell(gh pr merge *--auto)', 'Bash(node -e "f(1)")', 'Bash(*)'].filter((r) => !wellShaped(r))).toEqual([]);
    expect(['Bash(git push --force*', 'Bash git push', 'Bash()', 'Bash( git status)', 'Bash(git status )', '(git status)',
      'Bash(x) y', ' Bash(x)', 'Bash(x)\n'].filter((r) => wellShaped(r))).toEqual([]);
  });

  it('every allow, ask and deny entry is `Tool` or `Tool(<spec>)`, and the model reads every entry of the tools it models', () => {
    for (const [name, list] of Object.entries({ allow, ask, deny })) {
      expect([name, list.filter((r) => typeof r !== 'string' || !wellShaped(r))]).toEqual([name, []]);
      for (const tool of ['Bash', 'PowerShell', 'Read', 'Edit']) {
        const named = list.filter((r) => r === tool || r.startsWith(`${tool}(`)).length;
        expect([name, tool, named]).toEqual([name, tool, specs(list, tool).length]);
      }
    }
  });

  it('the derived flow strings are the sentinel\'s five exact allows and one adb binary', () => {
    expect(SENTINEL_COMMANDS).toHaveLength(5);
    expect(ADB_PATHS).toHaveLength(1);
  });
});

describe('shadow: the flows the policy test does not pin (green at 1f88913; red when a deny edit catches one)', () => {
  const flows = [
    // CLAUDE.md session start step 3 — .claude/agents/sentinel.md § FILING, the five strings, as
    // the allow list carries them:
    ...SENTINEL_COMMANDS,
    // CLAUDE.md steps 1 and 6, /ship, /merge and its § Checks:
    'git fetch --unshallow',
    'git fetch origin',
    'git merge origin/main',
    'git merge --no-edit origin/main',
    'git push origin HEAD',
    'git ls-remote origin',
    'git branch --show-current',
    'git branch --list',
    'gh pr list --state open',
    'gh pr checks 270',
    'gh pr diff 270 --name-only',
    'gh pr update-branch 270',
    'npm ci',
    'npm run lint',
    'npm run lint:design-system',
    'npm --prefix mobile/KokonadaHealth ci',
    ...ADB_PATHS.map((adb) => `${adb} logcat -d`),
  ];
  for (const cmd of flows) {
    it(`allowed, and never denied under the strict reading: ${cmd}`, () => {
      expect(decide(cmd)).toBe('allow');
      expect(decide(cmd, 'Bash', true)).not.toBe('deny');
    });
  }

  for (const cmd of [
    'gh pr close 270',
    'gh pr close 270 --delete-branch',
    'gh auth status',
    'gh auth status --hostname github.com',
    'gh workflow run ci.yml',
    'gh run cancel 1',
    'gh issue comment 1 --body x',
    'git branch -D x',
    'git -C /x branch --delete --force y',
    'gh pr comment 270 --body-file x',
    'gh pr edit 270 --body-file x',
    'gh pr create --fill',
    'gh pr review 270 --approve',
    `gh api "repos/{owner}/{repo}/commits/\$H/check-runs?per_page=100" --jq '.check_runs[].conclusion'`,
    'gh api repos/o/r/pulls/1',
  ]) {
    for (const tool of ['Bash', 'PowerShell']) {
      it(`${tool}: no longer asks, and prompts under both readings: ${cmd}`, () => {
        expect(decide(cmd, tool)).toBe('prompt');
        expect(decide(cmd, tool, true)).toBe('prompt');
      });
    }
  }

  for (const cmd of [
    'gh api repos/o/r/issues -f title=x',
    'gh api -X DELETE repos/o/r/rulesets/1',
    'gh api repos/o/r/issues -XPOST',
    'gh api --method=PUT repos/o/r/x',
    'gh api repos/o/r/issues -F n=1',
    'gh api repos/o/r/issues --field title=x',
    'gh api --raw-field title=x repos/o/r/issues',
    'gh api repos/o/r/issues --input body.json',
    'gh api graphql -f query=x',
    'gh api -H "Accept: x" graphql --input q.json',
    'gh api -iXPOST repos/o/r/issues',
    'gh secret set X',
    'gh repo delete o/r',
    'gh release create v1 x',
    'gh gist create x',
    'gh auth token',
    'gh auth token --hostname github.com',
    'gh auth login',
    'gh auth login --with-token',
    'gh auth logout -h github.com',
    'gh auth refresh -s delete_repo',
    'gh auth setup-git',
    'gh auth switch --user x',
    'gh auth git-credential get',
    'gh auth status -t',
    'gh auth status -t --hostname github.com',
    'gh auth status --hostname github.com -t',
    'gh auth status --show-token',
    'gh auth status --show-token --hostname github.com',
    'gh auth status --hostname github.com --show-token',
    'gh auth status -at',
    'gh auth status --hostname github.com -ath github.com',
    'gh -X POST api repos/o/r/issues',
    'gh -R o/r secret set X',
    'git credential fill',
    'git -C /x credential fill',
    'gh extension install o/gh-x',
    'gh alias set x "api -X POST repos/o/r/issues"',
    'gh ssh-key add k.pub',
    'gh gpg-key add k.asc',
    'gh variable set X --body y',
    'gh codespace ssh',
    'git diff /dev/null backend/.env',
    'git diff -M --text a b',
    'git diff ~/x y',
  ]) {
    for (const tool of ['Bash', 'PowerShell']) {
      it(`${tool}: a security stop asks under both readings: ${cmd}`, () => {
        expect(decide(cmd, tool)).toBe('ask');
        expect(decide(cmd, tool, true)).toBe('ask');
      });
    }
  }
});
