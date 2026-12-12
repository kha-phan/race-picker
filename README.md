# Race Picker

A playful, lightweight team random picker. Add your participants, choose a race, and let the race decide who's next.

## Features

- Duck, Horse, and Ski race modes
- Configurable winner count: pick one winner or a ranked group
- Fair, cryptographically secure selection without replacement (no duplicate winners)
- Presentation mode, sound toggle, light/dark themes
- Participant editing, saved teams, and winner history
- Local-first: no account, backend, or tracking required

## Development

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
npm run preview
```

## Deployment

The project is configured for GitHub Pages at `https://kha-phan.github.io/race-picker/`. On the repository, open **Settings → Pages → Build and deployment → Source**, select **GitHub Actions**, and save. This is a one-time repository setting. Every push to `main` will then run tests, build the app, and deploy it automatically.

## Privacy

Participant names and saved teams stay in your browser's local storage. Nothing is sent to a server.

## License

MIT
