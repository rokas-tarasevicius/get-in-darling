/** Splits a long list of jobs over a few worker threads. The Mac is shared, so never more than half of it. */
import { availableParallelism, setPriority } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

/** Two at a time and politely, because a whole crew of writers may be checking at once. STORY_LANES=6 for somebody alone on the machine. */
export const LANES = Math.max(1, Math.min(Number(process.env.STORY_LANES ?? 2), Math.floor(availableParallelism() / 2)));
try { setPriority(10); } catch { /* Then at the usual priority. */ }
/** In a worker: does the job it was given and answers. True when this thread is a worker, so the tool should do nothing else. */
export function serve(kinds: Record<string, (job: never) => unknown>): boolean {
  if (isMainThread) return false;
  const { kind, jobs } = workerData as { kind: string; jobs: never[] };
  for (const job of jobs) parentPort!.postMessage({ job, result: kinds[kind](job) });
  return true;
}
/** Runs every job in some worker and hands back the results in the order of the jobs. */
export async function spread<J, R>(kind: string, jobs: J[], each?: (r: R, done: number) => void): Promise<R[]> {
  const lanes = Math.min(LANES, jobs.length), out: R[] = new Array(jobs.length), file = fileURLToPath(import.meta.url); let done = 0;
  await Promise.all(Array.from({ length: lanes }, (_, l) => new Promise<void>((ok, no) => {
    const mine = jobs.map((job, i) => ({ job, i })).filter((x) => x.i % lanes === l); let n = 0;
    const w = new Worker(file, { workerData: { kind, jobs: mine.map((x) => x.job) }, execArgv: ['--enable-source-maps'], argv: process.argv.slice(2) });
    w.on('message', (m: { result: R }) => { out[mine[n++].i] = m.result; each?.(m.result, ++done); });
    w.on('error', no); w.on('exit', (code) => (code ? no(new Error(`A worker stopped with code ${code}`)) : ok()));
  })));
  return out;
}
