// Applies the saved theme before first paint to avoid a light/dark flash.
// Loaded as a classic blocking script from <head>; kept as a file (not inline) so the
// Content-Security-Policy can stay at script-src 'self' without a hash.
// Storage key and shape must match src/store/themeStore.ts (zustand persist).
(function () {
  var mode = 'system';
  try {
    var saved = JSON.parse(localStorage.getItem('skyhood:theme') || 'null');
    if (saved && saved.state && saved.state.mode) mode = saved.state.mode;
  } catch (e) {
    // Corrupted or unavailable storage: fall back to the system theme.
  }
  var dark =
    mode === 'dark' || (mode === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
})();

// Starts the page again when its files couldn't be loaded. In the first seconds after a deployment
// the new page can come before its files, and a browser may keep such a 404 for a year: the header
// that makes the files immutable is on it too. Here because it has to run before the app's own files.
(function () {
  var KEY = 'skyhood:restarts';
  var MAX_RESTARTS = 3;
  var WAITS = [1000, 3000, 8000];
  // About five minutes without a connection.
  var MAX_CHECKS = 40;
  var isLoaded = false;
  var hasFailed = false;

  function isOurs(url) {
    return url.indexOf(location.origin + '/assets/') === 0;
  }

  // Asks the server again, which also replaces what the browser remembers. Null: no answer.
  function isThere(url) {
    return fetch(url, { cache: 'reload' }).then(
      function (response) {
        return response.ok;
      },
      function () {
        return null;
      }
    );
  }

  // Calls `done(true)` once the files are there, or `done(false)` when the server has said `maxMisses`
  // times that they aren't.
  function waitFor(urls, maxMisses, done) {
    var checks = 0;
    var misses = 0;
    function check() {
      Promise.all(urls.map(isThere)).then(function (answers) {
        checks += 1;
        var isReached = answers.some(function (answer) {
          return answer !== null;
        });
        if (isReached) misses += 1;
        if (answers.every(Boolean)) done(true);
        else if (misses >= maxMisses || (misses > 0 && checks >= MAX_CHECKS)) done(false);
        else if (checks < MAX_CHECKS) schedule();
      });
    }
    function schedule() {
      setTimeout(check, WAITS[Math.min(checks, WAITS.length - 1)]);
    }
    schedule();
  }

  function restart() {
    if (!isLoaded) {
      addEventListener('load', restart, { once: true });
      return;
    }
    // It has started without the file that failed: a reload would take away what the user is doing.
    var root = document.getElementById('root');
    // The text for bots (src/config/pageHead.ts) isn't the app.
    if (root && root.childElementCount > 0 && !root.querySelector('[data-bot-text]')) return;
    try {
      var restarts = Number(sessionStorage.getItem(KEY)) || 0;
      if (restarts >= MAX_RESTARTS) return;
      sessionStorage.setItem(KEY, String(restarts + 1));
    } catch (e) {
      // Without a count the page could reload forever.
      return;
    }
    location.reload();
  }

  // Errors of elements don't bubble, so they are caught on the way down.
  addEventListener(
    'error',
    function (event) {
      var element = event.target;
      if (element instanceof HTMLScriptElement && isOurs(element.src)) {
        if (hasFailed) return;
        hasFailed = true;
        var urls = [];
        document.querySelectorAll('script[src], link[href]').forEach(function (file) {
          var url = file.src || file.href;
          if (isOurs(url)) urls.push(url);
        });
        // Then the page itself may be too old, and a new one names other files.
        waitFor(urls, WAITS.length, restart);
      } else if (element instanceof HTMLLinkElement && isOurs(element.href)) {
        // Styles, or a part of the app that is loaded later and has its own "try again".
        waitFor([element.href], MAX_CHECKS, function (isComplete) {
          // Not a missing one: the copy would fail too, and start all this again without an end.
          if (isComplete && element.rel === 'stylesheet') element.replaceWith(element.cloneNode());
        });
      }
    },
    true
  );

  addEventListener('load', function () {
    isLoaded = true;
    if (hasFailed) return;
    try {
      sessionStorage.removeItem(KEY);
    } catch (e) {
      // Unavailable storage: there is no count to forget.
    }
  });
})();
