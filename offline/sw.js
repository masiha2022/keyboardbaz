/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-7e5eb42b'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "pwa-maskable-512x512.png",
    "revision": "342ac8359eb9423a1443132571fcbde1"
  }, {
    "url": "pwa-512x512.png",
    "revision": "4e1d6c90009a7ab148abe11b515b3e34"
  }, {
    "url": "pwa-192x192.png",
    "revision": "048413420a35d5bebea4352dafaac411"
  }, {
    "url": "index.html",
    "revision": "1010b7a520093f01acfc2c3c04ed6efa"
  }, {
    "url": "icon.svg",
    "revision": "7afd8e3fe07b70eb864029594b452888"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "49576863ea4592a72db7dc8fcc7f1486"
  }, {
    "url": "README-OFFLINE.md",
    "revision": "3894c709de3d1b7169b20a8976255f12"
  }, {
    "url": "fonts/vazirmatn-latin.woff2",
    "revision": "e7eada615dc365ff51b1df9097b4cca7"
  }, {
    "url": "fonts/vazirmatn-arabic.woff2",
    "revision": "05d9ce2a23d36fa14185b5343d3b43af"
  }, {
    "url": "fonts/outfit-latin.woff2",
    "revision": "fdf9c509a8095ffa556117f486a94a8d"
  }, {
    "url": "fonts/jetbrains-mono-latin.woff2",
    "revision": "b636a65da4f00129f08c7df6e5dd75ac"
  }, {
    "url": "fonts/fonts.css",
    "revision": "62bab48783f29570006e196ac165de07"
  }, {
    "url": "assets/play-CZZbx9lA.js",
    "revision": null
  }, {
    "url": "assets/index-DD3KbLeq.js",
    "revision": null
  }, {
    "url": "assets/index-BDkDABX-.css",
    "revision": null
  }, {
    "url": "assets/TypingGames-C03DrWW2.js",
    "revision": null
  }, {
    "url": "assets/LessonsView-yPhH0hki.js",
    "revision": null
  }, {
    "url": "assets/LessonsAnalyticsView-B_3gbVXx.js",
    "revision": null
  }, {
    "url": "assets/KeyboardDetectorView-C95X1QAz.js",
    "revision": null
  }, {
    "url": "assets/BeginnerBootcamp-BFudsYE4.js",
    "revision": null
  }, {
    "url": "assets/AnalyticsView-PO7K52HT.js",
    "revision": null
  }, {
    "url": "pwa-192x192.png",
    "revision": "048413420a35d5bebea4352dafaac411"
  }, {
    "url": "pwa-512x512.png",
    "revision": "4e1d6c90009a7ab148abe11b515b3e34"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "342ac8359eb9423a1443132571fcbde1"
  }, {
    "url": "manifest.webmanifest",
    "revision": "4154d9a684a630e77f65efb773577e39"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html")));

}));
