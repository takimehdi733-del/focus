# VANTA

A quiet, local-first focus room. Strictly black and white, with an abstract 3D particle mesh behind everything that reacts to the sound in the room.

Live: https://takimehdi733-del.github.io/focus/

## Run

```bash
npm install
npm run dev
```

Build for production with `npm run build`, preview with `npm run preview`.

## Deploy to GitHub Pages

Every push to `main` builds and deploys through GitHub Actions (`.github/workflows/deploy.yml`).

First time only: open the repository on GitHub, go to **Settings → Pages**, and set **Source** to **GitHub Actions**. Then push to `main` or run the workflow manually from the Actions tab.

The app is built with a relative base, so it works at both a root domain and a project path such as `https://<user>.github.io/<repo>/`.

History, tasks, goals, and sound settings live in `localStorage`, which is scoped to the exact origin. Data from your local `localhost` session does not carry over to the hosted site.


## What is inside

- **Timer** — drag the ring around the clock to set any length from 1 minute to 4 hours, with a deadline candle that burns down as the clock runs out. A calm saxophone phrase marks the moment the timer reaches zero.
- **Pomodoro** — choose how long each focus block and break should be, then work in rounds. A break starts on its own when the focus block burns out, and you can skip it whenever you are ready to return.
- **Display settings** — choose a split room, a clock-only room, a candle-only room, or a stacked layout. Task prompts, helper notes, and the mode switcher can be hidden for a quieter screen; the choice is saved on your device.
- **Task list** — keep a short, quiet list of what is still asking for you. Check things off, rename them, and send any open task straight into the focus room. When a focused timer or pomodoro block finishes, the matching task is checked off automatically.
- **Calendar** — a six-week month view of focus time and checked-off tasks. Each day fills in as you work, and stepping into a date shows its sessions, wins, and goal target if one lands there.
- **Chrono** — an untracked stopwatch for open-ended work.
- **Flowtime** — start, work until you naturally stop, then log the block. Insights compare the average uninterrupted block week over week.
- **Sound room** — CC0 field recordings from Freesound for white/pink/brown/green noise and layered rain, wind, ocean, fire and night, each with its own volume, plus binaural beats and isochronic tones generated in the browser. Add a free Freesound API key in the app to search and swap in other CC0 recordings. No accounts required.
- **Goal roadmap** — name the goal, write the steps that get you there, and Vanta turns your list into a dated roadmap. Tick steps off as you finish; progress is saved on your device.
- **Insights** — weekly totals, average flow block, longest block, streak, eight-week heatmap, and a session log.

## Good to know

- Everything is stored in `localStorage`. There is no server, auth, or telemetry.
- The display layout, task prompts and helper notes persist under `vanta.display.v1`.
- Your pomodoro focus and break lengths persist under `vanta.pomodoro.v1`.
- The task list persists under `vanta.todos.v1`.
- The calendar is drawn from logged sessions, checked-off tasks, and the goal target date; it stores nothing extra.
- Sound switches reset to off on reload so the browser never autoplays audio. Per-sound volumes and presets persist.
- Binaural beats need headphones. Isochronic tones do not.
- Timer, pomodoro and flow sessions are logged. Chrono is deliberately not counted.
- Sample history can be loaded from Insights to preview the charts; it replaces current history.
- The bundled sound loops are stored under `public/sounds/` so the app works offline after the first load. An optional Freesound API key is kept in `localStorage` only.

## Sound credits

The bundled loops are CC0 recordings from [Freesound](https://freesound.org/), trimmed and loudness-normalized:

- White noise — [Timbre, sound 843519](https://freesound.org/people/Timbre/sounds/843519/)
- Pink noise — [JarredGibb, sound 249314](https://freesound.org/people/JarredGibb/sounds/249314/)
- Brown noise — [Hinoirocks, sound 242513](https://freesound.org/people/Hinoirocks/sounds/242513/)
- Green noise — band-passed version of the JarredGibb CC0 pink noise above
- Rain — [richwise, sound 584945](https://freesound.org/people/richwise/sounds/584945/)
- Wind — [NomadApe, sound 444921](https://freesound.org/people/NomadApe/sounds/444921/)
- Ocean — [PospecStudio, sound 621786](https://freesound.org/people/PospecStudio/sounds/621786/)
- Fire — [NickTayloe, sound 813328](https://freesound.org/people/NickTayloe/sounds/813328/)
- Night — [Nox_Sound, sound 637083](https://freesound.org/people/Nox_Sound/sounds/637083/)
- Timer completion saxophone — [iluppai, sound 100475](https://freesound.org/people/iluppai/sounds/100475/)

## Stack

React 19, TypeScript, Vite, raw WebGL for the mesh, Web Audio for sound. No chart, animation, or audio libraries.
