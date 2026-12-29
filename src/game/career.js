const fresh = () => ({
  credits: 0,
  family: "impact",
  longPush: false,
  rookWon: false,
  kilnWon: false,
  bestTier: { rook: 0, kiln: 0 },
  receipt: null,
});

// Every operation reads and updates the same record in one transaction, including the purse
// and the rival's paid tier. Two gym tabs cannot spend or earn the same credits twice.
export async function openCareer() {
  let db;
  try {
    db = await new Promise((resolve, reject) => {
      const request = indexedDB.open("crowdfighter-corner", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("career");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error("Career storage is busy"));
    });
  } catch {
    // Private browsing may disable IndexedDB. The same loop remains playable this session.
  }
  let memory = fresh();

  function change(edit) {
    if (!db) {
      const value = structuredClone(memory);
      edit?.(value);
      memory = value;
      return Promise.resolve(structuredClone(value));
    }
    return new Promise((resolve, reject) => {
      const tx = db.transaction("career", edit ? "readwrite" : "readonly");
      const store = tx.objectStore("career");
      const read = store.get("profile");
      let profile;
      read.onsuccess = () => {
        profile = read.result ?? fresh();
        if (edit) {
          edit(profile);
          store.put(profile, "profile");
        }
      };
      tx.oncomplete = () => resolve(profile);
      tx.onabort = () => reject(tx.error ?? new Error("Career save was interrupted"));
    });
  }

  return {
    persistent: Boolean(db),
    read: () => change(),
    switchFamily: () =>
      change((p) => {
        p.family = p.family === "impact" ? "flame" : "impact";
      }),
    buyWraps: () =>
      change((p) => {
        if (p.longPush || p.credits < 5) return;
        p.credits -= 5;
        p.longPush = true;
      }),
    settle({ id, rival, won, applause }) {
      if (!["rook", "kiln"].includes(rival)) throw new RangeError("Only ranked bouts earn credits");
      return change((p) => {
        if (p.receipt?.id === id) return;
        const flag = rival === "rook" ? "rookWon" : "kilnWon";
        const score = Math.max(0, Math.floor(applause));
        const tier = Math.min(6, Math.floor(score / 4));
        const firstWinCredits = won && !p[flag] ? 6 : 0;
        const styleCredits = Math.max(0, tier - p.bestTier[rival]);
        const earned = firstWinCredits + styleCredits;
        p.credits += earned;
        p.bestTier[rival] = Math.max(tier, p.bestTier[rival]);
        if (won) p[flag] = true;
        p.receipt = {
          id,
          rival,
          won,
          applause: score,
          firstWinCredits,
          styleCredits,
          earned,
          credits: p.credits,
        };
      });
    },
  };
}
