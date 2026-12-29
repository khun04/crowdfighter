import { RECIPES } from "./game/powers.js";

const nameOf = (key) => (key === "rook" ? "Rook" : key === "kiln" ? "Kiln" : "Training bag");
const familyNames = { impact: "Impact", flame: "Flame" };
const strikes = {
  jab: { label: "Jab", action: "pl" },
  cross: { label: "Cross", action: "pr" },
  lhook: { label: "Lead hook", action: "pl", heavy: true },
  rhook: { label: "Rear hook", action: "pr", heavy: true },
};

// All campaign overlays are captions over the physical gym or ring. The world owns navigation.
export function createCornerUI(input) {
  const get = (id) => document.getElementById(id);
  function text(id, value) {
    const el = get(id);
    if (el.textContent !== value) el.textContent = value;
  }
  function mode(value) {
    document.body.dataset.mode = value;
  }
  function gym(station, profile, notice) {
    const other = profile.family === "impact" ? "Flame" : "Impact";
    const stations = {
      rook: [
        "Fight Rook",
        profile.rookWon ? "Rematch · Impact" : "Opening bout · Read his lead hook",
      ],
      kiln: profile.rookWon
        ? ["Fight Kiln", "Flame · Watch his rear glove"]
        : ["Kiln’s corner", "Beat Rook to open this bout"],
      bag: ["Work the bag", "Rehearse your power · No opponent or purse"],
      wraps: profile.longPush
        ? ["Long Push fitted", "Your Impact finisher has extra reach on the shove"]
        : ["Fit Long Push · 5 credits", "Upgrade Impact’s shove · Same three strikes"],
      family: ["Equip " + other, "Glove rack · Switch your active power"],
    };
    const [title, detail] = stations[station] ?? [
      "Explore the gym",
      "Walk up to a station or click its sign",
    ];
    const key =
      station &&
      !(station === "kiln" && !profile.rookWon) &&
      !(station === "wraps" && profile.longPush);
    text("gym-action", title);
    get("use-key").hidden = !key;
    get("use-station").disabled = !key;
    text("gym-detail", detail);
    text("gym-notice", notice);
    text("gym-wallet", profile.credits + " CR");
    text("gym-family", familyNames[profile.family]);
  }
  function fight(state, hints) {
    const c = state.career,
      recipe = RECIPES[c.family];
    text("rival-name", nameOf(c.rival));
    text("live-applause", c.rival === "bag" ? "Practice" : c.applause + " applause");
    text("power-name", familyNames[c.family]);
    const links = Math.min(2, c.playerLinks);
    for (let i = 0; i < 3; i++) {
      const beat = get("link-" + i);
      text("link-" + i, strikes[recipe[i]].label);
      const status = i < links ? "done" : i === links ? "next" : "waiting";
      if (beat.dataset.beat !== status) beat.dataset.beat = status;
    }
    const next = strikes[recipe[links]];
    const key = input.label(next.action);
    text("next-strike", hints ? (next.heavy ? input.label("heavy") + " + " : "") + key : "");
    get("power-line").hidden = !hints;
    get("next-strike").hidden = !hints;
    if (document.body.dataset.family !== c.family) document.body.dataset.family = c.family;
  }
  return { mode, gym, fight };
}
