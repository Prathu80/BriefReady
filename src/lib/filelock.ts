/** A lock file for several Node processes on ONE machine sharing one local disk. It is not safe across servers. */
import { closeSync, openSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs';

const sleep = (ms: number) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

/** True when the process that wrote the lock is gone. Our own id means a leftover, because writes never overlap inside one process. */
function abandoned(lock: string) {
  try {
    const pid = Number(readFileSync(lock, 'utf8'));
    if (!pid) return Date.now() - statSync(lock).mtimeMs > 10_000; // crashed between creating and writing
    if (pid === process.pid) return true;
    process.kill(pid, 0);
    return false;
  } catch (e: any) {
    return e.code === 'ESRCH';
  }
}

/** Returns the release function, or null if another process kept the lock for about two seconds. */
export function lockFile(file: string): (() => void) | null {
  const lock = `${file}.lock`;
  for (let i = 0; i < 200; i++) {
    try {
      const fd = openSync(lock, 'wx', 0o600);
      try { writeFileSync(fd, String(process.pid)); } finally { closeSync(fd); }
      return () => { try { unlinkSync(lock); } catch { /* already gone */ } };
    } catch (e: any) {
      if (e.code !== 'EEXIST') throw e;
      if (abandoned(lock)) { try { unlinkSync(lock); } catch { /* another process cleared it */ } } else sleep(10);
    }
  }
  return null;
}
