import { Worker } from "node:worker_threads";
import type { PublicApiSnapshot } from "./public-api-project.ts";

const workerEntry = new URL("./public-api-worker.ts", import.meta.url);

export function createPublicApiRefresh(publish: (snapshot: PublicApiSnapshot) => Promise<void>) {
  let worker: Worker | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending = false;
  let closed = false;

  function scheduleRefresh() {
    if (closed) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (worker) pending = true;
      else void refresh();
    }, 150);
  }

  async function refresh() {
    try {
      // A fresh worker keeps compiler state and fatal compiler errors out of Nuxt.
      const compilation = new Worker(workerEntry);
      worker = compilation;
      const snapshot = await new Promise<PublicApiSnapshot>((resolve, reject) => {
        compilation.once("message", resolve);
        compilation.once("messageerror", reject);
        compilation.once("error", reject);
        compilation.once("exit", code => reject(new Error(`UI public API worker exited without a snapshot (code ${code}).`)));
      });
      if (!closed) await publish(snapshot);
    } catch (error) {
      if (!closed) console.warn("[docs] Could not refresh the UI public API.", error);
    } finally {
      worker = undefined;
      if (pending) {
        pending = false;
        scheduleRefresh();
      }
    }
  }

  return {
    ready: refresh(),
    schedule: scheduleRefresh,
    async close() {
      closed = true;
      clearTimeout(timer);
      await worker?.terminate();
    },
  };
}
