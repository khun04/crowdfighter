import test from "node:test";
import assert from "node:assert/strict";
import {
  applaud,
  clearPattern,
  createPowerBout,
  recordContact,
  tickPowers,
} from "../src/game/powers.js";

const fresh = (rival = "kiln") => createPowerBout({ rival, family: "impact" });

test("both fighters must confirm their own recipe, and each finisher releases once", () => {
  const bout = fresh();
  for (const [actor, moves, family] of [
    ["player", ["jab", "cross", "lhook"], "impact"],
    ["opponent", ["cross", "jab", "rhook"], "flame"],
  ]) {
    assert.equal(recordContact(bout, actor, moves[0], true, 0), null);
    assert.equal(recordContact(bout, actor, moves[1], true, 1), null);
    assert.equal(bout[actor + "Armed"], true);
    assert.equal(recordContact(bout, actor, moves[2], true, 2), family);
    assert.equal(bout[actor + "Armed"], false);
    assert.equal(recordContact(bout, actor, moves[2], true, 2.7), null);
  }
  assert.equal(bout.signal, "opponent:flame");
  assert.equal(bout.signalId, 2);
});

test("a blocked final hit, timeout or interrupted windup cannot release", () => {
  const bout = fresh();
  for (const result of ["block", "timeout", "interrupt"]) {
    recordContact(bout, "player", "jab", true, 0);
    recordContact(bout, "player", "cross", true, 1);
    if (result === "timeout") tickPowers(bout, { time: 3.41 }, 0.02);
    if (result === "interrupt") clearPattern(bout, "player");
    const time = result === "timeout" ? 3.42 : 2;
    assert.equal(recordContact(bout, "player", "lhook", result !== "block", time), null);
    assert.equal(bout.playerLinks, 0);
  }
});

test("wrong move can seed a fresh recipe and the link deadline is inclusive", () => {
  const bout = fresh();
  recordContact(bout, "player", "jab", true, 0);
  recordContact(bout, "player", "jab", true, 0.5);
  recordContact(bout, "player", "cross", true, 2.9);
  assert.equal(bout.playerArmed, true);
  assert.equal(recordContact(bout, "player", "lhook", true, 4), "impact");
});

test("Scorch damages only its holder, expires precisely and awards no combo or applause", () => {
  const bout = fresh();
  bout.playerScorch = 2;
  const state = { time: 1, playerHealth: 100, opponentHealth: 100 };
  tickPowers(bout, state, 0.25);
  assert.equal(state.playerHealth, 98);
  tickPowers(bout, state, 5);
  assert.equal(state.playerHealth, 84);
  assert.equal(state.opponentHealth, 100);
  assert.equal(bout.playerScorch, 0);
  assert.equal(bout.applause, 0);
  assert.equal(bout.opponentLinks, 0);
});

test("audience rewards vary by outcome and a practice bout cannot pay applause", () => {
  const bout = fresh();
  for (let i = 0; i < 4; i++) applaud(bout, "impact", 2);
  assert.equal(bout.applause, 3);
  applaud(bout, "reversal", 4);
  assert.equal(bout.applause, 7);
  const practice = fresh("bag");
  applaud(practice, "impact", 2);
  assert.equal(practice.applause, 0);
  assert.equal(recordContact(practice, "opponent", "jab", true, 0), null);
});
