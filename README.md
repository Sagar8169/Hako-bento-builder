# Hako bento builder

Unzip, then open `index.html`. No server or build step.

- `index.html` markup
- `style.css` layout, tray, animations, breakpoints
- `data.js` menu, prices, compartments, steps (edit this to change the food)
- `script.js` state, rendering, drag engine, packing
- `assets/food/` food art, rendered by code (illustrations, not photos)
- `assets/fonts/` self-hosted fonts and their licences

**Use your own photos:** put transparent PNG/WebP files in `assets/food/` and change
the image name or `IMG` in `data.js`.

**Sounds:** off by default. Replace `Sound.play` in `script.js` to use audio files.

**Ordering:** "Order now" is a front-end demo. Nothing is sent or charged.
