# Shuttle HTTP Proxy Mines Game

This project hosts a Mines game UI served by a simple Express proxy server.

## Prerequisites
- Node.js 18+ and npm installed on your machine.

## Setup (download or clone)
1. **Download the code**: Either clone this repository or download it as a ZIP and extract it.
2. **Install dependencies**: From the project root, run:
   ```bash
   npm install
   ```

## Run the server
Start the Express server (serves the Mines UI and mounts the proxy at `/p`):
```bash
npm start
```
The server listens on port `3000` by default. Set `PORT=<your_port>` before the command to change it.

## Open the game
After the server starts, visit:
```
http://localhost:3000
```
The Mines interface loads from the `public/` folder.

## Proxy usage (optional)
The proxy endpoint rewrites requests at `/p` to the target URL provided in the `url` query parameter. For example:
```
http://localhost:3000/p?url=https://example.com
```
This behavior is configured in `server.js` using `http-proxy-middleware`.

## Project scripts
- `npm start`: Runs `node server.js` to serve the UI and proxy.
