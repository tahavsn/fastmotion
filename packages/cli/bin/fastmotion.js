#!/usr/bin/env node
// Runs the TypeScript CLI through tsx until the packages ship compiled builds.
import { register } from "tsx/esm/api";
register();
await import("../src/index.ts");
