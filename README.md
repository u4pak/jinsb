# jinsb source

Tweaks for [jinsb](https://github.com/34306/jinsb), served with GitHub Pages. In jinsb's Sources tab, add:

    https://u4pak.github.io/jinsb/

| tweak | what it does |
|---|---|
| Umbrella | a storm on the lock screen; pull up the moon to open an umbrella, which turns on Do Not Disturb and catches your notifications. After a [concept by Leo](https://x.com/zygat3r/status/2138697518871679286) |

## Publishing

In the repository's Settings > Pages, choose "Deploy from a branch", then `main` and `/docs`. After that, every push to
`main` updates the source.

## Adding or changing a tweak

1. Each folder in `source/tweaks/` is one tweak: `package.json`, `tweak.js` and an optional `icon.png` (180 x 180). What
   they can contain is described in jinsb's [source template](https://github.com/34306/jinsb/tree/main/source_template).
2. When you change a tweak, raise its `version`, so that jinsb offers the update. Never change its `id`.
3. Run `./build.py` (Python 3, nothing to install), which writes `docs/`, and commit both folders.

A tweak can show a web page: put it in `scene.html`, and `__SCENE__` in `tweak.js` becomes its text. With a `demo.js`
(sample data) the page can also be tried in a browser, from the source's address.

Tests: `node --test tests/*.test.js`
