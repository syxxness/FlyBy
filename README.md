<p align="center">
  <img src="public/logo.svg" alt="FlyBy logo" width="96">
</p>

<h1 align="center">FlyBy</h1>

<p align="center">
  <b>Create, manage and play your D&amp;D characters, with PDF and Foundry VTT export.</b><br>
  Free, open source, and all your data and characters stored locally.
</p>

<p align="center">
  <a href="https://flyby-hub.web.app"><b>Open FlyBy</b></a>
</p>

<p align="center">
  <img src="docs/images/mobile.png" alt="FlyBy on a phone: the character list in the Dark theme, a paladin's sheet in the Parchment theme and a druid's spellbook in the Light theme" width="100%">
</p>

## What is FlyBy?

FlyBy is a character app for **Dungeons &amp; Dragons, 5th edition, 2024 rules**. It builds your character with you, keeps the sheet up to date, plays it at the table, and takes it to paper or to [Foundry VTT](https://foundryvtt.com/). It runs in your browser, on a phone or a computer, with no account and no server: your characters stay on your device.

## Features

### Creation guide

Tap **New Character**, choose **Guide me**, and FlyBy asks one question at a time: class, species, background, ability scores, gear and every choice they bring. Each option shows its full description before you pick it, and nothing is final. The same guide helps you when you level up.

<p align="center"><img src="docs/images/wizard.gif" alt="The creation guide on a phone: the welcome page, then browsing the classes in the carousel and choosing the Paladin" width="420"></p>

### Character builder

Every number on the sheet (hit points, armor class, saving throws, skills, spell slots) is worked out from your choices and recalculated the moment you change one. Species, background (built piece by piece, or a ready-made one from the 2024 books), class and multiclass, feats, spells and inventory each have their own tab, and every rule, spell or item mentioned anywhere opens its full text with a tap.

<table>
  <tr>
    <td width="50%"><img src="docs/images/sheet.png" alt="Character sheet with the numbers worked out and the Class tab open"></td>
    <td width="50%"><img src="docs/images/spellbook.png" alt="Spellbook with the save DC, attack, spell slots and counters on top, and the spells grouped by level"></td>
  </tr>
</table>

### Play mode

Switch a character from **Build** to **Play** and the sheet becomes the one you play with: roll every check, save, attack, damage and spell with a tap; take damage and heal; spend spell slots, hit dice and class resources; use your features and items; track conditions, concentration and effects such as Bless, which are added to the right rolls on their own; and take a short or long rest that gives back exactly what each feature says. Summons and Wild Shape forms get their own stat blocks, and a light combat mode counts rounds and your action, bonus action and reaction. Every roll and change goes into a history you can undo.

<p align="center"><img src="docs/images/play.png" alt="The play mode on a phone: in combat with Bless and concentration active, the attack roll dialog with Bless turned on, and the history with the attack and its damage" width="100%"></p>

<p align="center"><img src="docs/images/desktop-play.png" alt="The play mode on a computer: hit points, abilities, conditions and effects on the left, the history of rolls and the combat controls in their own column on the right" width="100%"></p>

### Markdown export

Choose **Export Markdown** from a character’s options on the home screen or from **Export & import** in Build or Play. The editable `.md` file includes stats, feature names and choices, spells by source, equipment and biography. It uses maximum HP and resource totals. Use Foundry JSON for a backup you can import into FlyBy.

**Content** works like the PDF export. **Compact**, the default, lists feature and item names with a spell table. **Standard** and **Complete** add the full feature text, item text and lore. **Customize** turns sections on or off, sets the detail for each group and shows spells as a table or as a list by level. Your choices are saved on the device.

Set **Format** to **Discord** for a short summary to paste into a Discord message: core stats, abilities and saves, attacks with equipped weapons (Unarmed Strike if none) and the spells the character can cast. It uses no tables, because Discord does not show them. A long summary is split into messages under Discord’s 2,000-character limit, each with its own **Copy** button.

### PDF export

Export a filled-in, printable sheet made for FlyBy, on white or parchment: a combat page with the portrait, boxes to tick for hit points, death saves, spell slots and limited-use abilities, then your features, spells, equipment and story. Keep it to a few pages or print everything in full.

<p align="center"><img src="docs/images/pdf.png" alt="Three pages of a FlyBy PDF: the combat page with the portrait on parchment, a features page on parchment and spell cards on white" width="100%"></p>

### Foundry VTT export and import

Export a character as a file that Foundry VTT (with its D&amp;D 5e system) opens with everything set up: class features, proficiencies, inventory, spells, and buttons to roll attacks and checks. You can also import a Foundry character back into FlyBy.

### Three themes

**Dark**, **Light** or **Parchment**, in **☰ > Settings**. By default FlyBy follows your device's light or dark mode.

<p align="center"><img src="docs/images/themes.png" alt="The same character sheet in the Dark, Light and Parchment themes" width="100%"></p>

### Content beyond the SRD

FlyBy comes with the **System Reference Document 5.2** (SRD), the free rules content published by Wizards of the Coast under an open license: all 12 classes (each with one subclass), 9 species, 4 backgrounds, 17 feats, over 300 spells and over 500 items. From the older **SRD 5.1** it adds, marked as legacy, only what the 2024 SRD left out (the Half-Elf and Half-Orc, 13 Eldritch Invocations, some classic gear).

Everything else (other books' subclasses, species, feats, spells and items) FlyBy reads from a **game data source you provide**, in the JSON format of the open-source [5e.tools](https://5e.tools) project. Open a **setup link** if someone in your group gave you one, or go to **☰ > Settings > Game data source** and paste the address of the data. FlyBy checks it, downloads the content once and keeps a copy on your device; **Copy setup link** in the same menu shares that source with your group. You can switch back to the built-in SRD at any time, and your characters are not affected.

<details>
<summary>Which addresses work, and which files FlyBy reads</summary>

FlyBy accepts:

- **A GitHub repository**, `https://github.com/<owner>/<repository>`, or a link to one of its folders or files. When the game data is in a folder named `data` at the root, FlyBy downloads only the files that changed when it checks for updates.
- **A GitHub release**, `https://github.com/<owner>/<repository>/releases/tag/<version>` (or `/releases/latest`). The data then stays at that version.
- **The address of a folder of game data** on any web server that serves it over `https` and allows other sites to read it (an `Access-Control-Allow-Origin` header).
- **A setup link** someone shared with you.

A source does not need every file: anything missing is left out (the **Game data source** menu says how many are missing), but a source with none of them is treated as a wrong address. The files, relative to the data folder:

| Where | Files |
|---|---|
| the folder itself | `races.json`, `fluff-races.json`, `backgrounds.json`, `fluff-backgrounds.json`, `feats.json`, `optionalfeatures.json`, `skills.json`, `languages.json`, `senses.json`, `items.json`, `items-base.json`, `fluff-items.json`, `magicvariants.json`, `variantrules.json`, `conditionsdiseases.json`, `actions.json`, `foundry-feats.json`, `foundry-races.json`, `foundry-optionalfeatures.json`, `foundry-items.json` |
| `class/` | `class-<name>.json` and `fluff-class-<name>.json` for each of the 13 classes (artificer, barbarian, bard, cleric, druid, fighter, monk, paladin, ranger, rogue, sorcerer, warlock, wizard), plus `foundry.json` |
| `spells/` | `spells-<source>.json` for each spell source FlyBy knows, the matching `fluff-spells-<source>.json` where they exist, `sources.json` and `foundry.json` |
| `bestiary/` | `index.json` and the files it lists (plus `objects.json` in the folder itself), read only when a summon, a form or a creature link needs them |
| `generated/` | `gendata-variantrules.json`, `gendata-tables.json` |

</details>

## Getting started

Open **[flyby-hub.web.app](https://flyby-hub.web.app)**. The first time, choose **Explore with SRD 5.2** (built in, ready right away) or **Use my own game data**. Then tap **New Character**. Your characters are saved on this device as you go.

To install it like an app (its own icon and window, and it works offline): on **iPhone and iPad**, Safari's **Share > Add to Home Screen**; on **Android**, Chrome's **⋮ > Install app**; on a **computer**, the install icon at the end of Chrome's or Edge's address bar. Updates arrive on their own.

> [!IMPORTANT]
> **Keep a backup of the characters you care about.** They live in your browser, and clearing its website data deletes them; use **Export** on a character, and **Import character** to bring it back or move it to another device. **On an iPhone or iPad, install FlyBy on the Home Screen:** Safari deletes the data of a website you have not opened in about a week, and the installed app keeps it. The installed app has its own storage, so export the characters you made in Safari and import them there.

## Questions

**Is it free? Do I need an account?**
Yes, it is free and open source, and there is no sign-up or login.

**Which rules does it use?**
The 2024 revision of the 5th edition rules.

**Does the play mode work with Foundry VTT?**
They are separate. What happens in the play mode (hit points, spent slots, conditions) stays in FlyBy and is not part of the Foundry export. Potions, arrows and coins you spend in play do come off the character, so the next export reflects them.

## Known limitations

- **Leveling up inside Foundry VTT.** A character exported from FlyBy brings the features of its current level. Foundry levels it up from the D&amp;D 5e system's compendiums, which only contain the SRD content, so anything from your own game data source cannot be added there without additional modules. **Level up in FlyBy, then export and import the character into Foundry again** (right-click it, then **Import Data**; this also replaces what changed during play there).
- **The play mode tracks your character, not the whole table.** Combat counts your own rounds, not everyone's turn order, and an effect you put on someone else (Bless on an ally) is theirs to track. Equipping gear and preparing spells stay in **Build**.

## Run FlyBy with Docker

From the repository root, run `docker compose up -d --build` and open [http://localhost:8080](http://localhost:8080). Repeat the command after updating the code. Stop the container with `docker compose down`.

The default address is local to this computer. To change the port, set `FLYBY_PORT=8090` in a local `.env` file. To serve other devices, set `FLYBY_BIND` to the host's LAN address and use HTTPS through a reverse proxy for offline support.

FlyBy stores characters and game data in each browser, separately for each site address and port. Export your characters before switching sites, then import them on the new site. Configure your game data source again in Settings for content beyond the bundled SRD, including the Adept feats. No Docker volume is needed.

### Optional hosted accounts and SQLite

Keep the browser-only installation on port 8080 or run both versions side by side. The hosted service has a separate Compose project and volume. From the repository root, start it and read the one-time setup code on the Docker host.

```bash
docker compose -f compose.hosted.yaml up -d --build
docker compose -f compose.hosted.yaml exec flyby cat /data/setup-token
```

Open [localhost:8081](http://localhost:8081), enter the code and create the owner account. The code file disappears after setup. Save your login in a password manager. To change your password, open **My account → Change password**; this signs out your other devices. There is no way yet to recover a forgotten password.

- **Move existing characters.** In the original browser on port 8080, refresh and choose **Settings → Download roster backup**. On port 8081 open **Settings → My account → Import roster backup**. Import adds missing IDs and skips existing characters. It includes portraits stored on the character and play history. It leaves the originals in place. Each upload request has a 16 MiB limit per character including history. If interrupted, fix the cause and repeat the import.
- **Configure game content.** The owner chooses **Settings → Game data source**. Everyone starts with the SRD. Players load the configured source on their next reload. Each browser downloads and caches its own copy. Use a public address visible to all players and pin a release if you want consistent content. Shared content cannot be changed via character imports.
- **Invite players.** Open [My account](http://localhost:8081/account) and select **Create invitation**. Each code works once within 24 hours. Players choose **Use an invitation code** on the login screen. Disabling a player revokes their sessions and keeps their saves. Accounts see only their own characters in the app. Anyone with host or database access can read the database.
- **Play and recover saves.** Hosted mode requires a connection. Refresh before switching devices. Avoid simultaneous edits. A conflicting save stops the editor and a reload discards uncommitted edits. **My account → Earlier saves** restores a previous version as a new character. Up to ten snapshots per character are retained, taken before the first change and then at most once every 15 minutes. Deleting a character also removes its snapshots. Adventures remain available only in browser-only mode.
- **Network access.** The default binding is loopback only. For group access, put a dedicated HTTPS hostname behind a reverse proxy pointing to the local port at the site root. Allow at least 16 MiB request bodies. Leave secure cookies enabled. Set `FLYBY_HOSTED_PORT` to change the local port.
- **Upgrades.** Back up first, then repeat the hosted `up` command. Stop with `docker compose -f compose.hosted.yaml down`. The named volume persists. Adding `-v` deletes the database.

#### Back up the instance

This creates a consistent SQLite backup while FlyBy is running. Keep it private and off the host. It contains accounts, password hashes, active sessions, game source settings, character sheets, play state and snapshots. Store the roster exports separately for individual recovery.

```bash
umask 077
docker compose -f compose.hosted.yaml exec -T flyby node server/backup.mjs > "flyby-$(date +%Y%m%d-%H%M%S).sqlite"
```

For disaster recovery, stop the service and restore into an empty volume. Copy the verified backup to `/data/flyby.sqlite` with owner `node` and mode `0600`. Keep the old volume intact until you have verified the replacement. Never mix a restored database with journal files from the old one.

### Deploy from an image file (no registry)

To run FlyBy on a host that doesn't have the source code, such as one managed with [Dockhand](https://dockhand.pro/), build the image on a machine that has the repository and copy it over as a tar file.

```bash
tools/docker-image.sh            # browser-only → dist/flyby_<commit>.tar
tools/docker-image.sh --hosted   # accounts and SQLite → dist/flyby-hosted_<commit>.tar
```

Each tar contains the image tagged with the commit and with `latest`. The tag gets a `-dirty` suffix when the working tree has uncommitted changes. Running `npm run build` empties `dist/`, so move the tar out first.

1. **Load the image on the host.** In Dockhand, open **Images → Load from tar** and upload the file. This works for local and direct-TCP environments. For a Hawser-connected host, copy the file over and run `docker load -i <file>.tar` there.
2. **Create the stack** from `compose.image.yaml` (browser-only) or `compose.hosted.image.yaml` (hosted). These match the build files except that they use `image: flyby:latest` or `image: flyby-hosted:latest` with `pull_policy: never`, so Docker never builds or pulls from a registry. The same environment variables apply. Set them in the stack's environment.
3. **Upgrade** by loading a new tar and redeploying the stack. For the hosted service, back up first. To stay on one version, replace `latest` with the commit tag.

The image is built for the build machine's CPU architecture. It won't run on an ARM host if it was built on x86-64. For the hosted image, read the setup code and run backups with the commands above, using `-f compose.hosted.image.yaml`, or open the container's console in Dockhand and run `cat /data/setup-token` or `node server/backup.mjs > /tmp/flyby.sqlite`. Copy the backup off the container afterwards. The image-based hosted stack uses the same project name and `flyby-data` volume as `compose.hosted.yaml` when deployed with Compose from the repository root. Dockhand may name the project after the stack instead, which creates a new, empty volume.

See [SELF_HOSTED.md](SELF_HOSTED.md) for maintenance guidance and the roadmap.

## For developers

FlyBy is a React and Vite single-page app with no backend. The rules engine is plain JavaScript with extensive unit tests.

```bash
npm install
npm run dev     # start the app locally
npm run test    # run the tests
npm run build   # production build
```

Game content uses the data format of the open-source [5e.tools](https://5e.tools) project. The SRD 5.2 bundle in `src/data/srdBundle.json` is generated from that data by `npm run gen:srd-bundle`, which also checks every name in it against the official SRD text. Any other content is read at runtime from a data source the user configures, and cached in the browser.

## Credits and license

The code is MIT licensed ([LICENSE](LICENSE)). Third-party material and its licenses are listed in [NOTICE](NOTICE) and, inside the app, under **☰ > About FlyBy**: the icons come from [game-icons.net](https://game-icons.net) (CC BY 3.0, credited by author) and [Lucide](https://lucide.dev) (ISC), and the Parchment theme and the PDF sheet use the Cinzel and Alegreya fonts (SIL Open Font License).

This work includes material from the System Reference Document 5.2 ("SRD 5.2") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.

This work includes material taken from the System Reference Document 5.1 ("SRD 5.1") by Wizards of the Coast LLC and available at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License available at https://creativecommons.org/licenses/by/4.0/legalcode.

FlyBy is an unofficial fan-made tool. It is not affiliated with, endorsed, sponsored or approved by Wizards of the Coast, 5e.tools or Foundry Gaming LLC. Thanks to the 5e.tools community for the data format that makes this app possible.

<sub>The screenshots show the built-in SRD 5.2 content, in the Dark theme unless noted: the official SRD premade characters imported from their Foundry VTT files, and in the play mode one of the app's SRD test characters.</sub>
