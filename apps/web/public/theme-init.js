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
  var WAITS = [1000, 3000, 8000];
  var isLoaded = false;
  var hasFailed = false;

  function isOurs(url) {
    return url.indexOf(location.origin + '/assets/') === 0;
  }

  // Asks the server again and replaces what the browser remembers.
  function renew(url) {
    return fetch(url, { cache: 'reload' });
  }

  function renewAll() {
    var urls = [];
    document.querySelectorAll('script[src], link[href]').forEach(function (element) {
      var url = element.src || element.href;
      if (isOurs(url)) urls.push(url);
    });
    return Promise.all(urls.map(renew));
  }

  function getRestarts() {
    try {
      return Number(sessionStorage.getItem(KEY)) || 0;
    } catch (e) {
      // Without a count the page could reload forever: the files are only renewed for the next visit.
      return WAITS.length;
    }
  }

  // `lost`: how many times in a row the server couldn't be reached.
  function restart(lost) {
    var restarts = getRestarts();
    var wait = WAITS[Math.min(restarts + lost, WAITS.length - 1)];
    setTimeout(function () {
      renewAll().then(
        function () {
          if (restarts >= WAITS.length) return;
          sessionStorage.setItem(KEY, String(restarts + 1));
          location.reload();
        },
        function () {
          // No reload without a connection: the browser's error would replace the page.
          if (navigator.onLine && lost < WAITS.length) restart(lost + 1);
          else addEventListener('online', restart.bind(null, 0), { once: true });
        }
      );
    }, wait);
  }

  // Errors of elements don't bubble, so they are caught on the way down.
  addEventListener(
    'error',
    function (event) {
      var element = event.target;
      var isScript = element instanceof HTMLScriptElement;
      var isLink = element instanceof HTMLLinkElement;
      if (!isScript && !isLink) return;
      var url = element.src || element.href;
      if (!isOurs(url)) return;
      if (!isLoaded && (isScript || element.rel === 'stylesheet')) {
        if (!hasFailed) restart(0);
        hasFailed = true;
      } else {
        // A part of the app that is loaded later: it has its own "try again".
        renew(url).catch(function () {
          // No connection: nothing to renew.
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
