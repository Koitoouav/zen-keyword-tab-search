// ==UserScript==
// @name           Keyword Tab Search
// @description    Use Tab instead of Space to activate a search engine keyword in Zen's address bar.
// @include        main
// @onlyonce
// ==/UserScript==

(() => {
  "use strict";

  let urlbar = null;
  let engines = [];
  let attempts = 0;
  let tabActivation = false;

  function getSearchService() {
    if (Services.search) return Services.search;
    for (const url of [
      "moz-src:///toolkit/components/search/SearchService.sys.mjs",
      "resource://gre/modules/SearchService.sys.mjs",
    ]) {
      try {
        const mod = ChromeUtils.importESModule(url);
        if (mod.SearchService) return mod.SearchService;
      } catch (e) {
        continue;
      }
    }
    return null;
  }

  function typedText() {
    const input = urlbar.inputField;
    const value = input.value;
    if (input.selectionStart < input.selectionEnd && input.selectionEnd === value.length) {
      return value.slice(0, input.selectionStart);
    }
    return value;
  }

  function findEngine(text) {
    const typed = text.trim().toLowerCase().replace(/^@/, "");
    if (!typed || /\s/.test(typed)) return null;
    for (const engine of engines) {
      if (engine.keys.includes(typed)) return engine.name;
    }
    let best = null;
    let bestLength = Infinity;
    for (const engine of engines) {
      for (const key of engine.keys) {
        if (key.startsWith(typed) && key.length < bestLength) {
          best = engine.name;
          bestLength = key.length;
        }
      }
    }
    return best;
  }

  function isKeywordQuery() {
    if (urlbar.searchMode) return false;
    const match = /^(\S+)\s/.exec(typedText().trimStart());
    return !!match && !!findEngine(match[1]);
  }

  async function loadEngines() {
    const search = getSearchService();
    if (!search) {
      console.error("[keyword-tab-search] SearchService unavailable");
      return;
    }
    try {
      await search.init();
      const list = await search.getVisibleEngines();
      engines = list.map((engine) => {
        const name = engine.name.toLowerCase();
        const keys = new Set([name, name.replace(/\s+/g, "")]);
        for (const alias of engine.aliases || []) {
          const key = alias.toLowerCase().replace(/^@/, "");
          if (key) keys.add(key);
        }
        return { name: engine.name, keys: [...keys] };
      });
    } catch (e) {
      console.error("[keyword-tab-search] Failed to load search engines", e);
    }
  }

  async function enterSearchMode(engineName) {
    tabActivation = true;
    try {
      await urlbar.setSearchMode(
        { engineName, entry: "keywordoffer", isPreview: false },
        gBrowser.selectedBrowser
      );
      urlbar.value = "";
      gBrowser.userTypedValue = "";
      urlbar.startQuery?.({ allowAutofill: false });
    } catch (e) {
      console.error("[keyword-tab-search] Failed to enter search mode", e);
    } finally {
      tabActivation = false;
    }
  }

  function onKeyDown(event) {
    if (!urlbar || event.defaultPrevented || urlbar.searchMode || !urlbar.focused) return;
    const target = event.composedPath ? event.composedPath()[0] : event.target;
    const input = urlbar.inputField;
    if (target !== input && !(target && input.contains && input.contains(target))) return;
    if (event.isComposing || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) {
      return;
    }
    if (event.key !== "Tab") return;
    const engine = findEngine(typedText());
    if (!engine) return;

    event.preventDefault();
    event.stopImmediatePropagation();
    enterSearchMode(engine);
  }

  function onEngineChanged() {
    loadEngines();
  }

  function init() {
    urlbar = window.gURLBar;
    if (!urlbar?.inputField || !window.gBrowser) {
      if (++attempts < 100) setTimeout(init, 300);
      return;
    }
    if (urlbar.__keywordTabSearch) return;
    urlbar.__keywordTabSearch = true;

    const originalSetSearchMode = urlbar.setSearchMode?.bind(urlbar);
    if (originalSetSearchMode) {
      urlbar.setSearchMode = (mode, browser) => {
        if (!tabActivation && isKeywordQuery()) return Promise.resolve();
        return originalSetSearchMode(mode, browser);
      };
    }
    const originalConfirm = urlbar.maybeConfirmSearchModeFromResult?.bind(urlbar);
    if (originalConfirm) {
      urlbar.maybeConfirmSearchModeFromResult = (options) => {
        if (!tabActivation && isKeywordQuery()) return false;
        return originalConfirm(options);
      };
    }

    loadEngines();
    Services.obs.addObserver(onEngineChanged, "browser-search-engine-modified");
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener(
      "unload",
      () => {
        try {
          Services.obs.removeObserver(onEngineChanged, "browser-search-engine-modified");
        } catch (e) {
          return;
        }
      },
      { once: true }
    );
  }

  if (document.readyState === "complete") init();
  else window.addEventListener("load", init, { once: true });
})();
