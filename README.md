# DOSA

**DSA, made crisp.** Yes, the O is Big O.

Type code and see what it really does: every step, where it breaks, and how one changed line moves it from O(n) to O(n²).

## Status

The 3D intro works, and so does the live kitchen in JavaScript, Python, Java and C++.

Try it: https://shivarajnkengannavar.github.io/DOSA/

## Watch the intro

Open `index.html` in a browser. Nothing to install. Press **Play with sound** for the full version, and click the letters when it ends.

## Cook your own code

Open `play.html`, or press **Start cooking** after the intro.

- Start on a blank page, or search the menu: 28 recipes, each in all four languages.
- On a blank page, DOSA picks an input for your code, runs it and shows its time and space. It always says what it picked, and you can type your own.
- Every line gets a plain sentence and a count of how often it ran.
- Set a goal for time or space and see whether your code meets it.
- The page reads top to bottom: the answer, every step, what each line does, time, space, ways to break it, and every Big O in plain words. Your code stays in view.
- **Show me around** is a short tour of the page.
- Results update as you type. A golden dosa works; a burnt one is wrong, stuck or slow.
- Step back and forth through the real run: variables, arrays, grids, linked lists, trees and calls. The replay always fits the window, with its controls in place, and what was printed appears step by step. Values that swap places glide past each other.
- See the cost as stacks of dosas: one stack per real run, as tall as the work your code did. Slow code burns.
- Ride to the top of O(2ⁿ): the seven Big O patterns side by side for 16 items, one dosa per step.
- **Bigger inputs** measures growth. Type a call that uses `n`, such as `sort(shuffled(n))`. The input makers are `ordered`, `descending`, `shuffled`, `word`, `words`, `same`, `brackets`, `square`, `pairs`, `graph`, `linked` and `tree`.
- Code that reads typed input works too: `cin`, `getline` and `scanf`, `Scanner` and `BufferedReader`, `input()` and `sys.stdin`, `prompt()` and `readFileSync(0)`. A box for it appears when your code reads something. Leave it empty and DOSA tries common layouts until one fits.
- A whole program is checked by what it prints.
- Work saves in the browser. **Save file** keeps a permanent copy. Nothing is uploaded.

What to know:

- Big O here is estimated from real runs up to n = 1,024. It is a strong hint, not a proof.
- An input picked for you may not be your code's worst case. Try others in **Bigger inputs**.
- Python is real CPython 3.14 inside the page. The first use loads about 8.5 MB from `dist/python.js`, and it works offline. Files and extra packages such as NumPy don't work.
- Java runs in DOSA's own Java, written for this page, so nothing is downloaded or sent anywhere. It checks names and types like the real compiler. Its printed output is tested against JDK 25 on the programs in `test/java`.
- Java limits: no threads, files, `BigInteger`, `ListIterator`, or matching on types inside `switch`. `==` on two Strings compares the text, and DOSA warns you on that line, because real Java compares objects.
- C++ also runs in DOSA's own runner, with nothing to download. Its printed output is tested against clang++ on the programs in `test/cpp`. Where real C++ would quietly read bad memory, such as past the end of a vector, through a deleted pointer or from a variable that was never set, DOSA stops and says so.
- C++ limits: no `goto`, threads, files, templates with `...`, or special cases of templates. `unordered_map` and `unordered_set` promise no order. DOSA walks them in the order GCC does, tested against GCC 14.2. Clang on a Mac prints them differently.
- `ListNode` and `TreeNode` are ready to use in Java and C++. The boxes accept simple input such as `[3, 8]`, `linked([1, 2])` and `tree(7)`.
- Space counts what your code adds, not the input it was given. Typed values start to count once your code stores them, such as in a list.
- Common built-ins such as `includes`, `slice`, `sort` and spread are charged for the values they go through. Others, such as joining strings with `+` in JavaScript, are not.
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

The site is served from the `gh-pages` branch. To publish: `git push origin main main:gh-pages`.

| File | What it holds |
|---|---|
| `src/instrument.js` | Adds the step recorder to your code |
| `src/engine.js` | Runs and records JavaScript |
| `src/py/dosa.py` | Does the same for Python |
| `src/java-tool.js`, `src/java/` | Reads, checks and runs Java |
| `src/cpp-tool.js`, `src/cpp/` | Reads, checks and runs C++ |
| `src/auto.js` | Picks an input when the boxes are empty |
| `src/explain.js`, `src/hints.js`, `src/words.js` | Every plain-English explanation |
| `src/session.js`, `src/fit.js` | Judges a run and measures its growth |
| `src/recipes.js` | The examples and their one-line changes |
| `src/play.js`, `src/view.js`, `src/cost.js`, `src/menu.js`, `src/tour.js`, `src/hero.js` | The kitchen page, its costs, menu, tour and 3D sign |
| `src/story.js` | The timing of every moment in the intro |
| `src/main.js` | Intro characters, camera and overlay |
| `src/shapes.js` | The 3D letters |
| `src/dosa.js` | Batter, golden and burnt dosa |
| `src/sound.js` | All sound, made in code |

Add `?t=11.6` to the address to freeze the intro at 11.6 seconds.
