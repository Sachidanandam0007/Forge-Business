# The Impression Trail (home page 3D story)

The first screen of forgeyourimpression.com is a scroll-driven 3D story built with three.js.

| File | What it is |
|---|---|
| `src/story/story.js` | The 3D scene, camera path, chapter logic (source) |
| `src/story/section.html` | The story's HTML (already pasted into `index.html`, kept here for reference) |
| `assets/story.js` | The built, minified bundle the page loads |
| `assets/story.css` | Story layout, chapter text, rail, minimap |

## Change the 3D and rebuild

```
npm install
npm run build
```

`npm run build` writes `assets/story.js`. Commit both the source and the built file.

## Change the words

Edit the chapter text directly in `index.html` (`<div class="st-ch" ...>`). No rebuild needed.

## Things the site relies on

- `<!--COUNT-->`, `<!--CARDS-->` and `<script id="seed">` in `index.html` are rewritten by the owner CMS. Keep them.
- The page has a Content-Security-Policy meta tag. A new outside script, font or form service must be added to it, or it is blocked.
- Add `?storydebug` to the URL to get `window.__story(p)` (p from 0 to 1) for testing.
