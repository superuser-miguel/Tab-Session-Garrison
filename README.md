# <sub><img src="/src/icons/icon.svg" width="64" height="64"></sub> Tab Session Garrison

**Keyboard-first session management for Firefox.** Save and restore windows and tabs — with fast multi-select, full keyboard navigation, and tab-group awareness for wrangling large numbers of saved sessions.

![Tab Session Garrison — the session list, with a saved trip-planning session and its tab groups open in the detail pane](docs/screenshots/list-and-details.png)

Tab Session Garrison is a personal fork of [**Tab Session Manager**](https://github.com/sienori/Tab-Session-Manager) by Sienori, focused on power-user controls: selecting, navigating, restoring, and deleting sessions without leaving the keyboard — and clearing out the noise that builds up when you auto-save constantly.

---

## Features

Everything Tab Session Manager does — save and restore the state of windows and tabs, automatic timed saving, tagging, search, import/export, and native tab-group save/restore — **plus:**

### Selection & bulk actions

- **Multi-select** sessions with Ctrl/Cmd-click, Shift-click ranges, or the keyboard
- **Full keyboard navigation** — the list, search, the tab list, menus and dialogs all work from the keyboard, with a **?** cheat sheet in the popup (see the [keyboard reference](#keyboard-reference))
- **Bulk delete** with a single **"undo all"** — clear out dozens of stale auto-saves at once, and still get them back if you misclick
- **Bulk restore** — open every selected session at once, each in its own new window (with a confirm so a stray keypress doesn't flood your screen)
- An **"N selected" summary** panel — with **Open all** and **Delete** actions — so you always know what a bulk action will hit

![Four sessions selected, with the Open all / Delete / Clear selection panel](docs/screenshots/multi-select.png)

### Tab groups

- **Group indicators** — every session shows its Firefox tab groups at a glance: colored, named chips in the detail pane, colored dots on each list row, and in the tab list each group's tabs carry the group's colour and name
- **Add a session to your current window as a tab group** — drop a saved session's tabs into the window you're in, tidied into one named group (and it preserves the session's own groups when it already has them)
- **Phantom-group masking** — older auto-saves that captured stray groups from other windows are cleaned up at display time, non-destructively

### Copy links

- **Copy a saved group's links without opening it** — right-click a tab-group header in the tab list (or use its copy button) and pick **Copy N links** or **Copy as Markdown**. The same choices are in the window menu, the session menu and each tab's right-click menu
- Works for **any group the extension has saved**, including old groups that Firefox's own saved groups no longer have
- **Links** puts one link per line, so a copied group can be pasted back in as a new session (see below). **Markdown** gives each tab group a heading (and each window, for a whole session), ready for notes apps like Obsidian
- Duplicate links are copied once and the notice says how many were left out (switch it off in Settings → Popup). Tabs that were waiting to load are copied as their real link, not the placeholder page
- **Keys:** Ctrl/⌘ + C on a focused tab, group header or session; add Shift for Markdown

![The right-click menu of a saved tab group, offering Copy 2 links and Copy as Markdown](docs/screenshots/copy-links.png)

### Paste links

- **Add links to a saved session without opening it** — copy links from anywhere (a list, a notes app, an email), focus a tab-group header, window or tab in the tab list and press **Ctrl/⌘ + V**. In the session list, Ctrl/⌘ + V makes a **new session**
- A **check comes first**: an editable box, how many links will be added, which are already there and which lines had no link. **Ctrl/⌘ + Enter** adds, and **Ctrl/⌘ + Z** takes it back
- Reads **one link per line**, **Markdown** (`[title](link)`), "link title" lines, links inside ordinary text, and `example.com/page` without `https://`. Our own Markdown from **Copy as Markdown** comes back with its windows and tab groups
- Into a **group**: the links join that group. After a **tab**: right after it, in its group. Into a **window**: pasted groups are kept, and one with the same name as an existing group joins it
- The same is in the right-click menus (**Add links…**) and the Save menu (**New session from links…**). These open the box empty for you to paste into, so the extension never reads the clipboard by itself and needs no clipboard permission
- Links without a title show their site and path until the tab is opened. Nothing is fetched to look titles up

![Pasting an email into a saved tab group: 3 links to add, 1 already there, 1 line without a link](docs/screenshots/add-links.png)

### Search

- **Exact phrases** — put words in quotes (`"release notes"`) to find that phrase inside a single tab title, session name or group name. Without quotes, each word can match anywhere in the session. An unfinished quote counts as a phrase while you type, and curly quotes work too
- **Tab-group names are searchable** — type a group's name to find every session that contains it
- Matches are highlighted in the list and in the detail pane, and the filter menu shows how many sessions match (`All [3/20]`)

![A quoted search for "release notes" — only sessions with the phrase inside one tab title remain](docs/screenshots/phrase-search.png)

### Reliability & polish

- **Failed saves are visible** — if saving ever fails (a full disk, a broken database), a red **!** appears on the toolbar icon and the popup says since when and why, instead of auto-save quietly stopping ([upstream #1667](https://github.com/sienori/Tab-Session-Manager/issues/1667)). The next successful save clears it
- **Says why a tab couldn't open** — the "This page can not be opened" placeholder now shows Firefox's reason, e.g. "Illegal URL"
- **Backups that leave no session out** — with **Settings → Backup** on, every saved session gets its own file, whatever characters are in its name. Only new and changed sessions are written, 20 files every 10 seconds so Firefox stays smooth, and a backup continues where it stopped after a restart
- **Device name in backup file names** — optional, so backups from several computers sharing one folder can be told apart ([upstream #1664](https://github.com/sienori/Tab-Session-Manager/issues/1664))
- **Durable auto-save** — fixes an upstream bug where periodic auto-save could silently stop after the browser suspended or restarted; the alarm now self-heals
- **Session types at a glance** — every session shows how it was saved, each with its own icon and tint: **Manual Save** (green bookmark), **Regularly** (blue clock), **Window closed** (amber window), **Browser exited** (red power). The saves you deliberately keep finally stand out from the auto-save noise (see [How a session gets its type](#how-a-session-gets-its-type))
- **Undo count at a glance** — the undo/redo buttons carry a small badge with how many steps you can go back or forward
- **Add several tags at once** — type `work, reading, later` in Add Tag and each becomes its own tag
- **Imports always show up** — sessions exported with the internal "temp" marker used to import invisibly ([upstream #1502](https://github.com/sienori/Tab-Session-Manager/issues/1502)); the marker is now dropped on import
- **Restore respects your settings** — with **Save tab groups** turned off, restoring a session no longer recreates (and thereby re-saves) the tab groups you opted out of; tabs come back flat ([upstream #1635](https://github.com/sienori/Tab-Session-Manager/issues/1635))
- **A cohesive visual identity** — its own green session-stack logo and a boxed "card" layout across the popup and options pages, with one consistent green accent, pill buttons, and **dark theme by default**. In Settings, the section you're scrolled to is spotlighted while the rest dims, so a long settings page stops feeling like a wall

### Fast on large profiles

The popup was reworked to stay responsive when you've got hundreds — or thousands — of saved sessions:

- **Instant list interactions** — selecting, searching, and arrow-keying no longer walk the whole list on every keystroke; per-row array scans were replaced with `Map` / `Set` lookups
- **Off-screen rows cost nothing** — `content-visibility` lets the browser lay out and paint only the rows actually on screen, deferring the rest until you scroll to them
- **Near-instant bulk delete** — deleting dozens of sessions used to rewrite the whole (favicon-heavy) undo history once _per session_; it's now a single batched write with one screen update
- **The list paints at once** — the first rows appear immediately and the rest fill in without blocking, so a 3,500-session profile opens in about a quarter of a second
- **No favicon memory build-up** — favicons are shrunk without creating throwaway Blobs, which Firefox was slow to free; on busy profiles the background page used to grow by hundreds of MB (port of [upstream PR #1663](https://github.com/sienori/Tab-Session-Manager/pull/1663))
- **A session index** — the list and search read a small index kept alongside your sessions, instead of decoding every full session (every tab and favicon) each time the popup opens. On a 3,500-session profile that's under 1 MB read instead of ~38 MB decoded twice; the full record is loaded only for the session you select. Auto-save's background bookkeeping reads the same index

### How a session gets its type

Every session is one of four types, shown as a coloured pill:

| Pill | Meaning |
|---|---|
| 📑 **Manual Save** (green) | You saved it yourself — the **Save** button or the keyboard shortcut |
| **Regularly** (blue) | The timed auto-save |
| **Window closed** (amber) | Captured automatically when you closed a window |
| **Browser exited** (red) | Captured automatically when Firefox last quit |

The three automatic types carry a stored marker, so they're always exact. **Manual Save** is stamped on every save you make from now on. For older sessions saved before this feature — and for anything **imported** that arrived without a type — it's _inferred_ from the absence of an auto-save marker. In practice that inference is accurate: a session you manually saved in Tab Session Manager and imported here still reads as a Manual Save. The type pills are descriptors, not labels, so they can't be removed — but your own custom tags still can.

![The four colour-coded session types in the list](docs/screenshots/session-types.png)

### Keyboard reference

Everything works without the mouse. Press **?** in the popup for this list, or see **Settings → Shortcuts**. Both come from one list in the code ([`src/common/keymap.js`](src/common/keymap.js)), and `tools/screenshots/keytest.js` presses every key before a release.

![The "?" cheat sheet in the popup](docs/screenshots/keyboard.png)

**Session list**

| Keys | Action |
|---|---|
| ↑ ↓ Home End PgUp PgDn | Move the selection |
| Shift + the same keys | Extend the selection |
| Space | Add or remove the session from the selection |
| Ctrl/⌘ + A | Select all visible sessions (respects filter and search) |
| Esc | Back to a single selection |
| Enter | Open (several: each in its own new window, after a confirm) |
| Ctrl/⌘ + Enter | Open in the current window, replacing its tabs |
| Alt + Enter | Add to the current window |
| Delete / Backspace | Delete the selection (confirms when more than one) |
| F2 | Rename the session |
| Shift + F2 | Add tags |
| Shift + F10 / Menu key | Open the session menu |
| Ctrl/⌘ + C · Ctrl/⌘ + Shift + C | Copy the session's links · as Markdown |
| Ctrl/⌘ + V | New session from the links on the clipboard |
| → | Move into the tab list |
| / or just start typing | Search (`"` starts a phrase) |

**Search box:** Enter or ↓ goes to the first result; Esc clears the search, then closes it.

**Tab list:** ↑ ↓ Home End move between tabs and tab-group headers, Enter opens the tab, Delete removes it from the session, Ctrl/⌘ + C copies the links of the focused tab, group or window (add Shift for Markdown), Ctrl/⌘ + V adds the links on the clipboard there, Shift + F10 opens its menu, ← or Esc goes back to the session list.

**Menus and dialogs:** ↑ ↓ move between menu items, Esc closes.

**Anywhere in the popup:** Ctrl/⌘ + Z undo, Ctrl/⌘ + Shift + Z (or Ctrl + Y) redo, ? shows the list of keys, Tab / Shift + Tab move between the list, the search box and the save box.

**Mouse:** Ctrl/⌘ + click toggles one session in or out of the selection; Shift + click selects a range.

**Browser-wide** (change them in Settings → Shortcuts): open the popup (Ctrl+Shift+L by default), save all windows, save the current window, export sessions.

---

## Status

This is a **personal fork**, built and used on **Firefox (Linux)**. A few things to know:

- **Firefox only, for now.** This fork targets Firefox and nothing else; Chrome/Edge may come later. If you need those today, the [original Tab Session Manager](https://addons.mozilla.org/firefox/addon/tab-session-manager/) is on the Firefox, Chrome, and Edge stores.
- **On addons.mozilla.org.** Install it from the store (below); Firefox keeps it updated.
- **Local-only by design.** No cloud sync, no accounts — the upstream Google Drive sync isn't offered here. Everything lives in your browser, on your machine.
- **No telemetry.** Sessions are stored by the browser, on your machine.
- **Found a bug or have an idea?** [Open an issue](https://github.com/superuser-miguel/Tab-Session-Garrison/issues/new/choose). Please report problems with this fork here, not on the upstream Tab Session Manager tracker.

---

## Installing

**[Get it on addons.mozilla.org](https://addons.mozilla.org/firefox/addon/3035144/)** — the listed, Mozilla-reviewed build. Firefox keeps it up to date automatically.

Each release's AMO-signed `.xpi` is also attached to [GitHub Releases](https://github.com/superuser-miguel/Tab-Session-Garrison/releases) (install via `about:addons` → ⚙ → **Install Add-on From File**). It's the same add-on, so it still gets updates from AMO.

> **Upgrading from a pre-0.3.0 self-signed build?** Nothing to do — it's the same add-on id, so your install moves to the AMO build on its next update check and keeps all your sessions and settings.

### Try a local build (temporary)

1. Build it (see [Developing](#developing)), or use an existing `dev/firefox` build.
2. Firefox → `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on** → pick `manifest.json` inside `dev/firefox`.

Temporary add-ons unload when Firefox restarts. The cut-a-release procedure (version bump, build, AMO submission, GitHub mirror) lives in **[RELEASING.md](RELEASING.md)**.

---

## Developing

> Node 22+ / npm 10+. The production build is deterministic — see [BUILD.md](BUILD.md).

```bash
git clone https://github.com/superuser-miguel/Tab-Session-Garrison
cd Tab-Session-Garrison
npm install
npm run watch-dev      # rebuilds on save; output lands in dev/firefox
```

Load `dev/firefox/manifest.json` via **about:debugging** (see [Installing](#installing)).

---

## Roadmap

**Recently shipped**

- **Copy links** (0.3.6) — copy a saved group, window, session or tab as plain links or Markdown, without opening it
- **Paste links** (0.3.7) — paste links from anywhere into a saved group, window or tab, or as a new session; Markdown from Copy links comes back with its windows and groups
- **Reliable session backups** (0.3.8) — with backup on, every saved session gets its own file, only new and changed sessions are written, and large backups run in small portions so Firefox stays smooth

**Next**

- **Protect your sessions from auto-save cleanup** — each auto-saver keeps only its last N sessions (Settings → Auto save → *Maximum number saved*), and today the oldest are deleted even if you renamed or tagged them. Sessions you've renamed or tagged yourself will be kept (upstream [#1550](https://github.com/sienori/Tab-Session-Manager/issues/1550), [#1412](https://github.com/sienori/Tab-Session-Manager/issues/1412))

**In progress**

- **Backup overhaul** — the original backup was a single confusing toggle that dumped one unpruned file per auto-save (tens of thousands of them, forever). Replacing it with a clear **three-tier engine**, all under the download folder, that **never deletes your history** and uses **zip compression** to manage space instead:
  - **Complete** — a full, compressed snapshot of every session, kept indefinitely for disaster recovery _(built)_
  - **Session** — one file per saved session, updated in place _(next)_
  - **Incremental** — append-only point-in-time history of auto-saves; recent snapshots stay as loose, browsable files and older ones roll up into zips once a date/size threshold is hit _(next)_
  - **Restore-from-backup UI** — browse and restore snapshots without hand-importing files _(after the engine)_
- **Tab Groups polish** — group save/restore, on-demand grouping, and visual indicators are in; still hardening edge cases (restoring into windows that already have groups, multi-window merges)

**Planned**

- **Firefox Split View** — _investigated (Jul 2026):_ Firefox **does** expose split state (each tab carries a `splitViewId`), and Tab Session Garrison already **captures** it when you save. **Restoring** a split isn't possible yet — Firefox has no API to _create_ a split from an extension ([bug 2016928](https://bugzilla.mozilla.org/show_bug.cgi?id=2016928) / [WECG #967](https://github.com/w3c/webextensions/issues/967)). Once that ships, restore drops in with no re-work
- **Search overhaul** — _phase 1 started: `"quoted phrases"` are in._ Next: search **site names and tags**, `-exclude` words, and filters like `site:`, `tag:` and `group:`; an option to **show only the matching tabs** of each result instead of the whole session ([#971](https://github.com/sienori/Tab-Session-Manager/issues/971), [#368](https://github.com/sienori/Tab-Session-Manager/issues/368)); then fuzzy matching in the spirit of [fzf](https://github.com/junegunn/fzf) (`ghb` → GitHub) with results **ranked by match quality**; then a "why it matched" hint on each row
- **Rename saved windows** — give each window in a saved session its own editable name, right where you'd expect it: the pencil / right-click menu already on every window header in the detail pane (today that menu only offers "add current tab"). Firefox has no reliable window-name API to capture from, so an in-app rename is the robust answer — and it's the natural home for defaulting a window's name to its tab group's name when the window is a single group ([#565](https://github.com/sienori/Tab-Session-Manager/issues/565), [#925](https://github.com/sienori/Tab-Session-Manager/issues/925))
- **Trash can** — deleted sessions go to a recoverable trash instead of vanishing once the undo window passes; restore or empty it on your terms
- **UI refresh** — _largely shipped:_ the popup and options pages now share a green "card" system, pill buttons, dark-by-default theming, and a scroll-focus Settings view. Still to come: a fixed "window" frame for the settings focus view, finishing the theme-follows-Firefox popup, and reworking the **Import Sessions** screen so a large import is a **scrollable list** you can **remove individual entries from** before committing (instead of all-or-nothing)
- **Save & close (stash)** — a one-gesture "send this window to a session" that saves the current window *and closes its tabs* to clear clutter and free memory — OneTab's signature move — with an optional restore-and-remove mode for a true one-shot stash ([#934](https://github.com/sienori/Tab-Session-Manager/issues/934))
- **Pin & lock sessions** — star a session to keep it at the top, and lock it so it can't be deleted by accident (OneTab star/lock); pairs naturally with the **Trash can** ([#632](https://github.com/sienori/Tab-Session-Manager/issues/632), [#878](https://github.com/sienori/Tab-Session-Manager/issues/878))
- **Duplicate cleanup** — collapse the near-identical snapshots that pile up from frequent auto-saving, and **remove duplicate tabs** inside a session ([#619](https://github.com/sienori/Tab-Session-Manager/issues/619), [#731](https://github.com/sienori/Tab-Session-Manager/issues/731), [#1018](https://github.com/sienori/Tab-Session-Manager/issues/1018))
- **Chrome / Edge** — possibly, further down the line

**Planned — asked for by Tab Session Manager users**

These come from a review of the original project's issue tracker (Nov 2026): long-standing requests that were never built there.

- **Work with tabs inside a saved session** — select several tabs (Space / Shift + arrows, like the session list) and open, delete or copy only those ([#229](https://github.com/sienori/Tab-Session-Manager/issues/229), [#927](https://github.com/sienori/Tab-Session-Manager/issues/927), [#1007](https://github.com/sienori/Tab-Session-Manager/issues/1007)); then **move tabs or windows to another session** with cut and paste, keeping their full details ([#587](https://github.com/sienori/Tab-Session-Manager/issues/587), [#585](https://github.com/sienori/Tab-Session-Manager/issues/585), [#620](https://github.com/sienori/Tab-Session-Manager/issues/620), [#1411](https://github.com/sienori/Tab-Session-Manager/issues/1411))
- **Merge sessions** — combine the selected sessions into one, leaving out duplicate tabs ([#810](https://github.com/sienori/Tab-Session-Manager/issues/810), [#462](https://github.com/sienori/Tab-Session-Manager/issues/462), [#621](https://github.com/sienori/Tab-Session-Manager/issues/621))
- **Save only the selected tabs** — Ctrl-click tabs in Firefox's tab bar and save just those ([#14](https://github.com/sienori/Tab-Session-Manager/issues/14), [#198](https://github.com/sienori/Tab-Session-Manager/issues/198), [#582](https://github.com/sienori/Tab-Session-Manager/issues/582))
- **Leave pinned tabs out of saves** — optional, so restoring doesn't duplicate tabs Firefox already restores ([#873](https://github.com/sienori/Tab-Session-Manager/issues/873), [#199](https://github.com/sienori/Tab-Session-Manager/issues/199), [#258](https://github.com/sienori/Tab-Session-Manager/issues/258))
- **Edit a saved tab** — F2 on a tab to fix its title or link ([#850](https://github.com/sienori/Tab-Session-Manager/issues/850))
- **Show containers** — mark which Multi-Account Container each saved tab belongs to ([#454](https://github.com/sienori/Tab-Session-Manager/issues/454), [#1017](https://github.com/sienori/Tab-Session-Manager/issues/1017))
- **Sort by last changed** — the sessions you're working on rise to the top ([#1271](https://github.com/sienori/Tab-Session-Manager/issues/1271))

---

## Credit

Tab Session Garrison stands entirely on [**Tab Session Manager**](https://github.com/sienori/Tab-Session-Manager) by **Sienori** (forked at v7.3.0) — all of the core functionality is theirs. If you want a polished, signed, cross-browser, actively maintained session manager, install [the original](https://github.com/sienori/Tab-Session-Manager). This fork just adds keyboard ergonomics and tab-group niceties on top.

## License

Tab Session Garrison is free software, licensed under the **[GNU General Public License v3.0 or later](LICENSE)**.

It's a fork of [Tab Session Manager](https://github.com/sienori/Tab-Session-Manager) © 2017– Sienori, originally released under the **Mozilla Public License 2.0**. Because the upstream code carries no "Incompatible With Secondary Licenses" notice, MPL-2.0 permits this fork to be distributed under the GPL. Sienori's copyright and the original MPL-2.0 text are preserved in **[LICENSE.MPL](LICENSE.MPL)**, and the MPL-covered portions remain available under MPL-2.0 as well.

- Upstream code: © 2017– Sienori — MPL-2.0 (see [LICENSE.MPL](LICENSE.MPL))
- This fork's changes: © 2026 superuser-miguel — GPL-3.0-or-later
