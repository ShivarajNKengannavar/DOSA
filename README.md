# DOSA

**DSA, made crisp.** Yes, the O is Big O.

Type code and see what it really does: every step, where it breaks, and how one changed line moves it from O(n) to O(n²).

## Status

The 3D intro and the live JavaScript kitchen work. Python is next, then Java and C++.

## Watch the intro

Open `index.html` in a browser. Nothing to install. Press **Play with sound** for the full version, and click the letters when it ends.

## Cook your own code

Open `play.html`, or press **Start cooking** after the intro.

- Results update as you type. A golden dosa works; a burnt one is wrong, stuck or slow.
- Step back and forth through the real run: variables, arrays, grids, linked lists, trees and calls.
- **Bigger inputs** measures growth. `range(n)`, `reversed(n)` and `shuffled(n)` make test lists.
- Work saves in the browser. **Save file** keeps a permanent copy. Nothing is uploaded.

What to know:

- Big O here is estimated from real runs up to n = 1,024. It is a strong hint, not a proof.
- Common built-ins such as `includes`, `slice`, `sort` and spread are charged for the values they go through. Others, such as joining strings with `+`, are not.
- The first 2,000 steps can be replayed. Code is stopped after 200,000.
- Async code is not supported yet.

## The numbers in the intro are real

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
| `src/instrument.js` | Adds the step recorder to your code |
| `src/engine.js` | Runs, records and measures it |
| `src/recipes.js` | The examples and their one-line changes |
| `src/play.js`, `src/view.js`, `src/hero.js` | The kitchen screen and its 3D sign |
| `src/story.js` | The timing of every moment in the intro |
| `src/main.js` | Intro characters, camera and overlay |
| `src/shapes.js` | The 3D letters |
| `src/dosa.js` | Batter, golden and burnt dosa |
| `src/sound.js` | All sound, made in code |

Add `?t=11.6` to the address to freeze the intro at 11.6 seconds.
