// One run per voice-call turn. The site sends the same turn id on a retry (its first attempt looked stuck); if that first
// attempt did reach the brain after all, the retry must not run the model and its tools a second time. It gets the
// first run's events replayed from the start, then the rest live, so both attempts stream the same answer.

/**
 * Returns run(turnId, start, emit): calls start(emit) once per turn id and resolves when that run ends. A repeated id
 * within ttlMs replays the recorded events to the new emit and follows the same run. No id: always runs.
 */
export function turnRunner(ttlMs = 120_000, max = 500) {
  const turns = new Map();
  return function run(id, start, emit) {
    if (!id) return start(emit);
    const seen = turns.get(id);
    if (seen) {
      for (const ev of seen.events) emit(ev);
      seen.listeners.add(emit);
      return seen.finished;
    }
    if (turns.size >= max) turns.delete(turns.keys().next().value);
    const turn = { events: [], listeners: new Set([emit]), finished: null };
    turns.set(id, turn);
    turn.finished = Promise.resolve()
      .then(() =>
        start((ev) => {
          turn.events.push(ev);
          for (const l of turn.listeners) l(ev);
        }),
      )
      .then(
        () => void setTimeout(() => turns.delete(id), ttlMs).unref?.(),
        (e) => {
          turns.delete(id); // a failed run is forgotten: a later retry tries again
          throw e;
        },
      );
    return turn.finished;
  };
}
