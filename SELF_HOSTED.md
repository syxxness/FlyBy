# Self-hosted FlyBy

## Branches and scope

- `main` tracks PinkJoao/FlyBy. Keep it clean. Integrate upstream into `codex/self-hosted` and keep independent features on topic branches.
- Current fork changes include the Adept slot and casting fixes, Markdown character sheets, and Docker Compose with Nginx. The upstream app stores characters and play history separately in IndexedDB.
- Keep the rules engine and existing JSON formats shared with upstream. Limit hosted changes to server code, storage adapters, startup, content selection, and account controls.

## Roadmap

1. Optional Node and SQLite service with persistent storage, owner bootstrap, invite-only players, and an owner-controlled game source.
2. Private character and play saves, explicit migration from this browser, revision checks and recovery.
3. Backups and restore drills, richer admin tools, and hosted adventures.
4. Evaluate offline edits, deliberate character sharing, and private homebrew overlays. Only the owner can publish shared content.

## Working rules

- Preserve standalone mode and existing browser data. Never silently upload a local roster or fall back to local saves after a server error.
- Enforce identity, ownership and content permissions on the server. Treat imported character data as private. Keep credentials, databases and backups out of Git and build contexts.
- Stage upstream merges separately. Review changes to characterRepo, playRepo, dataSource, useDataEngine, schemas and service worker caching even on a clean merge.
- Run the app tests, hosted integration tests and a Compose smoke test. Check a second account cannot access the first account’s data. Verify existing saves survive upgrades. Flag migration or access-control changes for review.
