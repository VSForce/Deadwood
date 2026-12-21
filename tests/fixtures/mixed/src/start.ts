import { active as run, old as stale } from "@lib/api";
import "./install.js";
const spare = 42;
function abandoned() { return 0; }
export const api = { run };
run();
void import("./lazy.js");
