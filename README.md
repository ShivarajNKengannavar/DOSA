# DOSA

**DSA, made crisp.** The O is Big-O.

DOSA will show what your code really does: type it, watch each step, break it, and see exactly where it went wrong.

## Status

The animated intro is ready. The live code editor is next, starting with JavaScript and Python.

## See the intro

Open `index.html` in a browser. There is nothing to install or build.

Add `?t=5.4` to the address to freeze the intro at 5.4 seconds.

## The bug in the intro is real

```js
let ring = 1;
while (ring <= 5) {
  spread(ring);
  ring + 1;   // works out 2, then throws it away
}
```

`ring` stays at 1, so the loop never ends and the dosa burns. Changing the line to `ring += 1` finishes it in 5 loops.
