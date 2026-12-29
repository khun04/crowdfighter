// Predict which guard to use from the player's last two landed strikes.
export function createGuardPredictor(level) {
  const zones = level === 2 ? ["c", "s", "m", "l"] : ["c", "s"];
  const weights = new Map();

  function features([last = "-", previous = "-"]) {
    return ["*", last, "2" + previous, previous + ">" + last];
  }

  function probabilities(inputs) {
    const scores = zones.map((zone) =>
      Math.exp(1.5 * inputs.reduce((sum, input) => sum + (weights.get(zone + input) || 0), 0)),
    );
    const total = scores.reduce((sum, score) => sum + score, 0);
    return scores.map((score) => score / total);
  }

  function learn(history, targetZone) {
    const inputs = features(history);
    const prior = probabilities(inputs);
    zones.forEach((zone, i) => {
      for (const input of inputs) {
        const key = zone + input;
        const error = Number(zone === targetZone) - prior[i];
        weights.set(key, 0.9 * (weights.get(key) || 0) + 0.5 * error);
      }
    });
  }

  function predict(history) {
    const distribution = probabilities(features(history));
    let sample = Math.random();
    for (let i = 0; i < zones.length - 1; i++) {
      sample -= distribution[i];
      if (sample <= 0) return zones[i];
    }
    return zones[zones.length - 1];
  }

  return { learn, predict };
}
