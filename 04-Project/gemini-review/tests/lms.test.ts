import 'fake-indexeddb/auto';
import { describe, expect, it, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  LearningDB,
  exportAll,
  exportFullBackup,
  inspectBackupPayload,
  mergeImport,
  recordActivity,
  recordQuizAttempt,
  resetUserProgress,
  restoreFullBackup,
  seedDatabase,
  toggleBookmarkItem,
  toggleLessonComplete,
} from '../src/database/db';
import { computeStreakFromDates, getLevelInfo, matchesQuery, formatTimer } from '../src/services/format';
import { computeAchievements } from '../src/services/achievements';
import { clearLegacySfx, getSfxConfig, registerLegacySfx } from '../src/services/sfx';
import type { HubData } from '../src/types';

const seedPath = resolve(__dirname, '../public/data/seed.json');
const seedData: HubData = JSON.parse(readFileSync(seedPath, 'utf-8'));

describe('Source Seed Data Preservation', () => {
  it('preserves exact counts: 3 courses, 27 groups, 30 lessons, 38 exercise sets, 273 questions (248 solved, 25 unanswered)', () => {
    expect(seedData.schemaVersion).toBe(1);
    expect(seedData.courses).toHaveLength(3);
    expect(seedData.groups).toHaveLength(27);
    expect(seedData.lessons).toHaveLength(30);
    expect(seedData.exerciseSets).toHaveLength(38);
    expect(seedData.questions).toHaveLength(273);
    expect(seedData.questions.filter(q => q.solution.trim().length > 0)).toHaveLength(248);
    expect(seedData.questions.filter(q => !q.solution.trim())).toHaveLength(25);
  });

  it('keeps XSTK organized into 11 knowledge groups + 1 separate handbook referencing 14 unique week lessons + 1 handbook lesson', () => {
    const xstkGroups = seedData.groups.filter(g => g.courseId === 'probstats');
    const xstkLessons = seedData.lessons.filter(l => l.courseId === 'probstats');
    expect(xstkGroups).toHaveLength(12);
    expect(xstkGroups.some(g => g.id === 'mat-handbook')).toBe(true);
    expect(xstkLessons).toHaveLength(15);
    expect(xstkGroups.some(g => g.lessonIds.length > 1)).toBe(true);
    // Shared lesson mat1052-week-07 is referenced across multiple groups without duplicating the lesson record
    const refsToW7 = xstkGroups.filter(g => g.lessonIds.includes('mat1052-week-07')).length;
    expect(refsToW7).toBeGreaterThanOrEqual(2);
  });

  it('has valid foreign keys across all groups, lessons, exerciseSets, and questions', () => {
    const courseIds = new Set(seedData.courses.map(c => c.id));
    const lessonIds = new Set(seedData.lessons.map(l => l.id));
    const groupIds = new Set(seedData.groups.map(g => g.id));
    const questionIds = new Set(seedData.questions.map(q => q.id));

    for (const g of seedData.groups) {
      expect(courseIds.has(g.courseId)).toBe(true);
      for (const lid of g.lessonIds) expect(lessonIds.has(lid)).toBe(true);
    }
    for (const l of seedData.lessons) {
      expect(courseIds.has(l.courseId)).toBe(true);
    }
    for (const e of seedData.exerciseSets) {
      expect(courseIds.has(e.courseId)).toBe(true);
      if (e.groupId) expect(groupIds.has(e.groupId)).toBe(true);
      for (const qid of e.questionIds) expect(questionIds.has(qid)).toBe(true);
    }
  });
});

