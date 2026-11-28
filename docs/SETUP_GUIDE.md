# Setting up Anno Mundi on your computer

This guide gets you from nothing to a working project with Claude Code in about an hour. You do this once. After that, your weekly routine is the short list in Part 5.

You need: a Windows 10/11 or macOS 13+ computer, an internet connection, and a paid Claude plan (Pro, Max, Team or Enterprise). The free Claude plan does not include Claude Code.

Each step says what to do and what you should see. If what you see is different, copy the exact text on screen and paste it to Claude (in Claude Code once it is installed, or in the Claude app before that).

---

## Part 1 — Accounts

**Step 1. Create a GitHub account** (skip if you have one).
1. Go to https://github.com/signup and follow the steps.
2. Choose the free plan.
3. You should end up on your GitHub dashboard with your username in the top-right menu. Write your username down.

> **Why GitHub?** It stores every version of the project (so nothing is ever lost) and publishes the playable game to a web address for free.

---

## Part 2 — Install three programs

### On Windows

**Step 2. Install Git.**
1. Go to https://git-scm.com/downloads/win and download "Git for Windows" (64-bit).
2. Run the installer and accept every default by clicking **Next** until **Install**.
3. Check: open the Start menu, type `PowerShell`, open **Windows PowerShell**, and type:
   ```
   git --version
   ```
   You should see something like `git version 2.x.x`.

**Step 3. Install Node.js 24 LTS.**
1. Go to https://nodejs.org/en/download and download the **LTS** installer for Windows (version 24).
2. Run it and accept the defaults.
3. Close PowerShell, open it again, and type:
   ```
   node --version
   ```
   You should see `v24.` followed by more numbers.

**Step 4. Install Claude Code.** In PowerShell, paste:
```
irm https://claude.ai/install.ps1 | iex
```
Then close PowerShell, open it again, and type:
```
claude --version
```
You should see a version number followed by `(Claude Code)`. If it says `claude` is not recognised, see https://code.claude.com/docs/en/troubleshoot-install.

### On macOS

**Step 2. Install Git.** Open **Terminal** (press Cmd+Space, type `Terminal`, press Enter) and type:
```
git --version
```
If Git is missing, macOS offers to install the "command line developer tools". Click **Install** and wait. Run `git --version` again; you should see `git version 2.x.x`.

**Step 3. Install Node.js 24 LTS.** Go to https://nodejs.org/en/download, download the **LTS** macOS installer (version 24), and run it. Close and reopen Terminal, then type `node --version`. You should see `v24.` followed by more numbers.

**Step 4. Install Claude Code.** In Terminal, paste:
```
curl -fsSL https://claude.ai/install.sh | bash
```
Close and reopen Terminal, then type `claude --version`. You should see a version number followed by `(Claude Code)`.

Source for Step 4: Claude Code's installation docs, https://code.claude.com/docs/en/install.md (checked 28 November 2026).

---

## Part 3 — Create the project

**Step 5. Create an empty repository on GitHub.**
1. Go to https://github.com/new.
2. Repository name: `anno-mundi`.
3. Visibility: **Public** (see the note below), unless you decided otherwise in the Phase 0 questions.
4. Leave "Add a README" and the other boxes **unticked**.
5. Click **Create repository**. You should see a page titled "Quick setup".

> **Public or private?** On a free GitHub account, GitHub Pages (the free web hosting) works only for public repositories, and automated test minutes are free for public repositories. Public means anyone can read the code and data. If you want it private, a paid GitHub Pro plan is needed for Pages. This is question 2 in `PHASE0_REPORT.md`.

**Step 6. Put the project on your computer.** In PowerShell (Windows) or Terminal (Mac), type these one at a time, replacing `YOUR-USERNAME`:
```
cd ~
git clone https://github.com/YOUR-USERNAME/anno-mundi.git
cd anno-mundi
```
You should now be "inside" an empty `anno-mundi` folder. (Git may warn that you cloned an empty repository; that is expected.)

