# Self-hosted FlyBy

## Branches and scope

- `main` tracks PinkJoao/FlyBy. Keep it clean. Integrate upstream into `self-hosted` and keep independent features on topic branches.
- Current fork changes include the Adept slot and casting fixes, Markdown character sheets with content options and a Discord summary, Docker Compose with Nginx, and `tools/docker-image.sh` for registry-free deployment. The upstream app stores characters and play history separately in IndexedDB.
- Keep the rules engine and existing JSON formats shared with upstream. Limit hosted changes to server code, storage adapters, startup, content selection, and account controls.

## Hosted implementation

- `compose.hosted.yaml` builds the Node 24 target with `VITE_HOSTED=true`. The default Compose build stays browser-only. Use the [setup and backup instructions](README.md#optional-hosted-accounts-and-sqlite).
- `tools/docker-image.sh [--hosted]` builds either target and saves it with `docker save` to `dist/<name>_<commit>.tar`, tagged with the commit and `latest`. `compose.image.yaml` and `compose.hosted.image.yaml` run those images with `pull_policy: never` for hosts without the source, such as Dockhand (**Images → Load from tar**). Keep their ports, environment and volumes in step with the build-based Compose files. See [Deploy from an image file](README.md#deploy-from-an-image-file-no-registry).
- `server/api.mjs` owns sessions, invitations, account scope, source policy and revision checks. `server/start.mjs` serves the app. SQLite lives in the hosted volume under /data.
- `src/selfhosted/` provides the account gate, storage queue and roster transfer. Existing repository functions still migrate character data and compact play history. The source URL is shared, while compendium contents and UI preferences are browser caches. Setup links and experimental adventures are disabled in hosted mode.
- Validate with Node 24+, `npm test` (includes server/api.test.js), both Compose builds, and `tools/docker-image.sh` for any target whose Dockerfile stage changed. Use disposable volumes and browser profiles for signup tests. Never claim an owner account in the real deployment.

## Roadmap

1. Shipped — Optional Node and SQLite service with persistent storage, owner bootstrap, invite-only players, and an owner-controlled game source.
2. Shipped — Private character and play saves, native roster transfer, stale-write checks, snapshot recovery and manual SQLite backups.
3. Next — Password recovery for forgotten passwords (self-service password change has shipped), automated backups and restore drills, atomic saves for actions that change both inventory and play state, and hosted adventures.
4. Evaluate offline edits, deliberate character sharing, and private homebrew overlays. Only the owner can publish shared content.

## Working rules

- Preserve standalone mode and existing browser data. Never silently upload a local roster or fall back to local saves after a server error.
- Enforce identity, ownership and content permissions on the server. Treat imported character data as private. Keep credentials, databases and backups out of Git and build contexts.
- Stage upstream merges separately. Review changes to characterRepo, playRepo, dataSource, useDataEngine, schemas and service worker caching even on a clean merge.
- Run the app tests, hosted integration tests and a Compose smoke test. Check a second account cannot access the first account’s data. Verify existing saves survive upgrades. Flag migration or access-control changes for review.
