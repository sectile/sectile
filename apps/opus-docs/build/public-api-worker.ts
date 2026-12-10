import { parentPort } from "node:worker_threads";
import { readPublicApiProject } from "./public-api-project.ts";

parentPort?.postMessage(readPublicApiProject());
