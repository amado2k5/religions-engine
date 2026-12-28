// A new version can reach one edge before the others. Only recheck failed
// requests for expected files. A wrong-host response always fails the release.
export async function checkFiles(jobs, { retry = false, pause = ms => new Promise(resolve => setTimeout(resolve, ms)) } = {}) {
  const faults = [];
  let pending = jobs;
  const delays = retry ? [60000, 90000] : [];
  for (;;) {
    const failed = [];
    let next = 0;
    await Promise.all(Array.from({ length: 12 }, async () => {
      while (next < pending.length) {
        const job = pending[next++];
        const errors = [];
        try { await job(errors); } catch (e) { errors.push(String(e.message ?? e)); }
        if (!errors.length) continue;
        if (delays.length && job.retryAfterPropagation) failed.push(job);
        else faults.push(...errors);
      }
    }));
    if (faults.length || !failed.length) return faults;
    const delay = delays.shift();
    console.log(`Rechecking ${failed.length} files after ${delay / 1000} seconds.`);
    await pause(delay);
    pending = failed;
  }
}
