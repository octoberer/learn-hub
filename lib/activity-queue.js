// This queue belongs to a single signed-in tab. Only one visible detail can
// be pending. A prompt original click commits both counters in one R2 write.
export function createActivityQueue(send) {
  let pending, visiting, lastVisit;

  function flush(includeOpen = false) {
    if (!pending) return;
    const { id, timer, resolve, promise } = pending;
    pending = null;
    clearTimeout(timer);
    resolve(send({ id, kind: includeOpen ? "view-open" : "view" }));
    return promise;
  }

  function visit() {
    if (visiting) return visiting;
    const now = Date.now();
    const day = time => Math.floor((time + 8 * 3600000) / 86400000);
    if (lastVisit != null && now >= lastVisit && now - lastVisit < 900000 && day(lastVisit) === day(now)) {
      return Promise.resolve({ ok: true });
    }
    visiting = send({ kind: "visit" }).then(result => {
      lastVisit = now;
      return result;
    }).finally(() => { visiting = null; });
    return visiting;
  }

  function track(event) {
    if (pending && pending.id === event.id) {
      return event.kind === "open" ? flush(true) : pending.promise;
    }
    flush();
    if (event.kind === "visit") return visit();
    if (event.kind !== "view") return send(event);
    let resolve;
    const promise = new Promise(done => { resolve = done; });
    pending = { id: event.id, promise, resolve, timer: setTimeout(flush, 400) };
    return promise;
  }

  return { track, flush: () => flush() };
}
