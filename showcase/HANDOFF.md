# Showcase: what is left (for the big PC)

Recordings and the bento motion video for the ADV case study. All data is mocked (user "Alex",
`harness/fixtures.json`); nothing here talks to the live server.

## Contents

| Folder | What |
|---|---|
| `clips/` | App clips 01-08 (mp4), recorded with `harness/record.py` |
| `bento/` | OLD bento render (`grid_120.mp4`, `grid_60.mp4`): still has 9 frame jumps (xpweek, finish). Re-render it. |
| `bento-src/` | Bento source: `index.html` (18 DreamShape cards, pure `draw(t)`), `scripts/` render, smoothness check, encode |
| `harness/` | Playwright harness: `record.py` (clips), `gif.sh` (mp4 to gif), fixtures, perf and smoothness helpers |
| `qa/` | Contact sheets checked on 2026-12-05 |

## Still to do

1. **Re-render the bento video** (the xpweek and finish jumps are fixed in `index.html`):
   ```
   cd showcase/bento-src
   python scripts/render.py            # 2880 frames at 120 fps into frames/ (about 1.5 GB)
   python scripts/smoothness.py frames > smooth.log   # no spike > 4x the neighbours' median
   bash scripts/encode.sh frames ../bento             # grid_120.mp4 + grid_60.mp4
   ```
   `render_range.py --start A --end B --workers N` renders a slice and skips frames already on disk.
   The laptop ran out of memory at 2 workers; the big PC can take more.
2. **Re-record clip 05** (PR sheen now moves with transform):
   `npm run build && npx vite preview --port 5182`, then from `showcase/harness`:
   `DS_OUT=../clips python record.py 5`
3. **GIFs** of the best two: `bash gif.sh ../clips/07-habit-tick-mobile.mp4 ../clips/07-habit-tick-mobile.gif`
   and the same for `05-workout-pr-rank-up-mobile`.
4. Run `smooth.py` on the app clips too (not done yet).
5. **Finance tracker renders** for the second case study (repo MrBeardman/finance-tracker): same method, mocked
   household (no real names, amounts or accounts), mobile clips of adding an expense, the settlement and the
   budget chart.

Then copy the final webp stills, mp4s and gifs into the ADV website branch `cases/private-apps`
(`public/media/cases/fitness-app/`, `public/media/cases/household-budget/`).

## Known small issues in the app (seen in the clips)
- Profile blocks for 60-100 ms on a tab switch; the bottom nav dims a little during the skeleton crossfade.
- "0-day streak" shows for a moment while the number rolls up.
- Desktop clips run at about 30 fps.

## Deploy (separate)
Code is pushed to `hostinger-migration`. Hostinger's GitHub link no longer sees the repo: reconnect GitHub
(MrBeardman) in hPanel (site deepskyblue-parrot-808935.hostingersite.com, Advanced, Git), then deploy:
node 22, express, build script `build`, entry `dist-server/index.js`, output directory `.`.
