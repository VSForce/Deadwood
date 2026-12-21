import { parentPort, workerData } from "node:worker_threads";
import { type ScanOptions, scan } from "@deadwood/core";

const { root, options } = workerData as { root: string; options: ScanOptions };
try {
  parentPort?.postMessage({ report: scan(root, options) });
} catch {
  parentPort?.postMessage({
    error: "Cannot scan this folder. Check access and Deadwood entry points.",
  });
}
