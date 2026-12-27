// Session & timer management to prevent stale async callbacks across rounds
export function createScheduler() {
  let gameSessionId = 0;
  let pendingTimers = [];

  function nextSession() {
    gameSessionId++;
    clearAll();
    return gameSessionId;
  }

  function getSessionId() {
    return gameSessionId;
  }

  function schedule(fn, ms) {
    const sid = gameSessionId;
    const id = setTimeout(() => {
      pendingTimers = pendingTimers.filter(x => x !== id);
      if (sid === gameSessionId) fn();
    }, ms);
    pendingTimers.push(id);
    return id;
  }

  function clearAll() {
    for (const id of pendingTimers) clearTimeout(id);
    pendingTimers = [];
  }

  function aiDelay(kind = "discard", speed = "normal") {
    const mult = speed === "slow" ? 1.55 : (speed === "fast" ? 0.55 : 1.0);
    if (kind === "draw") return Math.round(280 * mult);
    if (kind === "call") return Math.round(420 * mult);
    return Math.round(520 * mult);
  }

  return { nextSession, getSessionId, schedule, clearAll, aiDelay };
}
