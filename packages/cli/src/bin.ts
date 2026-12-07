#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { run } from './run.js';

const { out, err, code } = run(process.argv.slice(2), () => readFileSync(0, 'utf8'));
if (out) process.stdout.write(`${out}\n`);
if (err) process.stderr.write(`${err}\n`);
process.exitCode = code;
