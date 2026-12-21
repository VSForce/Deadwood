import { parentPort, workerData } from "node:worker_threads";
import { type ScanOptions, scan } from "@ghostcode/core";

const { root, options } = workerData as { root: string; options: ScanOptions };
try {
  parentPort?.postMessage({ report: scan(root, options) });
} catch {
  parentPort?.postMessage({
    error: "Cannot scan this folder. Check access and GhostCode entry points.",
  });
}
