import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DATASET_SEED, PROJECT_COUNT, generateDataset } from '../src/lib/data/dataset.ts';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const outputPath = resolve(scriptDir, '../public/data/projects.json');

const dataset = generateDataset(DATASET_SEED, PROJECT_COUNT);
mkdirSync(dirname(outputPath), { recursive: true });
writeFileSync(outputPath, `${JSON.stringify(dataset)}\n`, 'utf8');

const sizeKb = Math.round(statSync(outputPath).size / 1024);
console.log(
  `[gen-data] ${dataset.projects.length.toLocaleString()} projects across ${dataset.groups.length} groups -> ${outputPath} (${sizeKb} KB)`,
);
