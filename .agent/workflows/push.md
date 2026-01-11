---
description: Automatically stage, commit, and push changes to GitHub with a generated message
---

// turbo-all

1. Check the current git status to identify changes.
   `git status`

2. Add all changes to the staging area.
   `git add .`

3. Commit the changes with a GENERATED message.
   Analyze the changes from 'git status'. Generate a concise, clear, and conventional commit message (e.g. 'feat: add feature', 'fix: resolve issue'). DO NOT ask the user. Run the command immediately.
   `git commit -m "feat: [generated message]"`

4. Push the changes to the current branch.
   `git push origin HEAD`
