# Mandelbrot

An interactive Mandelbrot set explorer for the M5Stack Cardputer running
Bruce. Pan around and zoom in up to ×2^42.

## Features

- **Progressive rendering:** a coarse 6px preview appears first, then a 2px
  detail pass refines it. Any navigation key aborts the render, so moving
  around stays responsive even mid-frame.
- **Adaptive iteration count:** the deeper you zoom, the more iterations are
  used (40 at ×1 up to 160), so detail doesn't wash out.
- **Cardioid / period-2 bulb shortcut:** points inside the two biggest black
  regions are detected analytically and skip iteration entirely (~60% fewer
  iterations on the default view).
- **Run-merged drawing:** same-color neighbors in a row are drawn as one
  rectangle (~4.5× fewer display calls, which are expensive on the ESP32).
- **Smart refinement:** the detail pass skips blocks whose 6px preview matched
  all neighboring blocks (~1.5× fewer computations; misplaced pixels are
  under 0.1% even on busy views).
- 32-color smooth rainbow palette; points inside the set are black.
- Zoom indicator (`x2^N`) in the top-left corner.

## Controls

| Key | Action |
|-----|--------|
| `;` `,` `.` `/` (arrows) | pan up / left / down / right |
| `Enter` | zoom in ×2 (at screen center) |
| `z` | zoom out ×2 |
| `` ` `` | exit |

Aim by panning until the interesting area is centered, then press `Enter`.

## Install

Copy `mandelbrot.js` to the Cardputer's storage and launch it from the Bruce
menu → Scripts. No SD card required.

## Configuration

- Palette: the `PAL` generation loop at the top (32 entries, sine rainbow).
- Render quality/speed: pass sizes are hardcoded in `render()` — a 6px
  preview pass and a 2px detail pass.
- Iteration limits: see `maxIter()` (base 40, +10 per zoom level, cap 160).

## Notes

- Zooming stops at ×2^42: beyond that, 64-bit float precision runs out and
  the image would degrade into blocks.
