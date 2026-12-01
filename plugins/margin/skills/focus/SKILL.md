---
name: focus
description: Choose exactly which files and folders Claude may read, so it pulls only from the sources the writer picked. Use when the writer runs /margin:focus, or says things like "only use these files", "don't read my other notes", "just look at chapter 3".
argument-hint: "[add <paths> | remove <paths> | on | off | clear]"
allowed-tools: Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/*), PowerShell(node "${CLAUDE_PLUGIN_ROOT}/scripts/*), Glob
---

# Focus: pick which files Claude may read

Run each `node` command below on its own, not joined to another with `&&`, `;` or a pipe: Margin lets its own scripts run without a prompt only when nothing else rides along.

While focus is on, hooks keep Claude's reading inside the picked list. Outside it, the Read and Grep tools are blocked, and so are shell commands that read files (`cat`, `head`, `sed`, `grep -r`, `git grep`, `git show HEAD:<file>`, `rg`, `Get-Content`, `Select-String` and the like), including ones run through `eval`, `Invoke-Expression`, a shell script file or code piped into a shell, and reads through a link or move made earlier in the same command. `git log -p`, `git show` and `git diff` with no path count as a search of the whole repository. Code Margin can't look inside (a script for node or python, `node -e`, a build tool, a PowerShell method call, sed's `e` command) asks the writer first, and so does moving a file from outside the list into it. Shell commands can't change Margin's own files in `.margin/` while focus is on. On Claude Code 2.1.314 or later, commands started with the Monitor tool are checked the same way. Reads from device files such as `/dev/null`, and git commands that print no file contents (`add`, `commit`, `status`, `checkout`), are fine. When a command might read an outside file but Margin can't be sure (another program naming the file, a file name in a variable), the writer is asked first. File and folder names stay visible. Margin's own settings and lists in `.margin/` stay readable; its backups (`.margin/history/`, `.margin/trash/`) don't, since they hold copies of the writer's files. Focus limits what Claude reads, not what it writes, and it doesn't cover files the writer `@`-mentions or MCP tools. A search with no path means Claude's current folder. A focus list that has been set is enforced even in a project where `/margin:setup` was never run.

The writer typed: `$ARGUMENTS`

Before any command that changes focus (anything but `status`), run `node "${CLAUDE_PLUGIN_ROOT}/scripts/settings.mjs" --project "${CLAUDE_PROJECT_DIR}" ensure`. It prints nothing unless it had to set Margin up in this project.

## If they gave a command

Run it with the command and paths they typed, each path in its own double quotes so a name with spaces stays one path, and show the result as is:

`node "${CLAUDE_PLUGIN_ROOT}/scripts/focus.mjs" --project "${CLAUDE_PROJECT_DIR}" <command> "<path>" "<path>"`

For example, `/margin:focus add old drafts/ch 1.md notes` becomes `add "old drafts/ch 1.md" "notes"` when those are the files that exist; check with Glob if you're unsure where one name ends.

Commands: `status`, `add <path...>`, `remove <path...>`, `on`, `off`, `clear`. Adding the first path turns focus on automatically.

While focus is on, only the writer can let Claude read more: `add`, `off` and `clear` work only right after the writer typed `/margin:focus` themselves. If the command says "only the writer can do it" (exit code 3), nothing changed: tell the writer to type the command it shows, exactly as shown. Never try to change focus another way, and never ask them to approve a command that edits `.margin/`. Narrowing (`remove`, `on`, or `add` while focus is off) always works.

Four messages need a word from you. If `add` says `Not found … Nothing was added`, tell the writer in one line which names weren't found; focus is unchanged. If `add` prints a `Note:` line (a folder outside the project, or one that holds the whole project), pass it on as it is, so the writer knows what the list now opens. If `remove` says `Not in the list: …`, those names weren't in the list, so nothing changed for them. If any command begins by saying the focus list was damaged and repaired, keep that message: until the repair, Claude's reading was paused (never its edits), and a copy of the old list is kept in `.margin/`.

## If they gave nothing, or described it in words

1. Show the current state: `node "${CLAUDE_PLUGIN_ROOT}/scripts/focus.mjs" --project "${CLAUDE_PROJECT_DIR}" status`
2. If they described what they want ("just chapter 3 and my interview notes"), find the matching paths with Glob, then confirm the exact list in one short sentence before adding.
3. If they said nothing, list the project's top-level folders and likely draft and notes files, then ask which to include with the AskUserQuestion tool (multiSelect). Offer "Turn focus off" as an option when it's on.
4. Run the matching `add`, `remove`, `on` or `off` command.

## Rules

- Never add paths the writer didn't choose, even if a file looks relevant. Suggest it instead.
- When the guard blocks a read, tell the writer which file you wanted and why, and let them decide whether to add it. Don't try another tool or command to reach it.
- Keep replies short: the resulting list is the answer.
