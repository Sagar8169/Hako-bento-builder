/* Menu data. To add a food: add one line here (and an image in assets/food/). */
'use strict';

const IMG = name => `assets/food/${name}.webp`;   // swap for your own photo URLs

/* Compartments of the box. cap = how many different foods fit. */
const SLOTS = {
  rice:   { label: 'Rice',  cap: 1 },
  main:   { label: 'Main',  cap: 1 },
  crunch: { label: 'Crunch', cap: 1 },
  grill:  { label: 'Grill', cap: 1 },
  greens: { label: 'Sides', cap: 3 },
  sauce:  { label: 'Sauce', cap: 1 },
  extra:  { label: 'Extra', cap: 4 }
};

const STEPS = [
  { slot: 'crunch', title: 'Pick your crunch', hint: 'One golden thing.' },
  { slot: 'main',   title: 'Choose your main', hint: 'The heart of the box.' },
  { slot: 'grill',  title: 'Add your grill',   hint: 'Something off the fire.' },
  { slot: 'greens', title: 'Add your sides',   hint: 'Up to three.' },
  { slot: 'sauce',  title: 'Add your sauce',   hint: 'Pour one into the cup.' },
  { slot: 'extra',  title: 'One last extra',   hint: 'Optional. Tap again to take it out.' }
];

/* id, name, compartment, price, image, fallback colour */
const FOODS = [
  ['rice',          'Sesame rice',       'rice',   3, 'rice',       '#f4efe0'],
  ['chicken-katsu', 'Chicken katsu',     'crunch', 7, 'katsu',      '#c9822f'],
  ['karaage',       'Karaage',           'crunch', 7, 'karaage',    '#a9641c'],
  ['ebi-tempura',   'Ebi tempura',       'crunch', 8, 'ebi',        '#dc9a33'],
  ['korokke',       'Potato korokke',    'crunch', 5, 'korokke',    '#b8691a'],
  ['teriyaki',      'Teriyaki chicken',  'main',   7, 'chicken',    '#b4611d'],
  ['bulgogi',       'Beef bulgogi',      'main',   8, 'bulgogi',    '#6b2a10'],
  ['salmon',        'Grilled salmon',    'main',   9, 'salmon',     '#f3793c'],
  ['tofu',          'Seared tofu',       'main',   6, 'tofu',       '#eec96f'],
  ['gyoza',         'Yaki gyoza',        'grill',  5, 'gyoza',      '#e8c783'],
  ['yakitori',      'Yakitori',          'grill',  6, 'yakitori',   '#b8661f'],
  ['shumai',        'Pork shumai',       'grill',  5, 'shumai',     '#f2dc8e'],
  ['cucumber',      'Cucumber pickles',  'greens', 2, 'cucumber',   '#a8c258'],
  ['takuan',        'Takuan',            'greens', 2, 'takuan',     '#fccf20'],
  ['kimchi',        'Kimchi',            'greens', 2, 'kimchi',     '#c72a12'],
  ['edamame',       'Edamame',           'greens', 2, 'edamame',    '#6f9f2e'],
  ['broccoli',      'Sesame broccoli',   'greens', 2, 'broccoli',   '#3a7d28'],
  ['sauce-teri',    'Teriyaki dip',      'sauce',  1, 'teriyaki',   '#4a1d08'],
  ['sauce-mayo',    'Spicy mayo',        'sauce',  1, 'spicymayo',  '#e8693a'],
  ['sauce-wasabi',  'Wasabi mayo',       'sauce',  1, 'wasabimayo', '#b9cf6a'],
  ['sauce-chili',   'Chili crisp',       'sauce',  1, 'chilioil',   '#8e1c08'],
  ['x-chicken',     'Extra chicken',     'extra',  4, 'chicken',    '#b4611d'],
  ['x-rice',        'Extra rice',        'extra',  2, 'rice',       '#f4efe0'],
  ['x-sauce',       'Extra sauce',       'extra',  1, 'teriyaki',   '#4a1d08'],
  ['x-veg',         'Extra vegetables',  'extra',  2, 'broccoli',   '#3a7d28'],
  ['tamagoyaki',    'Tamagoyaki',        'extra',  3, 'tamago',     '#fbd23c']
].map(([id, name, compartment, price, image, color]) =>
  ({ id, name, compartment, price, image: IMG(image), color }));
