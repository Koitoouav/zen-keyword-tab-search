# Keyword Tab Search

A Sine mod for Zen Browser. It moves search engine activation in the address bar from Space to Tab.

Type a keyword, then press Tab:

- `g` then Tab: Google
- `git` then Tab: GitHub

Space types a space. It does not enter search mode.

Keywords come from the visible engines in Settings → Search → Search Shortcuts. An exact alias wins; otherwise the shortest matching name or domain prefix is used.

## Install

1. Set `sine.allow-unsafe-js` to `true` in `about:config`.
2. Install this repository in Settings → Sine Mods, or copy this directory to `chrome/sine-mods/keyword-tab-search/` in your profile.
3. Restart Zen Browser.

## Check

Open the Browser Console with Ctrl+Shift+J. If the engines cannot be loaded, the error appears there.
