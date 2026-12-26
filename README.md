# Tayabas City in 3D

A 3D map of Tayabas City, Quezon, Philippines, that runs in the browser. There are two views. **Map** shows the city from above, with the landmarks in six sets, a guided walk through ten of them and a search. **Street** puts you down there: ride a tricycle, a motorcycle or a jeepney yourself, or let a driver take you to a place. The town centre (poblacion) is the most detailed part.

Live page: https://claude.ai/artifact/AbQ9Jzjb7dNrdAwdCfuU2V

## Run it

It is a static site: no build step and no backend. three.js comes from a CDN.

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## What is where

| Folder | What it holds |
| --- | --- |
| `index.html`, `style.css` | Page, menus and About text, including sources and credits |
| `js/` | The map: ground, streets, houses, landmarks, vehicles, driving, traffic |
| `data/` | Map data the page loads |
| `tex/` | Surface photos (CC0) |
| `survey/` | Written notes on the houses, the source of `data/houses.json` |
| `tools/` | Data builders and checks |

See [AGENTS.md](AGENTS.md) for how the code works and how to check a change.

## Sources

Streets, buildings and names come from OpenStreetMap and Overture Maps (Open Database License). The full list of sources and credits is in the About window of the page. Google Street View was used only to look at and compare places; no Google picture is stored here.

## About the history

The project started without git. Commits before 10:37 on 26 December 2026 were made afterwards from saved copies. Each one carries the time its copy was last changed.
