# Playtest checklist — Phase 15b (less clicking, steady pacing)

About 30 minutes. Phase 15b lives on its own branch until you approve it, so it runs on your Mac, not on the public site. This phase adds:
- standing orders (policies) for towns;
- templates for building queues and armies;
- an advisor from your court;
- more events in the later centuries.

Old saves still load.

## Start the game on your Mac
1. Open **Terminal** (Cmd+Space, type `Terminal`, press Enter).
2. Paste these lines one at a time and press Enter after each:
   ```
   cd ~/anno-mundi
   git checkout phase-15b
   npm install
   npm run dev
   ```
   You should see a line with `http://localhost:5173`.
3. Open **http://localhost:5173** in Chrome. When you are finished, go back to Terminal and press **Ctrl+C** to stop the game.

## A. The advisor (5 min)
1. Start a **New game** as the Byzantine Empire.
2. A card appears at the bottom left, beside the outliner. It shows a portrait and the name of a member of your court, with one short piece of advice, for example "Order is close to breaking in Trani, Bari, Ragusa +4…". "2 more" means more advice is waiting.
3. Click **Show me**. The town the advice is about opens.
4. Click **Noted**. The next piece of advice takes its place. A noted piece comes back only if the situation changes (for example, a different town starts rioting).
5. Click the small **▾**. The card folds into a round portrait with a number. Click it to open it again.
6. Click **Switch off**. The card disappears. Open **Settings** (the gear at the top right). **Advisor's hints** is now unticked. Tick it to bring the advisor back.
7. The tutorial game (title screen → **Tutorial**) still shows its checklist, not the advisor.
8. Compare: `docs/mockups/phase15b/advisor.png` and `advisor_screen.png`.

## B. Town policies (10 min)
9. Click **Thessaloniki**. Under the tax buttons there is a **Policy** row.
10. Choose **Make money**. A line explains what it does ("High tax while order allows; builds markets, ports and roads").
11. Click **Whole realm…**. Under it:
    - **Every town without its own:** choose **Grow**;
    - **Spend up to 50% of income:** a slider for how much of each turn's income the automated towns may spend. The treasury never goes below five turns of expenses.
12. Every town now runs itself. In the **Outliner** on the left, towns on a policy carry a small seal; hover over it to read "On a policy: runs itself".
13. Click **End turn**, then press **T** for the turn summary. It says what the towns did and why, for example:
    - "Adana (grow): began building Farms."
    - "Tax lowered for their policy or for order in 40 towns: Adana, Adrianople, Amaseia and 37 more."
    - In the first turn there is no income yet, so towns may only change taxes.
14. End a few more turns. Towns build by themselves, one building at a time, within the share you set. If the share ran out, one line says so.
15. Set one town to **By hand**. It stays yours even with a realm-wide policy.
16. Compare: `docs/mockups/phase15b/policy_panel.png` and `policy_summary.png`.

## C. Templates (5 min)
17. In a town, queue one or two buildings.
18. Click **Save this building queue as a template…**, type a name (for example "Trade town") and click **Save**.
19. Open another town. In **Templates**, choose **Build: Trade town** and click **Apply**. You should see "Queued 2." Anything that cannot be built there is skipped and named with the reason, for example "Queued 1; skipped Ports (…)".
20. Select one of your armies. At the bottom of the army panel, click **Save this army's make-up as a template…**, name it and save.
21. In a town, choose **Recruit to: [name]** and click **Apply**. The town trains only the units it does not already have in its garrison or training queue.
22. Templates are kept in this browser, so they are there in your next game too. **Delete** removes one.

## D. Later centuries (3 min)
23. Realm events used to stop by 1200. There are now ten everyday events for every realm, 1000–1500:
    - a year of plenty;
    - a lean harvest;
    - merchants seeking privileges;
    - a learned traveller;
    - a land dispute;
    - fire in the capital;
    - captains asking for pay in wartime;
    - the heir's education;
    - travellers on the roads;
    - floods.
24. You will meet one every few years. The picture is drawn in your own culture's style. Play on for 20–30 turns as any realm and check that one appears with two or three choices.

## E. Tell me
- Is the advice useful, or too chatty? Is anything wrong or missing?
- Do the policies do what you would do? Is 50% a good default share?
- Are templates easy to find and use?
- Do the new everyday events feel right, or too frequent?

When you are happy, write **"approved"**.
