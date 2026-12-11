# Chicotada 2026

Multiplayer football management game for friends, in the spirit of the classic **Elifoot 98**. Each player manages a club through full seasons: a 5-division league and a cup, live match broadcasts, transfers, auctions, finances, tactics and a manager career (with the famous *chicotada*, the manager sacking).

Personal project. The rules follow Elifoot 98 as closely as possible; design decisions are documented in [DECISOES.md](DECISOES.md) and the task list in [TAREFAS.md](TAREFAS.md) (both in Portuguese).

## Features

- Real-time multiplayer over Socket.IO (played with friends over a private network)
- Match engine with strength, morale, hidden attributes, cards, injuries, substitutions and penalties
- Shared live broadcast of each round, with pause
- Transfer market with filters, offers, renewals, auctions and direct purchases
- Finances: ticket sales, wages, loans, stadium and prizes
- 10 formations, manager career with job offers and a ranking, computer-controlled managers
- Season summary, statistics, honours and saved games with backups
- "Stadium" design in the club's colours, with dark mode

## Tech

React 18 · Vite · Node.js · Express · Socket.IO · npm workspaces (`client` and `server`)

## Running

```bash
npm install
npm run dev      # server and client in development mode
npm run jogar    # production build served on port 5173
```

### Game data

The squads (`server/dados/equipas.json`) and the referee list (`server/dados/arbitros.json`) are **not included** in this repository, because they come from third-party sources. To generate the squads, save the Transfermarkt "club profile" pages into a `Planteis_Transfermarket/` folder at the project root and run:

```bash
npm run importar -w server
```
