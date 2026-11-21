---
description: Prove the website is unaffected by the current app changes
---
1. Run `npm run build` and report pass/fail.
2. Run `git status` and `git diff --stat`. List every changed file OUTSIDE `src/native/`, `docs/`, `scripts/`, `android/`.
3. For each such file, show the exact lines changed and confirm they are guarded by `isNativePlatform()` or are
   no-ops on the website. If any change could alter website behaviour, say so clearly and propose reverting it.
4. Finish with one line: "Website unaffected" or the list of risks.
