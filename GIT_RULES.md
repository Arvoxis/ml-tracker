# Git Rules — ML Experiment Tracker

Everyone on the team follows this. It's short on purpose. If you're new to git, just follow the steps literally — you don't need to understand git deeply to work safely here.

---

## The 3 rules that matter most

1. **Never commit directly to `main`.** Always work on your own branch.
2. **Always `git pull origin main` before starting new work.** This prevents 90% of problems.
3. **Never commit the `.env` file.** It has our Supabase secret keys.

Everything below is detail. If you only remember these three, you'll be fine.

---

## Who owns what

| Person | Folder | Don't edit anyone else's folder |
|---|---|---|
| A | `/db` | If you need a change in someone else's folder, open a GitHub Issue and ask them |
| B | `/backend` | |
| C | `/frontend` | |

Shared files (`docker-compose.yml`, `README.md`, `.env.example`) — anyone can change, but always via a PR.

This split means we almost never edit the same file, so merge conflicts should be rare.

---

## One-time setup

Do this once on your machine. **Everyone must do this or your commits won't show up on your GitHub profile.**

```bash
git config --global user.name "Your Name"
git config --global user.email "the-email-on-your-github-account@example.com"
```

The email **must match** the email on your GitHub account, otherwise your work won't count as your contribution.

Then get the code:

```bash
git clone <repo-url>
cd ml-tracker
```

---

## The everyday workflow

This is the loop you repeat for every piece of work. Copy-paste it.

### Step 1 — Get the latest code

```bash
git checkout main
git pull origin main
```

Do this **every time** before starting something new. Don't skip it.

### Step 2 — Make your own branch

```bash
git checkout -b feat/b/run-logging-api
```

(See naming rules below.)

### Step 3 — Do your work, then commit

```bash
git add .
git commit -m "feat(backend): add run logging endpoint"
```

Commit whenever something works — not once at the end. Small, frequent commits are good.

### Step 4 — Push your branch

```bash
git push -u origin feat/b/run-logging-api
```

(After the first push on a branch, plain `git push` is enough.)

### Step 5 — Open a Pull Request

Go to GitHub, you'll see a green "Compare & pull request" button. Click it.

- Title: same format as your commit message
- Description: what you changed, why, and how to test it
- If it fixes an issue, write `Closes #7` in the description

### Step 6 — Get 1 approval, then merge

Someone else on the team reviews it and approves. Then click **"Squash and merge"**, and delete the branch when GitHub offers.

### Step 7 — Go back to step 1

```bash
git checkout main
git pull origin main
```

---

## Branch names

Format:

```
type/person/short-description
```

- **type** — only `feat` or `fix`
- **person** — `a`, `b`, or `c`
- **description** — lowercase, hyphens between words, 2–4 words

Examples:

```
feat/b/run-logging-api
feat/a/alert-engine-trigger
feat/c/leaderboard-page
fix/a/rogue-trigger-stddev
fix/b/duplicate-dna-error-code
fix/c/comparison-null-crash
```

---

## Commit messages

Format:

```
type(scope): short description
```

- **type** — only `feat` or `fix`
  - `feat` = you added or changed something
  - `fix` = you corrected something that was broken
- **scope** — `db`, `backend`, `frontend`, `docker`, or `docs`
- **description** — lowercase, starts with a verb in command form ("add", not "added"), no full stop

Good:

```
feat(backend): add DNA hash check before run creation
feat(db): add rogue run detector trigger
feat(frontend): add leaderboard table with live ranking
fix(backend): return 409 instead of 500 on duplicate DNA
fix(db): correct partition in stddev window function
feat(docs): add API contracts reference
```

Bad — do not do this:

```
update
final
changes
asdf
fixed bug
Added the new backend file for runs and also changed the db and frontend
```

**One commit = one logical change.** Don't bundle three unrelated things into one commit.

Note: we only use `feat` and `fix`. Setup, docs, and config changes all go under `feat` with the right scope. Don't overthink which one to pick.

---

## About commit count

Our commit history is part of what gets graded, so it should look active and professional.

The right way to get there: **commit every time something works.** If you follow that habit naturally, you'll end up with plenty of commits and each one will look meaningful.

Do **not** make empty or pointless commits to inflate the number. It's obvious in the log and it looks worse than having fewer commits.

---

## Never commit these

Our `.gitignore` handles most of it, but be aware:

- `.env` — **contains our Supabase secret keys**
- `node_modules/`
- `venv/`, `__pycache__/`, `*.pyc`

If you ever accidentally commit a secret key: **tell the team immediately.** We rotate the key in Supabase. Deleting the commit is not enough — it stays in the history.

To share config, edit `.env.example` instead (it has empty placeholder values, no real secrets).

---

## Issues and tasks

- Every task should be a GitHub Issue
- Label it `person-a` / `person-b` / `person-c` and `week-1` … `week-6`
- Mention the issue number in your PR (`Closes #12`)

This gives us a clear record of who did what, which is useful if we're asked about individual contribution.

---

## If you mess up

Don't panic and don't try random commands you found online. Ask in the group chat first. Here are the safe fixes for common situations:

**"I made changes on `main` by accident, I haven't committed yet"**
```bash
git stash
git checkout -b feat/b/my-work
git stash pop
```
Your changes move to a new branch.

**"I committed to `main` by accident, I haven't pushed yet"**
```bash
git branch feat/b/my-work    # save your work to a new branch
git reset --hard origin/main # reset main back to normal
git checkout feat/b/my-work  # continue on your branch
```

**"I want to undo my last commit but keep my changes"**
```bash
git reset --soft HEAD~1
```

**"My branch is behind main and GitHub says there's a conflict"**
```bash
git checkout main
git pull origin main
git checkout your-branch-name
git merge main
```
Then fix the conflicted files (git marks them with `<<<<<<<` and `>>>>>>>`), then commit.

**"I don't know what state I'm in"**
```bash
git status
```
This is always safe to run and usually tells you what to do next.

---

## Quick command cheat sheet

| What you want | Command |
|---|---|
| Which branch am I on / what changed | `git status` |
| Get latest main | `git checkout main` then `git pull origin main` |
| New branch | `git checkout -b feat/b/thing` |
| Switch branch | `git checkout branch-name` |
| Stage everything | `git add .` |
| Commit | `git commit -m "feat(backend): add thing"` |
| Push (first time on a branch) | `git push -u origin branch-name` |
| Push (after that) | `git push` |
| See recent commits | `git log --oneline -10` |
| List branches | `git branch` |

---

## Daily rhythm

- Pull `main` before starting work
- Commit whenever something works
- Push at least once a day, even if the feature isn't finished (pushing to *your own branch* is always safe)
- Keep PRs small — a huge PR won't get a real review from anyone
