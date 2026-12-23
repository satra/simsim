// Run experiments on all cores: node scripts/run.mjs E02 [E04 ...] [--smoke]
// Writes results/<id>.json. --smoke runs a tiny version and writes nothing,
// unless --out=DIR names a folder for its files.
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { availableParallelism } from "node:os";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { EXPERIMENTS, byId } from "../experiments/index.js";
import { ROOT, experimentFile, sourceHash } from "./hash.mjs";

const SMALL = { seeds: 1, reps: 1, gens: 3, gait: 1, pre: 3, post: 3, pop: 12, worlds: 1, tests: 3, T: 30, sample: 5, n: 40 };
export function smokeConfig(c) {
  const s = { ...c };
  for (const k in SMALL) if (k in s) s[k] = Math.min(s[k], SMALL[k]);
  return s;
}

if (!isMainThread) {
  const { id, config } = workerData;
  const exp = byId[id];
  parentPort.on("message", ({ i, job }) => {
    const t = performance.now();
    const out = exp.run(job, config);
    parentPort.postMessage({ i, row: { ...job, ...out, seconds: Math.round((performance.now() - t) / 100) / 10 } });
  });
} else {
  const args = process.argv.slice(2);
  const smoke = args.includes("--smoke");
  const dir = args.find((a) => a.startsWith("--out="))?.slice(6);
  const ids = args.filter((a) => !a.startsWith("--"));
  const list = ids.length ? ids.map((id) => byId[id]) : EXPERIMENTS;
  for (const exp of list) await runExperiment(exp, smoke, dir);
}

async function runExperiment(exp, smoke, dir) {
  const config = smoke ? smokeConfig(exp.config) : exp.config;
  const jobs = exp.jobs(config);
  const rows = new Array(jobs.length);
  const t0 = performance.now();
  let next = 0;
  let done = 0;
  const nw = Math.min(jobs.length, availableParallelism());
  await Promise.all(
    Array.from({ length: nw }, () => new Promise((resolve, reject) => {
      const w = new Worker(fileURLToPath(import.meta.url), { workerData: { id: exp.id, config } });
      const give = () => {
        if (next < jobs.length) {
          const i = next++;
          w.postMessage({ i, job: jobs[i] });
        } else w.terminate().then(resolve);
      };
      w.on("message", ({ i, row }) => {
        rows[i] = row;
        done++;
        if (!smoke && (done % 10 === 0 || jobs.length <= 24)) {
          console.log(`${exp.id} ${done}/${jobs.length} ${jobs[i].cond} seed ${jobs[i].seed} ${row.seconds}s ${JSON.stringify(row.metrics)}`);
        }
        give();
      });
      w.on("error", reject);
      give();
    })),
  );
  const seconds = Math.round((performance.now() - t0) / 1000);
  console.log(`${exp.id} finished: ${jobs.length} runs in ${seconds} s on ${nw} threads`);
  if (smoke && !dir) return;
  const { id, slug, stage, title, principles, question, hypothesis, control, rule, primary, secondary = [] } = exp;
  const out = {
    id, slug, stage, title, principles, question, hypothesis, control, rule, primary, secondary, config,
    source: sourceHash(experimentFile(id)),
    ran: { date: new Date().toISOString().slice(0, 10), seconds, threads: nw, node: process.version, where: process.env.GITHUB_ACTIONS ? "CI" : "local" },
    rows,
  };
  const target = dir || join(ROOT, "results");
  mkdirSync(target, { recursive: true });
  writeFileSync(join(target, `${id}.json`), JSON.stringify(out) + "\n");
}
