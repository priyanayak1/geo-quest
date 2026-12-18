# 🌍 GeoQuest

A colourful geography game that **remembers what you know**. Built-in spaced repetition brings back the places you miss more often, so they stick.

**🎮 Play now:** https://priyanayak1.github.io/geo-quest/  
**📦 Source code:** https://github.com/priyanayak1/geo-quest

## Games
| | Mode | What you do |
|---|---|---|
| 🏛️ | **Capitals** | World or per continent · multiple choice or typing (typos accepted) · both directions |
| 🗺️ | **Map Quiz** | Find or name countries (world / per continent) and states for 🇺🇸 USA, 🇲🇽 Mexico, 🇨🇦 Canada, 🇮🇳 India, with a capital follow-up after each correct state |
| 🚩 | **Flags** | Flag → country, or country → pick the flag |
| 🌊 | **Rivers** | 49 major rivers on the map · mouths · countries · fun facts |
| 🦐 | **Krillion Geography** | 7 timed prompts; rarer valid answers score more · Daily Dive + 30 practice packs |
| 🔤 | **Atlas Duel** | Country word-chain vs a bot · 3-min turns · capital bonus · hints · A–Z tally board |
| 🧭 | **Country Hop** | Shortest land route between two countries, drawn live on the map |

## How the memory works
Every fact (e.g. "capital of Peru", "Texas on the map") is a card scheduled with an SM-2 style algorithm. Your progress is saved in your browser's `localStorage`. Use **Me → Export/Import** to back it up or move it to another device.

## Develop
```bash
npm install
npm run dev     # http://localhost:5173/geo-quest/
npm test        # unit + data checks
npm run build
```
Map data comes from [Natural Earth](https://www.naturalearthdata.com/) (public domain) and `world-atlas`. City options for the capitals quizzes come from Natural Earth populated places (`scripts/prep_cities.py`). Country data comes from `world-countries`, and flags from `flag-icons`. The scripts in `scripts/` regenerate `public/geo/*.json` and `src/data/countries.json`.

Pushing to `main` deploys to GitHub Pages through `.github/workflows/deploy.yml`.
