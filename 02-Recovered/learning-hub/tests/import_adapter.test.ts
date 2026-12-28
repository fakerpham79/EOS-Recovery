import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  LearningDB,
  inspectBackupPayload,
  mergeImport,
  seedDatabase,
} from '../src/database/db';
import type { HubData } from '../src/types';

const ROOT = resolve(__dirname, '../../..');
const ORIG_DIR = resolve(ROOT, '01-Original');
const OUT_DIR = resolve(ROOT, '04-Project/import-adapter/out');
const BACKUP_SEED_PATH = resolve(ROOT, '04-Project/migration-staging/seed.v1.0.backup.json');

const loadJson = (p: string) => JSON.parse(readFileSync(p, 'utf-8'));

describe('Final Pre-Integration Audit: Hierarchy, Boundaries, Solutions & Merge', () => {
  it('confirms raw legacy JSON files are rejected by schema v1 validator', () => {
    const rawXstk = loadJson(resolve(ORIG_DIR, 'XSTK.json'));
    const rawCalc2 = loadJson(resolve(ORIG_DIR, 'Calculus2_Signals.json'));
    expect(() => inspectBackupPayload(rawXstk)).toThrow(/schema/i);
    expect(() => inspectBackupPayload(rawCalc2)).toThrow(/schema/i);
  });

  it('verifies XSTK 14-week lessons, separate handbook, and clean boundaries in combined candidate', () => {
    const data = loadJson(resolve(OUT_DIR, 'combined-candidate-v1.json')) as HubData;
    const xstk = data.courses.find(c => c.id === 'probstats')!;
    expect(xstk).toBeTruthy();

    // 11 canonical knowledge groups + 1 separate handbook group
    expect(xstk.groupIds).toHaveLength(12);
    expect(xstk.groupIds).toContain('mat-handbook');

    // 14 weekly lessons + 1 standalone handbook lesson
    const xstkLessons = data.lessons.filter(l => l.courseId === 'probstats');
    expect(xstkLessons).toHaveLength(15);

    const w1 = data.lessons.find(l => l.id === 'mat1052-week-01')!;
    const hb = data.lessons.find(l => l.id === 'mat1052-handbook')!;
    expect(w1.rawMarkdown.length).toBe(56969);
    expect(hb.rawMarkdown.length).toBe(34298);
    expect(w1.rawMarkdown).not.toContain('Sổ tay Tổng hợp Công thức, Ý nghĩa & Trường hợp Áp dụng');

    const g1 = data.groups.find(g => g.id === 'mat-g01')!;
    const g10 = data.groups.find(g => g.id === 'mat-g10')!;
    expect(g1.overviewMarkdown?.length).toBe(2068);
    expect(g10.overviewMarkdown?.length).toBe(2136);
    expect(g1.overviewMarkdown).not.toContain('### Nhóm 10');
    expect(g1.overviewMarkdown).not.toContain('Gradient Descent (MSE)');
  });

  it('verifies extracted XSTK solutions (216/241), GT2 solved (13/13), TH&HT solved (8/8), and zero raw details tags in prompts', () => {
    const data = loadJson(resolve(OUT_DIR, 'combined-candidate-v1.json')) as HubData;

    const xstkQs = data.questions.filter(q => q.id.startsWith('eos-xstk-'));
    const gt2Qs = data.questions.filter(q => q.id.startsWith('calc2-'));
    const sigQs = data.questions.filter(q => q.id.startsWith('signals-'));

    expect(xstkQs).toHaveLength(241);
    expect(xstkQs.filter(q => q.solution.trim().length > 0)).toHaveLength(216);
    expect(xstkQs.filter(q => !q.solution.trim())).toHaveLength(25);

    expect(gt2Qs).toHaveLength(13);
    expect(gt2Qs.every(q => q.solution.trim().length > 0)).toBe(true);

    expect(sigQs).toHaveLength(8);
    expect(sigQs.every(q => q.solution.trim().length > 0)).toBe(true);

    expect(data.questions.every(q => !/<details/i.test(q.prompt))).toBe(true);
    expect(data.questions.every(q => q.prompt.trim().length > 0)).toBe(true);
  });

  it('imports converted Calculus2_Signals.json into isolated DB with full summaries', async () => {
    const data = loadJson(resolve(OUT_DIR, 'calc2-signals-converted-v1.json')) as HubData;
    const testDb = new LearningDB(`audit-calc2-${Date.now()}`);
    await seedDatabase(testDb, data);

    expect(await testDb.courses.count()).toBe(3);
    expect(await testDb.groups.count()).toBe(27);
    expect(await testDb.lessons.count()).toBe(30);
    expect(await testDb.exerciseSets.count()).toBe(27);
    expect(await testDb.questions.count()).toBe(262);

    const gt2L1 = await testDb.lessons.get('calc2-lesson-01');
    const sigL1 = await testDb.lessons.get('signals-lesson-01');
    const xstkL1 = await testDb.lessons.get('mat1052-week-01');
    expect(gt2L1?.summary?.length).toBe(3001);
    expect(sigL1?.summary?.length).toBe(1887);
    expect(xstkL1?.summary?.length).toBe(4464);

    await testDb.delete();
  });

  it('verifies staged production merge preserves all 38 exercise sets, 273 questions, and existing IDs', async () => {
    const seed = loadJson(BACKUP_SEED_PATH) as HubData;
    const staged = loadJson(resolve(OUT_DIR, 'production-seed-staged-v1.json')) as HubData;

    // 1. Validate staged file directly
    const preview = inspectBackupPayload(staged);
    expect(preview.counts.courses).toBe(3);
    expect(preview.counts.groups).toBe(27);
    expect(preview.counts.lessons).toBe(30);
    expect(preview.counts.exerciseSets).toBe(38);
    expect(preview.counts.questions).toBe(273);

    // 2. Verify every single ID from existing seed.json still exists in staged
    const stagedCourseIds = new Set(staged.courses.map(c => c.id));
    const stagedGroupIds = new Set(staged.groups.map(g => g.id));
    const stagedLessonIds = new Set(staged.lessons.map(l => l.id));
    const stagedSetIds = new Set(staged.exerciseSets.map(e => e.id));
    const stagedQIds = new Set(staged.questions.map(q => q.id));

    for (const c of seed.courses) expect(stagedCourseIds.has(c.id)).toBe(true);
    for (const g of seed.groups) expect(stagedGroupIds.has(g.id)).toBe(true);
    for (const l of seed.lessons) expect(stagedLessonIds.has(l.id)).toBe(true);
    for (const e of seed.exerciseSets) expect(stagedSetIds.has(e.id)).toBe(true);
    for (const q of seed.questions) expect(stagedQIds.has(q.id)).toBe(true);

    // 3. Verify all 38 exercise sets are linked from groups (none orphaned)
    const linkedSetIds = new Set(staged.groups.flatMap(g => g.exerciseSetIds));
    for (const e of staged.exerciseSets) {
      expect(linkedSetIds.has(e.id)).toBe(true);
    }

    // 4. Test loading staged directly into isolated DB
    const testDb = new LearningDB(`audit-staged-${Date.now()}`);
    await seedDatabase(testDb, staged);
    expect(await testDb.exerciseSets.count()).toBe(38);
    expect(await testDb.questions.count()).toBe(273);
    expect(await testDb.questions.filter(q => q.solution.trim().length > 0).count()).toBe(248);
    await testDb.delete();
  });

  it('documents the overwrite hazard of merging isolated xstk-converted-v1.json directly onto seed.json', async () => {
    const seed = loadJson(BACKUP_SEED_PATH) as HubData;
    const xstk = loadJson(resolve(OUT_DIR, 'xstk-converted-v1.json')) as HubData;
    const testDb = new LearningDB(`audit-xstk-hazard-${Date.now()}`);
    await seedDatabase(testDb, seed);
    await mergeImport(xstk, testDb);

    // Confirm why production MUST NOT use isolated partial xstk-converted-v1.json
    const g1After = await testDb.groups.get('mat-g01');
    expect(g1After?.lessonIds).toEqual([]);
    expect(await testDb.lessons.where('courseId').equals('probstats').count()).toBe(14);
    await testDb.delete();
  });
});
