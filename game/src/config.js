// Papaya Coast Kart GP — shared constants and the starting grid of racers.
// Everything in the game is drawn and synthesised in code: no image or
// audio assets, no libraries, no network requests.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const TOTAL_LAPS = 3;
export const TRACK_WIDTH = 176;

// The eight racers. The player is always the coral kart at index 0; the
// other seven are AI rivals with their own colours, helmets and pace.
export const RACERS = [
  { name: "YOU",    body: "#ff5a3c", trim: "#ffd23c", helmet: "#fff3d6", skill: 1.00 },
  { name: "MANGO",  body: "#ffb020", trim: "#7a3b00", helmet: "#ff5a3c", skill: 0.985 },
  { name: "LAGOON", body: "#14b8c4", trim: "#e8fbff", helmet: "#0b3b4d", skill: 0.978 },
  { name: "VIOLET", body: "#8b5cf6", trim: "#ffd6f2", helmet: "#2a1650", skill: 0.972 },
  { name: "KIWI",   body: "#58c93c", trim: "#eaffd0", helmet: "#14532d", skill: 0.966 },
  { name: "BERRY",  body: "#e83e8c", trim: "#ffe3f1", helmet: "#5b1030", skill: 0.960 },
  { name: "COCO",   body: "#a06a3b", trim: "#ffe9c9", helmet: "#3d2412", skill: 0.954 },
  { name: "STORM",  body: "#3c5aff", trim: "#cfe0ff", helmet: "#101c4d", skill: 0.948 },
];

// Item catalogue. `icon` is drawn with canvas shapes; `label` is what the
// HUD slot and the floating pickup text show, so a screenshot reads clearly.
export const ITEMS = {
  chili:  { label: "CHILI BOOST",  blurb: "instant flame boost" },
  coconut:{ label: "COCONUT SHOT", blurb: "fires ahead, spins a rival" },
  peel:   { label: "PAPAYA PEEL",  blurb: "dropped behind you" },
  comet:  { label: "PAPAYA COMET", blurb: "homes in on the kart ahead" },
  kite:   { label: "GOLDEN KITE",  blurb: "comeback tailwind, untouchable" },
};

export const CONTROLS_LINE =
  "WASD / Arrows drive · SHIFT drift (release for boost) · SPACE use item · P pause";
