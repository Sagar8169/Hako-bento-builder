# Hako bento website: ready-to-use prompt

Copy everything in the block below into your AI tool. Results will differ between tools. Attach your own food photos if you want a photographic look.

```text
Build a premium, interactive, animated Japanese bento ordering website called "Hako" using only HTML, CSS and vanilla JavaScript. No backend, no framework. Give me complete working files (index.html, style.css, data.js, script.js, /assets) that run by opening index.html. Do not give only a plan.

CORE IDEA
The user builds their own lunch by dragging food into a bento box.

LAYOUT
1. Hero banner: big headline "Build your perfect bento", floating food with parallax, a moving menu strip and a "Start building" button.
2. Builder (desktop): food options on the left, large bento box in the center, receipt-style order summary on the right.
3. A scroll-reveal section: "Drag it, Pack it, Eat it".
Add a short intro animation: "Build it. Pack it. Eat it."

BENTO BOX
Black lacquer box with red compartments and real depth: Rice, Main, Crunch, Grill, Sides (up to 3), Sauce, Extra. It starts empty.

SIX STEPS (with progress indicator)
1. Crunch: chicken katsu, karaage, ebi tempura, korokke
2. Main: teriyaki chicken, beef bulgogi, salmon, tofu
3. Grill: gyoza, yakitori, shumai
4. Sides: cucumber, takuan, kimchi, edamame, broccoli
5. Sauce: teriyaki, spicy mayo, wasabi mayo, chili crisp
6. Extras: extra chicken, rice, sauce, vegetables, tamagoyaki
Sesame rice can be added at any step. Keep all food and prices in a JavaScript data file.

DRAG AND DROP (most important)
- Use Pointer Events so mouse and touch both work; never scroll the page during a drag.
- Dragged food follows smoothly, scales up, tilts and casts a shadow.
- The correct compartment glows and food snaps in with a bounce.
- Wrong drop: shake, return, and show a helpful message.
- Click placed food to change or remove it; drag it out to remove.
- Tap or keyboard works as an alternative to dragging.
- On desktop, the mouse cursor is a pair of chopsticks that close while holding food.

ORDER SUMMARY
Live item list, animated total price and a "Pack my bento" button.

PACK AND ORDER
The box moves to the center, the lid closes, a paper band ties it, confetti bursts and it says "Your bento is ready". "Order now" opens a delivery form with an "Autofill demo details" button (fake data only). "Place order" shows a scooter delivery animation: received, cooking, on the way, delivered. State clearly that it is a demo and nothing is charged.

DESIGN
Modern, playful, premium, Japanese-inspired: deep green, vermilion, cream, orange, light wood. Original design, not a generic restaurant template. Appetizing food visuals with fallbacks if an image fails.

QUALITY
Fully responsive from 320px to large desktop with no horizontal scroll. On phones keep progress, box and food options on one screen. Smooth 60fps animations using transform and opacity, optional sound with a toggle, focus states, reduced-motion support, clean commented code.

Before finishing, test the whole flow: start, drag, drop, change, price update, pack, order.
```
