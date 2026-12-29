import test from "node:test";
import assert from "node:assert/strict";
import { openCareer } from "../src/game/career.js";

test("ranked bouts pay each first win and each applause tier once per rival", async () => {
  const store = await openCareer();
  const settle = (id, rival, won, applause) => store.settle({ id, rival, won, applause });
  const loss = await settle("a", "rook", false, 9);
  assert.equal(loss.credits, 2);
  assert.equal(loss.rookWon, false);
  const win = await settle("b", "rook", true, 5);
  assert.equal(win.rookWon, true);
  assert.equal(win.credits, 8);
  assert.equal(win.receipt.firstWinCredits, 6);
  assert.equal(win.receipt.styleCredits, 0);
  assert.deepEqual(await settle("b", "rook", true, 5), win);
  const improvement = await settle("c", "rook", true, 100);
  assert.equal(improvement.receipt.earned, 4);
  const secondRival = await settle("d", "kiln", false, 4);
  assert.equal(secondRival.receipt.earned, 1);
  assert.throws(() => settle("e", "bag", true, 100), RangeError);
});

test("wraps cost five once, preserve the recipe choice and require sufficient credits", async () => {
  const store = await openCareer();
  assert.equal((await store.buyWraps()).longPush, false);
  assert.equal((await store.switchFamily()).family, "flame");
  await store.settle({ id: "win", won: true, rival: "rook", applause: 0 });
  const wraps = await store.buyWraps();
  assert.equal(wraps.longPush, true);
  assert.equal(wraps.credits, 1);
  assert.equal(wraps.family, "flame");
  assert.equal((await store.buyWraps()).credits, 1);
  assert.equal((await store.switchFamily()).family, "impact");
  assert.equal((await store.read()).longPush, true);
});