describe('Dexie Database, Progress, Backup & Restore', () => {
  let testDb: LearningDB;

  beforeEach(async () => {
    testDb = new LearningDB(`learning-hub-test-${Math.random().toString(36).slice(2)}`);
    await seedDatabase(testDb, seedData);
  });

  it('seeds idempotently without duplicating records', async () => {
    expect(await testDb.courses.count()).toBe(3);
    expect(await testDb.groups.count()).toBe(27);
    expect(await testDb.lessons.count()).toBe(30);
    const secondRun = await seedDatabase(testDb, seedData);
    expect(secondRun).toBe(false);
    expect(await testDb.lessons.count()).toBe(30);
  });

  it('toggles bookmarks, lesson completion, XP, and records activity logs', async () => {
    const saved = await toggleBookmarkItem('lesson', 'mat1052-week-01', testDb);
    expect(saved).toBe(true);
    expect(await testDb.bookmarks.count()).toBe(1);

    const removed = await toggleBookmarkItem('lesson', 'mat1052-week-01', testDb);
    expect(removed).toBe(false);
    expect(await testDb.bookmarks.count()).toBe(0);

    const doneRes = await toggleLessonComplete('mat1052-week-01', testDb);
    expect(doneRes.done).toBe(true);
    expect(doneRes.xp).toBe(10);
    expect(await testDb.activityLogs.count()).toBe(1);

    const undoneRes = await toggleLessonComplete('mat1052-week-01', testDb);
    expect(undoneRes.done).toBe(false);
    expect(undoneRes.xp).toBe(0);
  });

  it('records quiz attempts and updates question mastery honestly', async () => {
    const q = seedData.questions[0];
    const { attempt } = await recordQuizAttempt(
      {
        exerciseSetId: 'mat1052-1-practice',
        exerciseSetTitle: 'Bài tập tham chiếu Nhóm 1',
        courseId: 'probstats',
        groupId: 'mat-g01',
        mode: 'set',
        results: [
          {
            questionId: q.id,
            prompt: q.prompt,
            userAnswer: 'Trung vị và IQR',
            grade: 'correct',
            solutionShown: true,
          },
        ],
        durationSeconds: 45,
      },
      testDb,
    );

    expect(attempt.scorePercent).toBe(100);
    expect(attempt.xpEarned).toBe(15);
    const mastery = await testDb.questionMastery.get(q.id);
    expect(mastery?.status).toBe('mastered');
    expect(mastery?.attempts).toBe(1);
    expect(await testDb.quizAttempts.count()).toBe(1);
  });

  it('mergeImport preserves existing courses absent from the import and rejects broken refs', async () => {
    const partial = {
      schemaVersion: 1,
      courses: [{ id: 'extra', name: 'Môn bổ sung', shortName: 'BS', description: '', groupIds: [] }],
      groups: [],
      lessons: [],
      exerciseSets: [],
      questions: [],
    };
    await mergeImport(partial, testDb);
    expect(await testDb.courses.count()).toBe(4);
    expect(await testDb.courses.get('probstats')).toBeTruthy();
    expect(await testDb.courses.get('calc2')).toBeTruthy();
    expect(await testDb.courses.get('signals')).toBeTruthy();

    const broken = {
      schemaVersion: 1,
      courses: [],
      groups: [{ id: 'bad-g', courseId: 'nonexistent', title: 'Lỗi', lessonIds: [], exerciseSetIds: [] }],
      lessons: [],
      exerciseSets: [],
      questions: [],
    };
    await expect(mergeImport(broken, testDb)).rejects.toThrow();
  });

  it('exports full backup and restores safely without losing source data', async () => {
    await toggleBookmarkItem('lesson', 'mat1052-week-02', testDb);
    await testDb.notes.put({
      id: 'note:test',
      targetId: 'quick',
      title: 'Ghi chú test',
      body: 'Nội dung kiểm thử',
      updatedAt: new Date().toISOString(),
    });
    await testDb.studyEvents.put({
      id: 'ev:test',
      title: 'Ôn XSTK',
      date: '2026-12-30',
      type: 'study',
      completed: false,
      createdAt: new Date().toISOString(),
    });
    await recordActivity({ type: 'focus', minutes: 25, xpDelta: 15 }, testDb);

    const backup = await exportFullBackup(testDb);
    const preview = inspectBackupPayload(backup);
    expect(preview.backupType).toBe('full');
    expect(preview.counts.courses).toBe(3);
    expect(preview.counts.notes).toBe(1);
    expect(preview.counts.bookmarks).toBe(1);
    expect(preview.counts.studyEvents).toBe(1);

    // Reset personal progress: source courses must remain intact!
    await resetUserProgress(testDb);
    expect(await testDb.courses.count()).toBe(3);
    expect(await testDb.lessons.count()).toBe(30);
    expect(await testDb.notes.count()).toBe(0);
    expect(await testDb.bookmarks.count()).toBe(0);

    // Restore full backup
    await restoreFullBackup(backup, 'replace-personal', testDb);
    expect(await testDb.courses.count()).toBe(3);
    expect(await testDb.notes.count()).toBe(1);
    expect(await testDb.bookmarks.count()).toBe(1);
    expect(await testDb.studyEvents.count()).toBe(1);
    const state = await testDb.userState.get('local');
    expect(state?.xp).toBe(15);

    const srcExport = await exportAll(testDb);
    expect(srcExport.schemaVersion).toBe(1);
    expect(srcExport.courses).toHaveLength(3);
  });
});

describe('Utilities: Vietnamese Search, Streak, XP, Achievements, SFX', () => {
  it('matches Vietnamese queries without diacritics', () => {
    expect(matchesQuery('Xác suất & Thống kê', 'xac suat')).toBe(true);
    expect(matchesQuery('Đạo hàm riêng & Cực trị', 'dao ham')).toBe(true);
    expect(matchesQuery('Giải tích 2', 'tin hieu')).toBe(false);
  });

  it('computes streaks and level curves accurately', () => {
    const res = computeStreakFromDates(['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-28', '2026-12-29'], '2026-12-29');
    expect(res.streak).toBe(2);
    expect(res.longestStreak).toBe(3);

    const lvl = getLevelInfo(245);
    expect(lvl.level).toBe(3);
    expect(lvl.currentXp).toBe(45);
    expect(formatTimer(125)).toBe('02:05');
  });

  it('computes achievement unlocked states from real stats', () => {
    const list = computeAchievements({
      completedLessons: 1,
      totalLessons: 29,
      coursesStarted: 1,
      totalCourses: 3,
      quizAttempts: 1,
      masteredQuestions: 1,
      totalQuestions: 11,
      xp: 120,
      level: 2,
      streak: 3,
      longestStreak: 3,
      notesCount: 3,
      bookmarksCount: 0,
      eventsCount: 0,
      focusSessions: 1,
      perfectQuizCount: 1,
    });
    expect(list.find(a => a.id === 'first-lesson')?.earned).toBe(true);
    expect(list.find(a => a.id === 'perfect-quiz')?.earned).toBe(true);
    expect(list.find(a => a.id === 'xp-100')?.earned).toBe(true);
    expect(list.find(a => a.id === 'all-lessons')?.earned).toBe(false);
  });

  it('supports registering legacy SFX URLs without removing compatibility', () => {
    clearLegacySfx();
    registerLegacySfx('complete', '/sfx/legacy-complete.mp3');
    expect(getSfxConfig().registeredLegacyEvents).toContain('complete');
    clearLegacySfx();
    expect(getSfxConfig().registeredLegacyEvents).toHaveLength(0);
  });
});
