// A contact is recorded after range, guard and evasion have been resolved.
export const RECIPES = {
  impact: ["jab", "cross", "lhook"],
  flame: ["cross", "jab", "rhook"],
};

export const RIVALS = {
  rook: {
    family: "impact",
    health: 290,
    pace: 1,
    chase: 2.6,
    combos: [
      [0, 1, 2],
      [0, 6],
      [0, 1, 2],
      [1, 0, 1],
    ],
  },
  kiln: {
    family: "flame",
    health: 375,
    pace: 1.12,
    chase: 3,
    combos: [
      [1, 0, 3],
      [1, 1],
      [1, 0, 3],
      [0, 6],
    ],
  },
  bag: { family: null, health: 150, combos: [] },
};

export function createPowerBout({ rival, family, longPush = false }) {
  if (!Object.hasOwn(RIVALS, rival) || !Object.hasOwn(RECIPES, family)) {
    throw new RangeError("Unknown career rival or power");
  }
  return {
    rival,
    family,
    longPush,
    opponentFamily: RIVALS[rival].family,
    playerLinks: 0,
    opponentLinks: 0,
    get playerArmed() {
      return this.playerLinks === 2;
    },
    get opponentArmed() {
      return this.opponentLinks === 2;
    },
    playerDeadline: 0,
    opponentDeadline: 0,
    playerScorch: 0,
    opponentScorch: 0,
    applause: 0,
    recentAwards: [],
    signal: "",
    signalAt: -1,
    signalId: 0,
  };
}

export function clearPattern(bout, actor) {
  bout[actor + "Links"] = 0;
  bout[actor + "Deadline"] = 0;
}

export function recordContact(bout, actor, move, clean, time) {
  const family = actor === "player" ? bout.family : bout.opponentFamily;
  if (!family) return null;
  if (!clean || time > bout[actor + "Deadline"]) clearPattern(bout, actor);
  if (!clean) return null;

  const recipe = RECIPES[family];
  const count = bout[actor + "Links"];
  const next = move === recipe[count] ? count + 1 : Number(move === recipe[0]);
  if (next === recipe.length) {
    clearPattern(bout, actor);
    bout.signal = actor + ":" + family;
    bout.signalAt = time;
    bout.signalId++;
    return family;
  }
  bout[actor + "Links"] = next;
  bout[actor + "Deadline"] = next ? time + 2.4 : 0;
  return null;
}

export function tickPowers(bout, state, dt) {
  for (const actor of ["player", "opponent"]) {
    if (bout[actor + "Links"] && state.time > bout[actor + "Deadline"]) clearPattern(bout, actor);
    const scorch = actor + "Scorch";
    if (bout[scorch] > 0) {
      const elapsed = Math.min(dt, bout[scorch]);
      state[actor + "Health"] -= elapsed * 8;
      bout[scorch] -= elapsed;
    }
  }
}

// Score one outcome per exchange. Repeating a solution exhausts its applause.
export function applaud(bout, event, points) {
  if (bout.rival === "bag") return;
  const repeats = bout.recentAwards.filter((previous) => event === previous).length;
  bout.applause += repeats === 0 ? points : repeats === 1 ? Math.floor(points / 2) : 0;
  bout.recentAwards.push(event);
  if (bout.recentAwards.length > 3) bout.recentAwards.shift();
}
