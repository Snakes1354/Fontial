# Fontial – Roblox Homepage Customizer

A browser extension that lets you customise your Roblox homepage (roblox.com/home) and, if you like, every other Roblox page too.

> Fan-made. Not affiliated with or endorsed by Roblox. It only changes how the site looks in your own browser.

## What you can change

- **Whole-site theme**: set Theme → **Every Roblox page** and your background, colours, glass and fonts show on profiles, the avatar editor, the catalog, game pages and everywhere else
- **Wallpapers**: 12 built-in wallpapers (Aurora, Sunset hills, Ocean, Starry night, Neon grid, Mountains, Candy, Galaxy, Misty forest, Blocks, Desert, Clouds). Pick one in the Background tab.
- **Themed sidebar & top bar**: Roblox's left sidebar and top bar take on your theme (and Liquid Glass), with the current page highlighted
- **Search bar**: a big search box on your homepage card for games, people, avatar items or communities. Press `/` to jump to it.
- **Recently played**: the games you played lately, with how long you played each and a ▶ Play button
- **Server finder**: on game pages, join a small server, a busy one, the one with the best connection, a random one, or the server a friend is in
- **Friend alerts**: choose your best friends and get a notification when they come online or join a game
- **Liquid Glass mode**: iPhone-style glass for the homepage cards, greeting widget, top bar, sidebar and buttons. Choose a clear, light or dark tint, set how frosted it is, and turn the shiny edges and liquid refraction on or off (refraction needs Chrome or Edge). Try it with the **Liquid Glass** preset.
- **Animated effects**: snow, twinkling stars, bubbles, fireflies, confetti or cherry blossoms, behind or in front of the page
- **Pinned games**: hover any game on your homepage and click ☆ to pin it to a row under the greeting with a ▶ Play button, or paste a game link in the popup
- **Streamer mode**: blurs your Robux, username and friends' names. Turn it on from the 📺 button in the popup or press Alt+Shift+S on roblox.com
- **🎲 Surprise me**: one click makes a random theme (colours, gradient, glass, font, effect). Keep clicking until you like one.
- **Friends online**: friends who are online or in a game appear under the greeting, with a Join button
- **Playtime tracker**: how long you've played today and this week, a 7-day chart in the popup, and optional break reminders
- **Grid layout**: show game rows as a wrapping grid instead of sideways carousels, with tile size and games-per-row options
- **Setup guide**: a three-step welcome page opens when you first install. Run it again from More in the popup.
- **Tidy game pages**: on roblox.com/games/… pages, hide ads and Recommended lists (and optionally social links and badges), make the Play button bigger and glowing, and pin the game to your homepage with one click
- **↶ Undo**: changed your mind after a preset, 🎲 Surprise me, a saved theme or a share code? Click **↶ Undo** next to Surprise me (or press Ctrl+Z in the popup) to go back. It remembers your last 15 looks, even after you close the popup.
- **Saved themes**: save complete looks and switch between them in one click
- **Share codes**: copy your theme as a short `FONTIAL-…` code that friends can paste to get the same look
- **Themes**: 8 one-click presets (Liquid Glass, Midnight, Sunset, Ocean, Forest, Candy, Mono, Roblox Default)
- **Background**: solid colour, gradient (can animate), image from a URL, or **your own uploaded picture**. Darken and blur sliders.
- **Colours & fonts**: accent colour for buttons and links, text colour, built-in fonts or any **Google Font** by name, content scale
- **Section cards**: each homepage row becomes a card with adjustable colour, opacity, corner radius and frosted-glass blur
- **Hide & reorder rows**: Friends, Continue, Recommended and the rest. Use the **✎ Customize** button on the homepage, or the Sections tab in the popup.
- **Widgets**: greeting ("Good evening, {name}!"), clock and date, quick-link buttons, and a notes box
- **Layout**: wide or full-width page, compact mode, hide the sidebar, chat bar, default header or ads
- **Custom CSS**, plus export, import and reset of your settings

## Install (Chrome, Edge, Brave, Opera)

1. Download **`fontial-extension.zip`** from this repo and unzip it. You'll get a folder called `fontial-extension` with `manifest.json` directly inside it.
2. Go to `chrome://extensions` (in Edge: `edge://extensions`).
3. Turn on **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select the unzipped `fontial-extension` folder. Open the folder itself, not the `.zip`.

If it says **"Load unpacked failed"** or **"Manifest file is missing"**, you picked the wrong folder. Pick the one that has `manifest.json` directly inside it.
5. Pin Fontial from the puzzle-piece menu, open roblox.com/home, and click the Fontial icon.

## Updates (no more re-downloading)

Chrome only auto-updates extensions from the Web Store, so Fontial comes with a tiny Windows helper instead:

- Double-click **`Turn on auto-update.bat`** in your Fontial folder once. Every 3 hours it checks GitHub and, if there's a new version, downloads it into the same folder. Fontial notices the new files and reloads itself within a minute. Your settings are kept.
  If Windows shows "Windows protected your PC", click **More info → Run anyway**.
- **`Update Fontial.bat`**: update once, right now.
- **`Turn off auto-update.bat`**: stop the automatic checks.
- Keep **Developer mode** on in `chrome://extensions`, otherwise Chrome turns unpacked extensions off when they reload.

The popup's **More → Updates** section shows your version, the newest one, and whether auto-update is on. If you don't use the helper, Fontial still tells you (with a notification) when a new version is out.

## Install (Firefox)

1. Go to `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on…** and pick `manifest.json` from the unzipped folder.
   (Firefox removes temporary add-ons when it restarts.)

## Permissions

- **Storage / unlimited storage**: your settings, uploaded backgrounds, saved themes, undo history and playtime
- **roblox.com sites**: change the homepage, and read your friends' online status and your own for the playtime tracker
- **Alarms**: check your status once a minute for playtime and recently played, and your chosen friends' status for friend alerts
- **Notifications**: break reminders and friend alerts (only if you turn them on) and "new version" notices

Fontial only talks to Roblox, GitHub (to check for a new version) and, if you choose a Google Font, Google Fonts. Your data stays in your browser.

## Using it

- **Popup** (toolbar icon): every setting, applied as you change it.
- **On the homepage**: click **✎ Customize** (bottom-left) to show ▲ ▼ and Hide/Show controls on each row. Click **Done** when finished.
- Greeting placeholders: `{greeting}` (Good morning/afternoon/…), `{name}` (your display name), `{day}`.
- Quick links: one per line in the form `Label | https://…`.

## Project layout

```
extension/
  manifest.json        Manifest V3
  shared/defaults.js   settings model, presets, storage helpers
  background.js        playtime tracking, break reminders, opens the setup guide
  welcome/             first-run setup guide
  content/extras.js    effects, pinned games, streamer mode, friends online, playtime, grid
  content/content.js   applies the theme, finds rows, widgets, edit mode
  content/content.css  styles for Fontial's own on-page UI
  popup/               settings UI (also used as the options page)
  icons/
```

Rows are found by their headings, so hiding and reordering keep working if Roblox renames or adds rows. Roblox changes its site often. If something stops matching, use the Custom CSS box, or open an issue.
