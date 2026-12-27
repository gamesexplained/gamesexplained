'use strict';
// A self-test of pictures() in kit/scripts/play_browser.js on stand-in canvases, so it needs no
// browser: a picture that stands still is one picture; one that goes back the way it came, so that
// two looks 180 ms apart match, is counted by the different pictures it shows; with rows, only those
// rows count; and it looks for as long as it is asked. Exits 1 on any failure.
//   node kit/scripts/test_pictures.js
const { pictures } = require('./play_browser.js');
let fails = 0;
const check = (what, ok, detail = '') => { if (!ok) { fails++; console.log('FAIL', what, detail); } else console.log('ok  ', what); };

// A 4 x 4 canvas whose rows paint(t, y) colours at t milliseconds from its making, and the locator
// pictures() is given: Playwright's evaluate runs the function on the element with the argument
function canvas(paint) {
  const t0 = performance.now();
  const c = {
    width: 4, height: 4,
    getContext: () => ({
      getImageData(x, y0, w, h) {
        const t = performance.now() - t0, data = new Uint8ClampedArray(w * h * 4);
        for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) data.set([paint(t, y0 + y), 0, 0, 255], (y * w + i) * 4);
        return { data };
      },
    }),
  };
  return { c, locator: { evaluate: (fn, arg) => fn(c, arg) } };
}
// a figure at one of the steps 0 1 2 3 2 1 0 1 ..., a step every 30 ms, on rows 0 and 1;
// rows 2 and 3 stand still
const step = t => [0, 1, 2, 3, 2, 1][Math.floor(t / 30) % 6];
const swing = (t, y) => (y < 2 ? 40 * step(t) : 200);

(async () => {
  check('a still picture is one picture', await pictures(canvas(() => 90).locator, 200) === 1);

  const s = canvas(swing);
  const t = performance.now(), n = await pictures(s.locator, 400);
  check('a picture that goes back the way it came shows its 4 different pictures', n === 4, String(n));
  check('it looks for the time it is asked', performance.now() - t >= 400, String(performance.now() - t));
  check('only the rows asked for count', await pictures(canvas(swing).locator, 200, [2, 4]) === 1
    && await pictures(canvas(swing).locator, 200, [1, 2]) > 1);

  console.log(fails ? `${fails} failed` : 'all passed');
  process.exit(fails ? 1 : 0);
})();
