import { Vector3 } from "three";
import {
  ATTACKS,
  COMBOS,
  MOVES,
  comboDurationFactor,
  crowdGain,
  isKick,
  isLeftMove,
} from "./moves.js";
import { createGuardPredictor } from "./opponent.js";
import { createFightState } from "./state.js";
import {
  RECIPES,
  RIVALS,
  applaud,
  clearPattern,
  createPowerBout,
  recordContact,
  tickPowers,
} from "./powers.js";

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const dodgeFor = { sl: "l", sr: "r", duck: "d" };
const guards = [
  ["pl", "L"],
  ["pr", "R"],
  ["kl", "LL"],
  ["kr", "LR"],
  ["kl2", "LL"],
  ["kr2", "LR"],
];
const attacks = new Set(guards.map(([action]) => action));
const enemyMoves = ["jab", "cross", "lhook", "rhook", "rbody", "lbody", "rlow", "llow"];
const rightOf = (direction) => new Vector3(-direction.z, 0, direction.x);
const axis = (held, positive, negative) => Number(!!held(positive)) - Number(!!held(negative));

export function createGame({ hiss, thud, burst, powerRelease }) {
  let state = createFightState(1);
  let predictor = createGuardPredictor(1);
  let careerOptions = null;
  let rival = null;
  const game = {
    get state() {
      return state;
    },
    level: 1,
    speed: 1,
    force: 1,
    prompts: true,
    reset,
    startCareer,
    guardZone,
    press,
    step,
    togglePrompts() {
      game.prompts = !game.prompts;
      say(game.prompts ? "Prompts on" : "Prompts off");
    },
  };

  function reset(level) {
    if (level !== undefined) {
      if (!Object.hasOwn(COMBOS, level)) throw new RangeError("Unknown fight level");
      game.level = Number(level);
      careerOptions = null;
      rival = null;
      predictor = createGuardPredictor(game.level);
    }
    state = createFightState(game.level);
    if (careerOptions) {
      predictor = createGuardPredictor(game.level);
      state.career = createPowerBout(careerOptions);
      const profile = RIVALS[careerOptions.rival];
      rival = profile.family ? profile : null;
      state.opponentHealth = state.opponentMaxHealth = profile.health;
      if (rival) enter("idle", 0.65 / rival.pace);
    }
  }

  function startCareer(options) {
    if (!Object.hasOwn(RIVALS, options.rival) || !Object.hasOwn(RECIPES, options.family)) {
      throw new RangeError("Unknown career rival or power");
    }
    game.level = 2;
    careerOptions = { ...options };
    reset();
  }

  function say(message) {
    state.message = message;
    state.messageRemaining = 0.9;
  }

  function heat(amount) {
    const change = amount > 0 ? amount * crowdGain(game.speed) : amount;
    state.crowdSurge = clamp(state.crowdSurge + change, 0, 100);
  }

  function flash(color, intensity) {
    state.flashColor = color;
    state.flashOpacity = intensity;
  }

  function enter(phase, duration) {
    state.phase = phase;
    state.phaseRemaining = state.phaseDuration = duration;
  }

  function resolvePower(actor, move, clean, direction) {
    const bout = state.career;
    if (!bout) return null;
    const equipped = actor === "player" ? bout.family : bout.opponentFamily;
    if (
      clean &&
      equipped === "flame" &&
      bout[actor + "Armed"] &&
      move === "rhook" &&
      state.playerPosition.distanceTo(state.opponentPosition) > 1.55
    ) {
      clearPattern(bout, actor);
      say("Flare out of range");
      return null;
    }
    const family = recordContact(bout, actor, move, clean, state.time);
    if (!family) return null;
    const target = actor === "player" ? "opponent" : "player";
    if (family === "impact") {
      const amount = actor === "player" && bout.longPush ? 1.3 : 1;
      const position = state[target + "Position"];
      const edge = target === "player" ? 3 : 3.2;
      position.addScaledVector(direction, amount);
      position.x = clamp(position.x, -edge, edge);
      position.z = clamp(position.z, -edge, edge);
    } else {
      // A fresh flare refreshes one burn; individual burn ticks cannot link a combo.
      bout[target + "Scorch"] = 2;
    }
    // Keep the family effect visible under the ordinary hit flash.
    if (actor === "opponent") state.flashOpacity = Math.min(state.flashOpacity, 0.15);
    powerRelease?.(family);
    say((actor === "player" ? "" : "Rival · ") + (family === "impact" ? "IMPACT" : "SCORCH"));
    return family;
  }

  function guardZone(held) {
    if (
      !held("guard") ||
      state.guardBreakRemaining > 0 ||
      state.knockout ||
      (state.moveRemaining > 0 && !(state.strikeResolved && state.canChain))
    )
      return "";
    for (const [action, zone] of guards) if (held(action)) return zone;
    return "H";
  }

  function strike(action, held, heavy = held("heavy")) {
    if (state.knockout || state.playerDownRemaining > 0 || held("guard")) return;
    if (state.strikeCooldown > 0 && !(state.strikeResolved && state.canChain)) {
      if (!state.strikeResolved) state.chainLength = 0;
      if (state.strikeCooldown < 0.3) state.queuedStrike = { action, heavy };
      return;
    }
    const left = action[1] === "l";
    const kick = action[0] === "k";
    if (kick && game.level === 1) return say("Kicks unlock in level 2");
    const side = left ? "l" : "r";
    const move = kick
      ? side + (heavy ? "body" : "low")
      : heavy
        ? side + "hook"
        : left
          ? "jab"
          : "cross";
    const elapsed = state.time - state.lastContactAt;
    if (state.canChain && elapsed < 0.22) state.chainLength += 1;
    else if (elapsed > 0.8) state.chainLength = 0;
    state.strikeMultiplier =
      (state.counterWindow > 0 ? 1.5 : 1) * (1 + 0.08 * Math.min(6, state.chainLength));
    state.counterWindow = 0;
    state.canChain = false;
    state.queuedStrike = null;
    const flow =
      state.activeMove && state.time - state.moveEndsAt < 0.45
        ? comboDurationFactor(state.activeMove, move)
        : 1;
    state.moveDuration = MOVES[move].duration * Math.max(0.65, 1 - 0.06 * state.chainLength) * flow;
    const toOpponent = state.opponentPosition.clone().sub(state.playerPosition);
    if (toOpponent.length() > 1.35)
      state.playerVelocity.addScaledVector(toOpponent.normalize(), 3.5);
    state.activeMove = move;
    state.moveRemaining = state.moveDuration;
    state.strikeCooldown = state.moveDuration + 0.06;
    state.moveEndsAt = state.time + state.moveDuration;
    state.strikeResolved = false;
    hiss(kick ? 500 : 1400, kick ? 0.25 : 0.1, 0.12);
    state.observedZone = MOVES[move].zone;
    state.guardReactionRemaining =
      0.16 +
      Math.random() * 0.16 +
      state.reactionDelay +
      (state.phase === "open" ? 0.12 : 0) +
      (state.opponentGuard !== "rest" && state.opponentGuard !== state.observedZone ? 0.08 : 0);
    if (state.career) state.guardReactionRemaining += rival ? 0.09 : 0.25;
  }

  function press(action, held) {
    if (action === "guard") state.guardPressedAt = state.time;
    if (action === "dash" && state.playerDownRemaining <= 0 && state.time > state.nextDashAt) {
      state.nextDashAt = state.time + 0.5;
      const direction = state.opponentPosition.clone().sub(state.playerPosition).normalize();
      const side = axis(held, "right", "left");
      const forward = axis(held, "fwd", "back") || (side ? 0 : 1);
      state.playerVelocity
        .copy(direction)
        .multiplyScalar(forward)
        .addScaledVector(rightOf(direction), side)
        .setLength(9);
      hiss(1800, 0.2, 0.2);
    }
    const dodge = dodgeFor[action];
    if (
      dodge &&
      state.dodgeCooldown <= 0 &&
      !state.knockout &&
      (state.moveRemaining <= 0 || (state.strikeResolved && state.canChain)) &&
      state.playerDownRemaining <= 0
    ) {
      state.moveRemaining = state.strikeCooldown = 0;
      state.dodgeDirection = dodge;
      state.dodgeRemaining = 0.4;
      state.dodgeCooldown = 0.55;
      hiss(900, 0.15, 0.07);
    }
    if (attacks.has(action)) strike(action, held);
  }

  function land() {
    const move = state.activeMove;
    const { zone, impulse: baseImpulse, daze } = MOVES[move];
    const forward = state.opponentPosition.clone().sub(state.playerPosition);
    const distance = forward.length();
    forward.normalize();
    if (!state.ragdollJoints) return;
    if (state.opponentDownRemaining > 0 || distance > 1.85 || Math.abs(state.lookYaw) > 0.6) {
      if (state.career) clearPattern(state.career, "player");
      return say(state.opponentDownRemaining > 0 ? "He is down" : "Missed");
    }

    const fresh = state.lastLandedMove !== move;
    const bout = state.career;
    const enemyFinisher =
      bout?.opponentArmed &&
      enemyMoves[state.attackIndex] === RECIPES[bout.opponentFamily][2] &&
      (state.phase === "wind" || state.phase === "strike");
    const interrupt =
      state.phase === "wind" &&
      fresh &&
      state.phaseRemaining < state.phaseDuration * (rival ? 0.38 : 0.55);
    if (interrupt) {
      if (bout) clearPattern(bout, "opponent");
      enter("open", rival ? 0.65 : 0.85);
      state.attackInterrupted = true;
      state.slowMotionRemaining = 0.3;
    }
    const broken = state.postureBreakRemaining > 0;
    const finisher = broken && baseImpulse > 30;
    const exposed = bout && (bout.rival === "bag" || state.phase === "open");
    const open = interrupt || broken || exposed || state.opponentGuard !== zone;
    const momentum = 1 + 0.25 * clamp(state.playerVelocity.dot(forward), -1, 2);
    const impulse =
      (finisher ? 2.2 : 1) *
      baseImpulse *
      state.strikeMultiplier *
      game.force *
      (1 + state.crowdSurge / (rival ? 165 : 50)) *
      momentum;
    const transferred = open ? impulse : impulse * 0.25;
    const direction = forward.clone();
    if (move !== "jab" && move !== "cross")
      direction.addScaledVector(rightOf(forward), isLeftMove(move) ? 0.9 : -0.9);
    direction.y = move === "cross" ? 0.3 : 0.1;
    direction.normalize();
    const joints =
      zone === "m" ? [1, 2, 3, 4] : zone === "l" ? (isLeftMove(move) ? [10, 12] : [9, 11]) : [0];
    for (const index of joints) {
      const joint = state.ragdollJoints[index];
      joint.velocity.addScaledVector(direction, transferred / joints.length / joint.mass);
      joint.slack = Math.min(1, joint.slack + transferred / 70);
    }
    state.opponentVelocity.addScaledVector(forward, transferred / 55);
    state.opponentStun = Math.min(0.7, state.opponentStun + transferred / 220);
    state.opponentInstability += transferred * (zone === "l" ? 1.4 : 1);
    const strength = Math.min(2.5, impulse / 40);
    state.hitStopRemaining = open ? 0.03 + 0.05 * strength : 0.02;
    state.cameraShake = open ? 0.05 * strength + 0.02 : 0.02;
    burst(state.ragdollJoints[joints[0]].position, open ? Math.floor(6 + strength * 8) : 3);
    thud(isKick(move) ? 110 : 220, 0.1 + strength / 10, 0.5);
    hiss(open ? 2500 : 600, 0.06, open ? 0.3 : 0.1);
    if (open && impulse > 30) thud(60, 0.35, 0.8);
    predictor.learn(state.recentMoves, zone);
    state.recentMoves.unshift(move);
    if (state.recentMoves.length > 2) state.recentMoves.pop();
    state.predictedZone = predictor.predict(state.recentMoves);
    state.predictedGuardDelay = 0.22 + state.reactionDelay * 0.5;
    if (bout && open) {
      // A landed blow beats the reactive guard. Give the follow-up a beat before the rival adapts.
      state.observedZone = "";
      state.opponentGuard = "rest";
      state.predictedGuardDelay += rival ? 0.2 : 0.65;
    }
    state.reactionDelay = Math.min(0.6, state.reactionDelay + daze);
    if (zone === "l" && state.phase === "idle") state.phaseRemaining += rival ? 0.12 : 0.3;
    state.lastLandedMove = move;
    state.canChain = open;
    const postureGain = impulse * (open ? 0.18 : 0.25) * (rival ? 0.65 : 1);
    state.opponentPosture = Math.min(100, state.opponentPosture + postureGain);
    if (open) {
      state.opponentHealth -=
        impulse * (rival ? 0.3 : 0.45) * (fresh ? 1 : 0.5) * (interrupt ? 1.5 : 1);
      flash("#fff", Math.min(0.5, impulse / 250));
      heat(interrupt ? 18 : fresh ? 10 : 0);
      say((interrupt ? "Interrupted! " : fresh ? "" : "Seen it. ") + Math.round(impulse) + " N·s");
    } else {
      state.opponentHealth -= impulse * (rival ? 0.035 : 0.06);
      say("Blocked");
      state.strikeCooldown += 0.3;
      if (state.phase === "idle" && (!fresh || baseImpulse > 30)) {
        state.attackIndex = { c: 1, s: 0, m: 6, l: 5 }[zone];
        state.comboStep = 99;
        state.attackInterrupted = false;
        enter("wind", rival ? 0.31 / rival.pace : 0.55);
        say("He counters!");
      }
    }
    const power = resolvePower("player", move, open, forward);
    if (bout) {
      const pushedOut =
        power === "impact" && state.playerPosition.distanceTo(state.opponentPosition) > 1.8;
      if (pushedOut && enemyFinisher && !interrupt) {
        clearPattern(bout, "opponent");
        enter("open", 1.15);
        state.attackInterrupted = true;
      }
      if (enemyFinisher && pushedOut) applaud(bout, "reversal", 4);
      else if (enemyFinisher && interrupt) applaud(bout, "break:" + move, 3);
      else if (power) applaud(bout, power, 2);
      else if (interrupt) applaud(bout, "interrupt:" + move, 1);
    }
    if (finisher && bout?.rival !== "bag") {
      state.opponentPosture = state.postureBreakRemaining = state.opponentInstability = 0;
      state.opponentDownRemaining = rival ? 1.7 : 3;
      state.opponentHealth -= rival ? 12 : 20;
      for (const joint of state.ragdollJoints) {
        joint.velocity.addScaledVector(direction, 5);
        joint.velocity.y += 2.5;
      }
      state.slowMotionRemaining = 1;
      enter("idle", state.opponentDownRemaining + 0.6);
      say("Finisher!");
      heat(30);
    }
    if (state.opponentInstability > (rival ? 185 : 120) && bout?.rival !== "bag") {
      state.opponentInstability = 0;
      state.opponentDownRemaining = rival ? 1.55 : 2.8;
      state.observedZone = "";
      state.attackInterrupted = true;
      enter("idle", state.opponentDownRemaining + 0.6);
      heat(15);
      say("He’s down!");
    }
    if (bout && (state.opponentDownRemaining > 0 || state.postureBreakRemaining > 0)) {
      clearPattern(bout, "opponent");
    }
  }

  function defend(dt, held) {
    state.guardReactionRemaining -= dt;
    state.predictedGuardDelay -= dt;
    state.reactionDelay = Math.max(0, state.reactionDelay - 0.15 * dt);
    if (state.observedZone && state.guardReactionRemaining <= 0) {
      state.opponentGuard = state.observedZone;
      state.observedZone = "";
    }
    if (
      state.predictedZone &&
      state.predictedGuardDelay <= 0 &&
      !state.observedZone &&
      state.moveRemaining <= 0
    ) {
      state.opponentGuard = state.predictedZone;
      state.predictedZone = "";
    }
    if (state.time - state.moveEndsAt > 1.8) state.opponentGuard = "rest";
    if (state.queuedStrike && state.strikeCooldown <= 0) {
      const queued = state.queuedStrike;
      state.queuedStrike = null;
      strike(queued.action, held, queued.heavy);
    }
  }

  function impact(held) {
    const attack = ATTACKS[state.attackIndex];
    const guard = guardZone(held);
    const forward = state.opponentPosition.clone().sub(state.playerPosition).normalize();
    const impulse = attack.impulse * (1 + 0.25 * clamp(state.playerVelocity.dot(forward), -1, 2));
    if (state.playerDownRemaining > 0) return;
    if (state.playerPosition.distanceTo(state.opponentPosition) > 1.8) return say("Out of range");
    if (state.dodgeRemaining > 0 && state.dodgeDirection === attack.def) {
      heat(12);
      const perfect = state.dodgeRemaining > 0.22;
      if (state.career) applaud(state.career, "evade:" + attack.def, perfect ? 2 : 1);
      state.counterWindow = 1.2;
      state.canChain = state.strikeResolved = true;
      state.lastContactAt = state.time;
      state.strikeCooldown = state.moveRemaining = 0;
      state.opponentPosture = Math.min(100, state.opponentPosture + (perfect ? 22 : 8));
      if (perfect) {
        state.slowMotionRemaining = 0.4;
        return say("Perfect!");
      }
      return say(attack.def === "d" ? "Ducked" : "Slipped");
    }
    if (guard === attack.def || (guard === "H" && ["r", "l", "d"].includes(attack.def))) {
      const parry = state.time - state.guardPressedAt < 0.2;
      if (parry && state.career) applaud(state.career, "parry:" + attack.def, 2);
      if (!parry) state.guardStamina -= impulse * 0.7;
      state.counterWindow = 1.2;
      state.opponentPosture = Math.min(100, state.opponentPosture + (parry ? 25 : 6));
      if (parry) {
        state.slowMotionRemaining = 0.35;
        state.canChain = state.strikeResolved = true;
        state.lastContactAt = state.time;
        state.strikeCooldown = 0;
        thud(600, 0.15, 0.4);
      }
      state.playerVelocity.addScaledVector(forward, -impulse / 60);
      heat(guard === "H" ? 4 : 12);
      state.cameraShake = 0.03;
      if (state.guardStamina <= 0) {
        state.guardStamina = 0;
        state.guardBreakRemaining = 2;
        return say("Guard broken");
      }
      return say(parry ? "Parry!" : attack.def.length > 1 ? "Checked" : "Guarded");
    }
    state.playerHealth -= impulse * (rival ? 0.43 : 0.4);
    state.playerVelocity.addScaledVector(forward, -impulse / 20);
    state.headRecoilVelocity += (impulse / 9) * (attack.limb % 2 ? 1 : -1);
    state.playerInstability += impulse;
    if (state.playerInstability > 100) {
      state.playerInstability = 0;
      state.playerDownRemaining = 1.8;
    }
    heat(-30);
    state.lastLandedMove = "";
    state.cameraShake = 0.09;
    flash("#e5484d", 0.5);
    say(state.playerDownRemaining > 0 ? "You’re down!" : "Hit, " + Math.round(impulse) + " N·s");
    thud(90, 0.3, 0.7);
    state.hitStopRemaining = 0.09;
    if (
      state.career &&
      ((!state.strikeResolved && state.moveRemaining > 0) || state.playerDownRemaining > 0)
    ) {
      clearPattern(state.career, "player");
    }
    state.strikeResolved = true;
    state.moveRemaining = 0;
    state.strikeCooldown = 0.35;
    return true;
  }

  function windDuration(opening) {
    const kick = state.attackIndex > 3;
    if (!rival) return opening ? (kick ? 0.75 : 0.65) : kick ? 0.5 : 0.42;
    // The armed glove identifies the power before its final swing, even in Kiln's fastest string.
    if (state.career.opponentArmed) return 0.36;
    return ((opening ? 0.38 : 0.23) + (kick ? 0.07 : 0)) / rival.pace;
  }

  function advanceOpponent(dt, held) {
    if (state.career?.rival === "bag") return;
    state.phaseRemaining -= dt;
    if (state.phaseRemaining > 0) return;
    const sequence = state.career ? RIVALS[state.career.rival].combos : COMBOS[game.level];
    const combo = sequence[state.comboIndex];
    switch (state.phase) {
      case "idle":
        if (state.playerPosition.distanceTo(state.opponentPosition) > 1.6) {
          state.phaseRemaining = 0.1;
          return;
        }
        state.comboStep = 0;
        state.attackIndex = combo[0];
        state.attackInterrupted = false;
        enter("wind", windDuration(true));
        break;
      case "wind":
        enter("strike", rival ? 0.15 / rival.pace : state.attackIndex > 3 ? 0.22 : 0.18);
        hiss(700, 0.18, 0.15);
        break;
      case "strike": {
        const clean = impact(held) === true;
        if (state.career) {
          resolvePower(
            "opponent",
            enemyMoves[state.attackIndex],
            clean,
            state.playerPosition.clone().sub(state.opponentPosition).normalize(),
          );
        }
        state.comboStep++;
        if (state.comboStep < combo.length) enter("back", rival ? 0.11 / rival.pace : 0.14);
        else enter("open", rival ? 0.68 / rival.pace : 1.2);
        break;
      }
      case "back":
        state.attackIndex = combo[state.comboStep];
        enter("wind", windDuration(false));
        break;
      default:
        state.comboIndex =
          state.comboIndex + 1 < sequence.length ? state.comboIndex + 1 : state.career ? 0 : 4;
        enter("idle", rival ? 0.34 / rival.pace : 0.8);
    }
  }

  function advanceRound(dt, held, forward, right, guard, strafe) {
    const walk = axis(held, "fwd", "back");
    const movement = forward
      .clone()
      .multiplyScalar(walk * 2.1)
      .addScaledVector(right, strafe * 1.9);
    movement.multiplyScalar(state.playerDownRemaining > 0 ? 0 : guard ? 0.6 : 1);
    state.playerVelocity.lerp(movement, 1 - Math.exp(-11 * dt));
    state.playerPosition.addScaledVector(state.playerVelocity, dt);
    state.playerPosition.x = clamp(state.playerPosition.x, -3, 3);
    state.playerPosition.z = clamp(state.playerPosition.z, -3, 3);
    const distance = state.playerPosition.distanceTo(state.opponentPosition);
    const closing =
      state.phase === "idle" || state.phase === "wind" || (rival && state.phase === "back");
    if (closing && distance > 1.35 && (!rival || state.opponentDownRemaining <= 0))
      state.opponentPosition.addScaledVector(forward, -(rival?.chase ?? 1.3) * dt);
    if (state.phase === "idle" && state.career?.rival !== "bag")
      state.opponentPosition.addScaledVector(right, Math.sin(state.time * 0.9) * 0.5 * dt);
    if (distance < 0.95) state.playerPosition.addScaledVector(forward, distance - 0.95);
    if (!guard) state.guardStamina = Math.min(100, state.guardStamina + 20 * dt);

    heat(-2 * dt);
    if (state.career) tickPowers(state.career, state, dt);
    advanceOpponent(dt, held);
    defend(dt, held);
    state.counterWindow -= dt;
    if (state.time - state.moveEndsAt > 1.2)
      state.opponentPosture = Math.max(0, state.opponentPosture - 6 * dt);
    if (state.postureBreakRemaining > 0) {
      state.postureBreakRemaining -= dt;
      if (state.postureBreakRemaining <= 0) state.opponentPosture = 40;
    }
    if (state.activeMove) {
      state.moveRemaining -= dt;
      if (!state.strikeResolved && state.moveRemaining < state.moveDuration * 0.4) {
        state.strikeResolved = true;
        state.lastContactAt = state.time;
        land();
      }
    }
    if (state.career?.rival === "bag") {
      if (state.opponentHealth <= 0) state.opponentHealth = state.opponentMaxHealth;
      state.opponentPosture = 0;
    }
    if (state.opponentPosture >= 100 && state.postureBreakRemaining <= 0) {
      if (state.career) clearPattern(state.career, "opponent");
      state.postureBreakRemaining = 2.4;
      state.observedZone = "";
      state.attackInterrupted = true;
      enter("open", 2.4);
      state.slowMotionRemaining = 0.5;
      say("Posture broken! Hit him heavy");
    }
    if (state.opponentHealth <= 0) {
      state.knockout = 1;
      const multiplier = 1 + state.crowdSurge / 50;
      for (const joint of state.ragdollJoints || []) {
        joint.velocity.addScaledVector(forward, (1.5 + multiplier) * game.force);
        joint.velocity.y += 1.5 + multiplier * 0.5;
      }
      thud(70, 0.8, 1);
      hiss(900, 1.5, 0.5);
      say(state.career ? "Knockout!" : "Knockout! R rematch, M menu");
    } else if (state.playerHealth <= 0) {
      state.knockout = 2;
      say(state.career ? "Down for the count." : "You are down. R to retry");
    }
  }

  // The pose and ragdoll passes use the same direction and adjusted clock as combat.
  function step(dt, held) {
    if (state.hitStopRemaining > 0) {
      state.hitStopRemaining -= dt;
      dt *= 0.08;
    } else if (state.slowMotionRemaining > 0) {
      state.slowMotionRemaining -= dt;
      dt *= 0.35;
    }
    state.time += dt;
    state.messageRemaining -= dt;
    state.dodgeRemaining -= dt;
    state.dodgeCooldown -= dt;
    state.strikeCooldown -= dt;
    state.guardBreakRemaining -= dt;
    state.cameraShake *= Math.exp(-9 * dt);
    state.flashOpacity = Math.max(0, state.flashOpacity - 2 * dt);
    state.lookYaw *= Math.exp(-0.7 * dt);
    const forward = state.opponentPosition.clone().sub(state.playerPosition).setY(0).normalize();
    const right = rightOf(forward);
    const guard = guardZone(held);
    const strafe = axis(held, "right", "left");
    if (state.knockout) state.messageRemaining = 1;
    else advanceRound(dt, held, forward, right, guard, strafe);
    state.opponentPosition.addScaledVector(state.opponentVelocity, dt);
    state.opponentVelocity.multiplyScalar(Math.exp((state.knockout === 1 ? -1 : -5) * dt));
    for (const key of ["x", "z"]) {
      if (Math.abs(state.opponentPosition[key]) > 3.2) {
        state.opponentPosition[key] = Math.sign(state.opponentPosition[key]) * 3.2;
        state.opponentVelocity[key] *= -0.6;
      }
    }
    return { dt, forward, right, guard, strafe };
  }

  return game;
}
