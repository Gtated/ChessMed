# Automating app changes with Claude Code (Windows)

One-time:
1. Copy everything in this zip into C:\Users\Ganesh\Downloads\chessmed-source (keep the .claude folder).
2. Open Command Prompt in that folder (type cmd in the File Explorer address bar) and run:
     git init            (skip if it already says it is a repository)
     git add -A
     git commit -m "checkpoint before claude code"
   If git is not recognised, install Git for Windows and reopen the terminal.
3. Run:  claude    -> choose "Claude account" login and sign in with your Pro account.

Every session:
- cmd in the project folder -> claude
- Paste the first prompt from docs\TASK-1-first-prompt.md (later: describe the next change, attach a screenshot
  by dragging the image into the terminal window).
- When Claude finishes, type /check-website then /android-build.
- Open the app on the emulator/phone and send feedback or screenshots back to Claude.
- Happy with it?  git add -A  and  git commit -m "what changed". Not happy?  git checkout .  to undo uncommitted changes.

Tips: ask for one screen at a time. Use /clear between unrelated tasks. If it asks permission for something not
in .claude\settings.json, read the command before you allow it. Never use --dangerously-skip-permissions.
