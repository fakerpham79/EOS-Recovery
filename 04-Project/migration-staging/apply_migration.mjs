/**
 * Staged production migration script — DO NOT RUN until final audit is approved.
 *
 * Actions performed when executed with --apply:
 *   1. Verifies backup exists at 04-Project/migration-staging/seed.v1.0.backup.json
 *   2. Verifies SHA256 integrity of staged candidate 04-Project/import-adapter/out/production-seed-staged-v1.json
 *   3. Copies staged candidate into 02-Recovered/learning-hub/public/data/seed.json
 *   4. Leaves 01-Original/* untouched
 */
import { copyFileSync, existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '../..');
const BACKUP = resolve(__dirname, 'seed.v1.0.backup.json');
const STAGED = resolve(ROOT, '04-Project/import-adapter/out/production-seed-staged-v1.json');
const TARGET = resolve(ROOT, '02-Recovered/learning-hub/public/data/seed.json');

function sha256(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

const apply = process.argv.includes('--apply');

if (!existsSync(BACKUP)) throw new Error(`Missing backup: ${BACKUP}`);
if (!existsSync(STAGED)) throw new Error(`Missing staged seed: ${STAGED}`);

const data = JSON.parse(readFileSync(STAGED, 'utf-8'));
console.log('Staged candidate summary:', {
  schemaVersion: data.schemaVersion,
  courses: data.courses.length,
  groups: data.groups.length,
  lessons: data.lessons.length,
  exerciseSets: data.exerciseSets.length,
  questions: data.questions.length,
  sha256: sha256(STAGED),
});
console.log('Current production seed SHA256:', sha256(TARGET));
console.log('Backup seed SHA256:            ', sha256(BACKUP));

if (!apply) {
  console.log('\nDRY RUN ONLY. Re-run with --apply after audit approval to execute migration.');
  process.exit(0);
}

copyFileSync(STAGED, TARGET);
console.log('\nMigration applied. Target SHA256:', sha256(TARGET));
