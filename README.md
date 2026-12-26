# DOSA

**DSA, made crisp.** Yes, the O is Big O.

DOSA will show what your code really does: type it, watch each step, break it, and see exactly where it went wrong.

## Status

The 3D intro is ready. The live code editor is next, starting with JavaScript and Python.

## Watch the intro

Open `index.html` in a browser. Nothing to install. Press **Play with sound** for the full version, and click the letters when it ends.

## The numbers in it are real

Checking 1,000 different numbers for a duplicate:

| Line 3 | Checks | Growth |
|---|---|---|
| `if ([...seen].includes(x)) return true;` | 499,500 | O(n²) |
| `if (seen.has(x)) return true;` | 1,000 | O(n) on average |

`src/count.js` counts them and `npm test` proves them. "Checks" are values compared or looked up; the slow line also copies the set each time, which isn't counted.

## Change it

```
npm install
npm run build
npm test
```

| File | What it holds |
|---|---|
| `src/story.js` | The timing of every moment |
| `src/main.js` | Characters, camera and overlay |
| `src/shapes.js` | The 3D letters |
| `src/dosa.js` | Batter, golden and burnt dosa |
| `src/sound.js` | All sound, made in code |

Add `?t=11.6` to the address to freeze the intro at 11.6 seconds.