**Step 7. Add the Phase 0 files.** Unzip the Phase 0 kit you downloaded from Claude and copy everything inside it (`CLAUDE.md`, `PROGRESS.md`, the `docs` folder and the `spike` folder) into the `anno-mundi` folder. On Windows the folder is `C:\Users\<you>\anno-mundi`; on a Mac it is in your home folder.

**Step 7b. Add the brief.** Open the "Anno Mundi — Build Prompt v2" doc in Claude, use its **Export** menu → **Markdown**, and save the file as `docs/BRIEF.md` inside the project, replacing the placeholder of that name. Open the file and check it starts with "# Anno Mundi — Build Prompt v2".

**Step 8. Start Claude Code.** In the same window, inside the `anno-mundi` folder, type:
```
claude
```
The first time, a browser window opens so you can sign in with your Claude account. After signing in, you should see Claude Code waiting for your message in the terminal.

**Step 9. Give Claude Code its first instruction.** Paste this:
```
Read CLAUDE.md, PROGRESS.md and docs/PHASE0_REPORT.md. I have read the Phase 0 report. My answers to the questions are: [write your answers]. Make the first commit of these files and push them to GitHub, explaining each step to me. Do not start Phase 1 until I write "approved".
```
Claude Code will ask permission before running commands. Read what it wants to do; approve when it matches what it said.

---

## Part 4 — Turn on the website (after Phase 1 creates the deploy workflow)

**Step 10.** On GitHub, open your repository → **Settings** → **Pages** (left menu). Under "Build and deployment", set **Source** to **GitHub Actions**. Claude Code will tell you when this is needed.

After the next push, your game is at:
```
https://YOUR-USERNAME.github.io/anno-mundi/
```

---

## Part 5 — Your weekly routine

1. Open PowerShell or Terminal, then:
   ```
   cd ~/anno-mundi
   claude
   ```
2. Ask: `Read CLAUDE.md and PROGRESS.md and tell me where we are.`
3. Work through the current phase with Claude Code.
4. At the end of a phase, open the website, follow `docs/PLAYTEST_PHASE_N.md` click by click, and tell Claude Code what you saw.
5. If you are happy, write `approved`. Claude Code tags the phase so it can always be restored.

## If something breaks

- **The game website shows an old or broken version:** tell Claude Code "The deployed site is broken; here is what I see: …". Every phase is tagged, so it can restore the last good version.
- **To roll back to the end of a phase yourself**, ask Claude Code: `Roll back main to the tag phase-N and explain what will be lost.` It will show you before doing anything.
- **Claude Code itself misbehaves:** run `claude doctor` in the terminal and paste the output to Claude.
- **You are stuck for more than 15 minutes:** stop, write down what you did, and ask Claude. Nothing you do in this project is irreversible as long as the files are on GitHub.

---

## Part 6 — Running the game on your own computer (optional)

You never need this to playtest (the website is enough), but it is handy for trying changes before they are pushed.

1. In Terminal, inside the project folder (`cd ~/anno-mundi`), install the project's building blocks once:
   ```
   npm install
   ```
   You should see a line ending in `packages` and no red `ERR!` lines. (A few yellow `warn` lines are normal.)
2. Start the game:
   ```
   npm run dev
   ```
   You should see `Local: http://localhost:5173/`. Open that address in Chrome. Press **Ctrl+C** in Terminal to stop.
3. Run the automatic checks (the same ones GitHub runs on every push):
   ```
   npm test
   npm run validate-data
   ```
   Each should end with a line saying everything passed.
4. Measure map speed on your machine (needs `npx playwright install chromium` once, about 150 MB):
   ```
   npm run build
   npm run measure-pan
   ```
   You should see two `PASS` lines with frames per second and the slowest frame.
5. Rebuilding the map from the raw geodata (`npm run bake-map`) downloads about 550 MB the first time and takes about two minutes. Only needed when settlements or map rules change; Claude Code does this.
