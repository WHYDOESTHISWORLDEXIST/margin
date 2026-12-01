// PreToolUse hook for Bash and PowerShell.
// 1. In every project: Margin's skills pre-approve running Margin's own scripts, so a
//    command that runs one of them must be just that (shell-check.marginInvocation);
//    anything more asks.
// 2. While a focus list is on (or damaged): keeps shell commands inside it too. Only
//    then is the command parsed in full (shell-check.decide).
//   deny  a known reader (cat, head, grep, Get-Content, ...) names an existing file
//         outside the list, a recursive search covers more than the list, or the
//         command would change Margin's own files (.margin/);
//   ask   code Margin can't look inside (a script, node -e, a build tool, a PowerShell
//         method call), an unknown program naming a file outside the list, or a
//         reader whose file can't be worked out ($VAR, a pipe);
//   allow everything else: listing names, echo/printf, Margin's own scripts.
// It never blocks a command because of its own failure: it asks instead.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readStdinJson, projectDir, toolCwd, focusPath, marginDir, readFocus, focusRules, appendLine } from './lib.mjs';

const input = readStdinJson();
const command = input.tool_input && input.tool_input.command;
if (typeof command !== 'string' || !command.trim()) process.exit(0);
const dialect = input.tool_name === 'PowerShell' ? 'powershell' : 'bash';
const scriptsDir = path.dirname(fileURLToPath(import.meta.url));

function answer(decision, reason) {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: decision, permissionDecisionReason: reason }
  }));
  process.exit(0);
}

// A cheap look first: only a command that names Margin's scripts folder is parsed.
function mentionsScripts(text) {
  const fold = (s) => (process.platform === 'win32' || process.platform === 'darwin' ? s.toLowerCase() : s);
  const flat = fold(text.split('\\').join('/'));
  const dirs = [scriptsDir];
  try { dirs.push(fs.realpathSync.native(scriptsDir)); } catch { /* the folder itself is enough */ }
  return dirs.some((d) => flat.includes(fold(d.split('\\').join('/'))) || (process.platform === 'win32' &&
    flat.includes(fold(d.split('\\').join('/').replace(/^([a-zA-Z]):/, (m, l) => `/${l.toLowerCase()}`)))));
}

const root = projectDir(input);
const cwd = toolCwd(input, root);

if (mentionsScripts(command)) {
  try {
    const { marginInvocation } = await import('./shell-check.mjs');
    const problem = marginInvocation(command, { dialect, cwd, scriptsDir });
    if (problem) answer('ask', problem);
  } catch (err) {
    answer('ask', `Margin couldn't check this command, which runs one of its own scripts (${err && err.message}). Allow it only if you asked for it.`);
  }
}

if (!fs.existsSync(focusPath(root))) process.exit(0);
const focus = readFocus(root);
if (focus.state !== 'damaged' && !focus.enabled) process.exit(0);

const rules = focusRules(root, input, focus);

try {
  if (process.env.MARGIN_TEST_FAIL === 'shell-guard') throw new Error('simulated failure (test only)');
  const { decide } = await import('./shell-check.mjs');
  const result = decide(command, { dialect, cwd, scriptsDir, root, rules });
  if (result) answer(result.decision, result.reason);
} catch (err) {
  try { appendLine(path.join(marginDir(root), 'errors.jsonl'), { time: new Date().toISOString(), hook: 'shell-guard', error: String(err && err.message) }); } catch { /* nothing more to do */ }
  answer('ask', `Margin's focus check couldn't read this command (${err && err.message}). Allow it only if it stays within the focus list (${rules.list}).`);
}

process.exit(0);
