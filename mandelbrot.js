// Mandelbrot explorer for M5Stack Cardputer (Bruce JS).
// Arrows (; , . /) pan, Enter zooms in x2, Z zooms out x2, ` exits.
// Progressive render: coarse 6px preview first, then a 2px detail pass.
// Any navigation key aborts the render, so panning stays responsive.

var W = display.width(), H = display.height();

var cx = -0.5, cy = 0, scale = 3.5;
var MIN_SCALE = 3.5 / Math.pow(2, 42);  // double-precision limit
var MAX_SCALE = 4;

var C_IN   = display.color(0, 0, 0);
var C_TEXT = display.color(255, 255, 255);

var PAL = [];
for (var pi = 0; pi < 32; pi++) {
  var t = pi / 32 * 6.2832;
  PAL.push(display.color(
    Math.floor(128 + 127 * Math.sin(t)),
    Math.floor(128 + 127 * Math.sin(t + 2.094)),
    Math.floor(128 + 127 * Math.sin(t + 4.188))
  ));
}

function contains(arr, ch) {
  if (!arr) return false;
  for (var i = 0; i < arr.length; i++) if (arr[i] == ch) return true;
  return false;
}

function zoomLevel() {
  var zl = Math.round(Math.log(3.5 / scale) / Math.LN2);
  return zl < 0 ? 0 : zl;
}

function maxIter() {
  var m = 40 + zoomLevel() * 10;
  return m > 160 ? 160 : m;
}

function mand(a, b, maxIt) {
  // points inside the main cardioid / period-2 bulb never escape:
  // detect them analytically instead of burning maxIt iterations
  var am = a - 0.25, b2 = b * b;
  var q = am * am + b2;
  if (q * (q + am) <= 0.25 * b2) return maxIt;
  var a1 = a + 1;
  if (a1 * a1 + b2 <= 0.0625) return maxIt;
  var zr = 0, zi = 0, zr2 = 0, zi2 = 0, it = 0;
  while (it < maxIt && zr2 + zi2 <= 4) {
    zi = 2 * zr * zi + b;
    zr = zr2 - zi2 + a;
    zr2 = zr * zr;
    zi2 = zi * zi;
    it++;
  }
  return it;
}

function navHeld() {
  var k = keyboard.getKeysPressed();
  return contains(k, ";") || contains(k, ",") || contains(k, ".") ||
         contains(k, "/") || contains(k, "z") || keyboard.getSelPress();
}

// coarse preview grid: one iteration count per 6px block
var CW = Math.ceil(W / 6), CH = Math.ceil(H / 6);
var coarse = [], flat = [];

function itColor(it, maxIt) {
  return it >= maxIt ? C_IN : PAL[it & 31];
}

function render() {
  var maxIt = maxIter();
  var ps = scale / W;
  var x, y, a, b, it, c, runX, runC;

  // pass 1: 6px preview; remember each block's iteration count.
  // Same-color cells in a row are merged into one rect: display calls are
  // expensive on the ESP32, and neighbors usually share a color.
  for (y = 0; y < H; y += 6) {
    if (keyboard.getEscPress() || navHeld()) return false;
    b = cy + (y - H / 2 + 3) * ps;
    var rowC = (y / 6) * CW;
    runX = 0; runC = null;
    for (x = 0; x < W; x += 6) {
      a = cx + (x - W / 2 + 3) * ps;
      it = mand(a, b, maxIt);
      coarse[rowC + x / 6] = it;
      c = itColor(it, maxIt);
      if (runC === null) { runX = x; runC = c; }
      else if (c != runC) {
        display.drawFillRect(runX, y, x - runX, 6, runC);
        runX = x;
        runC = c;
      }
    }
    display.drawFillRect(runX, y, W - runX, 6, runC);
  }

  // flat[i] = block matched all its neighbors in the preview, so its area
  // is (almost certainly) uniform and needs no per-pixel math in pass 2
  for (var byi = 0; byi < CH; byi++) {
    for (var bxi = 0; bxi < CW; bxi++) {
      var v = coarse[byi * CW + bxi];
      var f = true;
      for (var dy = -1; dy <= 1 && f; dy++) {
        for (var dx = -1; dx <= 1; dx++) {
          var nx = bxi + dx, ny = byi + dy;
          if (nx < 0 || ny < 0 || nx >= CW || ny >= CH) continue;
          if (coarse[ny * CW + nx] != v) { f = false; break; }
        }
      }
      flat[byi * CW + bxi] = f;
    }
  }

  // pass 2: 2px detail; flat blocks reuse the preview value with no math
  for (y = 0; y < H; y += 2) {
    if (keyboard.getEscPress() || navHeld()) return false;
    b = cy + (y - H / 2 + 1) * ps;
    var rowB = Math.floor(y / 6) * CW;
    runX = 0; runC = null;
    for (x = 0; x < W; x += 2) {
      var bi = rowB + Math.floor(x / 6);
      if (flat[bi]) it = coarse[bi];
      else {
        a = cx + (x - W / 2 + 1) * ps;
        it = mand(a, b, maxIt);
      }
      c = itColor(it, maxIt);
      if (runC === null) { runX = x; runC = c; }
      else if (c != runC) {
        display.drawFillRect(runX, y, x - runX, 2, runC);
        runX = x;
        runC = c;
      }
    }
    display.drawFillRect(runX, y, W - runX, 2, runC);
  }
  return true;
}

function drawHud() {
  var zl = zoomLevel();
  display.drawFillRect(0, 0, 62, 10, C_IN);
  display.setTextSize(1);
  display.setTextColor(C_TEXT);
  display.drawString(zl == 0 ? "x1" : "x2^" + zl, 2, 1);
}

// ---- drain stuck menu keys, then run
delay(300);
keyboard.getEscPress();
keyboard.getAnyPress();
keyboard.getKeysPressed();

var needRender = true;
var wUp = false, wDown = false, wLeft = false, wRight = false;
var wSel = false, wZ = false, wEsc = false;
var running = true;

while (running) {
  if (needRender) {
    needRender = false;
    if (render()) drawHud();
  }

  var keys = keyboard.getKeysPressed();
  var up = contains(keys, ";");
  var dn = contains(keys, ".");
  var lf = contains(keys, ",");
  var rt = contains(keys, "/");
  var zo = contains(keys, "z");

  if (up && !wUp) { cy -= scale * 0.11; needRender = true; }
  if (dn && !wDown) { cy += scale * 0.11; needRender = true; }
  if (lf && !wLeft) { cx -= scale * 0.2; needRender = true; }
  if (rt && !wRight) { cx += scale * 0.2; needRender = true; }
  wUp = up; wDown = dn; wLeft = lf; wRight = rt;

  var sel = keyboard.getSelPress();
  if (sel && !wSel && scale > MIN_SCALE) { scale *= 0.5; needRender = true; }
  wSel = sel;

  if (zo && !wZ && scale < MAX_SCALE) { scale *= 2; needRender = true; }
  wZ = zo;

  var esc = keyboard.getEscPress();
  if (esc && !wEsc) running = false;
  wEsc = esc;

  delay(30);
}

display.fill(C_IN);
