# TerraRTS v0.1

TerraRTS is a single-player browser strategy game on Frontier Basin. Build an economy, expand your territory and launch a rocket. Build up a compact settlement or scout for new deposits. Alien encounters are local, and a peaceful route can win.

## Run locally

Use Node.js 20.19+ on the 20.x line, or Node.js 22.12 or later.

```sh
npm ci
npm run dev
```

Open the Vite URL and choose **Start match**. Start with a surveyed Iron Mine, a Terraformer for Forestry and a Blacksmith for tools. The rocket tracker lists the materials and build times for each stage. Residences unlock upgrades, a Barracks recruits units, and Defence Towers protect contested sites.

- Pan with WASD or the arrow keys. Scroll to zoom at the pointer. Click the minimap or focus it and press the arrow keys to recenter the camera.
- Click to select or build, drag to select units, and right-click to move or attack. Press A for attack-move and Esc to clear selection or exit build mode.
- Press Space to pause. Use the match toolbar to switch between 1× and 2× or restart. Open **Production overview** for recent output and input use and **Map overlays** for the map legend.
- Select a building to inspect its work, requirements, upgrade or repair options. The menu has an optional first-match panel and a separate combat sandbox.

## Verify and build

```sh
npm run typecheck
npm test
npm run benchmark
npm run benchmark -- /tmp/terrarts-benchmarks.json
npm run build
npm run preview
```

The benchmark uses the game simulation and prints a strategy and combat summary. Pass a file path to export actions, event and stock samples, payback observations, and profiling data as JSON.

Serve the contents of `dist/` using any static HTTP server. The production build uses relative asset URLs and can run under a subdirectory. No backend is required.

See the [release notes](docs/RELEASE.md), [benchmark report](docs/BALANCING.md), [acceptance report](docs/ACCEPTANCE.md), and [roadmap](docs/ROADMAP.md). The [economy](docs/ECONOMY.md), [playthrough](docs/PLAYTHROUGH.md), and [architecture](docs/ARCHITECTURE.md) document the game rules and implementation.
