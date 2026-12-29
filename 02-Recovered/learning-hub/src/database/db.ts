import Dexie, { type Table } from 'dexie';
import type {
  ActivityLog,
  ActivityType,
  Bookmark,
  BookmarkTargetType,
  Course,
  ExerciseSet,
  FullBackup,
  HubData,
  ImportPreview,
  Lesson,
  Note,
  Question,
  QuestionMastery,
  QuizAttempt,
  QuizQuestionResult,
  QuizSelfGrade,
  StudyEvent,
  StudyGroup,
  UserState,
} from '../types';
import { computeStreakFromDates, getLevelInfo, toLocalDateKey } from '../services/format';
import { configureSfx } from '../services/sfx';

export type { Bookmark, Note, UserState };

export const DEFAULT_USER_STATE: UserState = {
  id: 'local',
  xp: 0,
  level: 1,
  streak: 0,
  longestStreak: 0,
  completedLessonIds: [],
  quizAttempts: 0,
  correctAnswers: 0,
  focusSessions: 0,
  dailyGoalLessons: 2,
  dailyGoalMinutes: 45,
  pomodoroMinutes: 25,
  sfxEnabled: true,
  sfxVolume: 0.35,
  reducedMotion: false,
};

export class LearningDB extends Dexie {
  courses!: Table<Course, string>;
  groups!: Table<StudyGroup, string>;
  lessons!: Table<Lesson, string>;
  exerciseSets!: Table<ExerciseSet, string>;
  questions!: Table<Question, string>;
  bookmarks!: Table<Bookmark, string>;
  notes!: Table<Note, string>;
  userState!: Table<UserState, string>;
  quizAttempts!: Table<QuizAttempt, string>;
  questionMastery!: Table<QuestionMastery, string>;
  studyEvents!: Table<StudyEvent, string>;
  activityLogs!: Table<ActivityLog, string>;

  constructor(name = 'learning-hub-v1') {
    super(name);
    this.version(1).stores({
      courses: 'id,name',
      groups: 'id,courseId',
      lessons: 'id,courseId,weekNumber',
      exerciseSets: 'id,courseId,groupId',
      questions: 'id,lessonId',
      bookmarks: 'id,targetId,targetType',
      notes: 'id,targetId,updatedAt',
      userState: 'id',
    });
    this.version(2).stores({
      courses: 'id,name',
      groups: 'id,courseId',
      lessons: 'id,courseId,weekNumber',
      exerciseSets: 'id,courseId,groupId',
      questions: 'id,lessonId',
      bookmarks: 'id,targetId,targetType',
      notes: 'id,targetId,courseId,updatedAt',
      userState: 'id',
      quizAttempts: 'id,exerciseSetId,courseId,completedAt',
      questionMastery: 'id,questionId,status,updatedAt',
      studyEvents: 'id,date,courseId,type,completed',
      activityLogs: 'id,date,type,createdAt',
    });
  }
}

export const db = new LearningDB();

export async function ensureUserState(targetDb: LearningDB = db): Promise<UserState> {
  const existing = await targetDb.userState.get('local');
  const merged: UserState = { ...DEFAULT_USER_STATE, ...(existing || {}), id: 'local' };
  if (!existing) {
    await targetDb.userState.put(merged);
  }
  configureSfx({ enabled: merged.sfxEnabled, volume: merged.sfxVolume });
  return merged;
}

export async function seedDatabase(targetDb: LearningDB = db, injectedData?: HubData) {
  const count = await targetDb.courses.count();
  if (count > 0) {
    await ensureUserState(targetDb);
    return false;
  }

  const data: HubData =
    injectedData ??
    (await fetch(`${import.meta.env.BASE_URL}data/seed.json`).then(r => {
      if (!r.ok) throw new Error('Không tải được dữ liệu khởi tạo (/data/seed.json).');
      return r.json();
    }));

  await targetDb.transaction(
    'rw',
    [
      targetDb.courses,
      targetDb.groups,
      targetDb.lessons,
      targetDb.exerciseSets,
      targetDb.questions,
      targetDb.userState,
    ],
    async () => {
      await targetDb.courses.bulkPut(data.courses);
      await targetDb.groups.bulkPut(data.groups);
      await targetDb.lessons.bulkPut(data.lessons);
      await targetDb.exerciseSets.bulkPut(data.exerciseSets);
      await targetDb.questions.bulkPut(data.questions);
      const existing = await targetDb.userState.get('local');
      await targetDb.userState.put({ ...DEFAULT_USER_STATE, ...(existing || {}), id: 'local' });
    },
  );
  await ensureUserState(targetDb);
  return true;
}

const SOURCE_COLLECTIONS = ['courses', 'groups', 'lessons', 'exerciseSets', 'questions'] as const;

export function inspectBackupPayload(input: unknown): ImportPreview {
  if (!input || typeof input !== 'object') {
    throw new Error('File không phải định dạng JSON hợp lệ.');
  }
  const obj = input as Record<string, unknown>;
  if (obj.schemaVersion !== 1) {
    throw new Error('File không đúng schema Learning Hub v1 (schemaVersion phải bằng 1).');
  }
  for (const k of SOURCE_COLLECTIONS) {
    if (!Array.isArray(obj[k])) {
      throw new Error(`Thiếu danh sách bắt buộc: ${k}.`);
    }
    for (const item of obj[k] as unknown[]) {
      if (!item || typeof item !== 'object' || typeof (item as { id?: unknown }).id !== 'string' || !(item as { id: string }).id.trim()) {
        throw new Error(`Có bản ghi thiếu trường id hợp lệ trong ${k}.`);
      }
    }
  }

  const hasPersonal =
    obj.backupType === 'full' ||
    Array.isArray(obj.bookmarks) ||
    Array.isArray(obj.notes) ||
    Array.isArray(obj.userState) ||
    Array.isArray(obj.quizAttempts) ||
    Array.isArray(obj.questionMastery) ||
    Array.isArray(obj.studyEvents) ||
    Array.isArray(obj.activityLogs);

  return {
    schemaVersion: 1,
    backupType: hasPersonal ? 'full' : 'source',
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : undefined,
    counts: {
      courses: (obj.courses as unknown[]).length,
      groups: (obj.groups as unknown[]).length,
      lessons: (obj.lessons as unknown[]).length,
      exerciseSets: (obj.exerciseSets as unknown[]).length,
      questions: (obj.questions as unknown[]).length,
      bookmarks: Array.isArray(obj.bookmarks) ? obj.bookmarks.length : 0,
      notes: Array.isArray(obj.notes) ? obj.notes.length : 0,
      quizAttempts: Array.isArray(obj.quizAttempts) ? obj.quizAttempts.length : 0,
      questionMastery: Array.isArray(obj.questionMastery) ? obj.questionMastery.length : 0,
      studyEvents: Array.isArray(obj.studyEvents) ? obj.studyEvents.length : 0,
      activityLogs: Array.isArray(obj.activityLogs) ? obj.activityLogs.length : 0,
    },
  };
}

function assertSourceIntegrity(merged: {
  courses: Map<string, Course>;
  groups: Map<string, StudyGroup>;
  lessons: Map<string, Lesson>;
  exerciseSets: Map<string, ExerciseSet>;
  questions: Map<string, Question>;
}) {
  const assertRef = (ok: boolean, message: string) => {
    if (!ok) throw new Error(`Dữ liệu bị từ chối: ${message}`);
  };
  for (const g of merged.groups.values()) {
    assertRef(merged.courses.has(g.courseId), `Nhóm "${g.id}" tham chiếu môn học "${g.courseId}" không tồn tại.`);
    for (const id of g.lessonIds || []) {
      assertRef(merged.lessons.has(id), `Nhóm "${g.id}" tham chiếu bài học "${id}" không tồn tại.`);
    }
  }
  for (const l of merged.lessons.values()) {
    assertRef(merged.courses.has(l.courseId), `Bài học "${l.id}" tham chiếu môn học "${l.courseId}" không tồn tại.`);
  }
  for (const e of merged.exerciseSets.values()) {
    assertRef(merged.courses.has(e.courseId), `Bộ bài tập "${e.id}" tham chiếu môn học "${e.courseId}" không tồn tại.`);
    if (e.groupId) {
      assertRef(merged.groups.has(e.groupId), `Bộ bài tập "${e.id}" tham chiếu nhóm "${e.groupId}" không tồn tại.`);
    }
    for (const id of e.questionIds || []) {
      assertRef(merged.questions.has(id), `Bộ bài tập "${e.id}" tham chiếu câu hỏi "${id}" không tồn tại.`);
    }
  }
}

export async function mergeImport(input: unknown, targetDb: LearningDB = db) {
  inspectBackupPayload(input);
  const data = input as FullBackup;

  const existing = {
    courses: await targetDb.courses.toArray(),
    groups: await targetDb.groups.toArray(),
    lessons: await targetDb.lessons.toArray(),
    exerciseSets: await targetDb.exerciseSets.toArray(),
    questions: await targetDb.questions.toArray(),
  };

  const merged = {
    courses: new Map([...existing.courses, ...data.courses].map(x => [x.id, x])),
    groups: new Map([...existing.groups, ...data.groups].map(x => [x.id, x])),
    lessons: new Map([...existing.lessons, ...data.lessons].map(x => [x.id, x])),
    exerciseSets: new Map([...existing.exerciseSets, ...data.exerciseSets].map(x => [x.id, x])),
    questions: new Map([...existing.questions, ...data.questions].map(x => [x.id, x])),
  };

  assertSourceIntegrity(merged);

  await targetDb.transaction(
    'rw',
    [targetDb.courses, targetDb.groups, targetDb.lessons, targetDb.exerciseSets, targetDb.questions],
    async () => {
      if (data.courses.length) await targetDb.courses.bulkPut(data.courses);
      if (data.groups.length) await targetDb.groups.bulkPut(data.groups);
      if (data.lessons.length) await targetDb.lessons.bulkPut(data.lessons);
      if (data.exerciseSets.length) await targetDb.exerciseSets.bulkPut(data.exerciseSets);
      if (data.questions.length) await targetDb.questions.bulkPut(data.questions);
    },
  );

  return {
    courses: data.courses.length,
    groups: data.groups.length,
    lessons: data.lessons.length,
    exerciseSets: data.exerciseSets.length,
    questions: data.questions.length,
  };
}

export async function restoreFullBackup(
  input: unknown,
  mode: 'merge' | 'replace-personal' = 'merge',
  targetDb: LearningDB = db,
) {
  const preview = inspectBackupPayload(input);
  const data = input as FullBackup;

  const existing = {
    courses: await targetDb.courses.toArray(),
    groups: await targetDb.groups.toArray(),
    lessons: await targetDb.lessons.toArray(),
    exerciseSets: await targetDb.exerciseSets.toArray(),
    questions: await targetDb.questions.toArray(),
  };

  const merged = {
    courses: new Map([...existing.courses, ...data.courses].map(x => [x.id, x])),
    groups: new Map([...existing.groups, ...data.groups].map(x => [x.id, x])),
    lessons: new Map([...existing.lessons, ...data.lessons].map(x => [x.id, x])),
    exerciseSets: new Map([...existing.exerciseSets, ...data.exerciseSets].map(x => [x.id, x])),
    questions: new Map([...existing.questions, ...data.questions].map(x => [x.id, x])),
  };

  assertSourceIntegrity(merged);

  await targetDb.transaction(
    'rw',
    [
      targetDb.courses,
      targetDb.groups,
      targetDb.lessons,
      targetDb.exerciseSets,
      targetDb.questions,
      targetDb.bookmarks,
      targetDb.notes,
      targetDb.userState,
      targetDb.quizAttempts,
      targetDb.questionMastery,
      targetDb.studyEvents,
      targetDb.activityLogs,
    ],
    async () => {
      // Source content is always merged by stable ID so existing courses are never silently discarded.
      if (data.courses.length) await targetDb.courses.bulkPut(data.courses);
      if (data.groups.length) await targetDb.groups.bulkPut(data.groups);
      if (data.lessons.length) await targetDb.lessons.bulkPut(data.lessons);
      if (data.exerciseSets.length) await targetDb.exerciseSets.bulkPut(data.exerciseSets);
      if (data.questions.length) await targetDb.questions.bulkPut(data.questions);

      if (preview.backupType === 'full') {
        if (mode === 'replace-personal') {
          await Promise.all([
            targetDb.bookmarks.clear(),
            targetDb.notes.clear(),
            targetDb.quizAttempts.clear(),
            targetDb.questionMastery.clear(),
            targetDb.studyEvents.clear(),
            targetDb.activityLogs.clear(),
          ]);
        }

        if (Array.isArray(data.bookmarks) && data.bookmarks.length) {
          await targetDb.bookmarks.bulkPut(data.bookmarks);
        }
        if (Array.isArray(data.notes) && data.notes.length) {
          await targetDb.notes.bulkPut(data.notes);
        }
        if (Array.isArray(data.quizAttempts) && data.quizAttempts.length) {
          await targetDb.quizAttempts.bulkPut(data.quizAttempts);
        }
        if (Array.isArray(data.questionMastery) && data.questionMastery.length) {
          await targetDb.questionMastery.bulkPut(data.questionMastery);
        }
        if (Array.isArray(data.studyEvents) && data.studyEvents.length) {
          await targetDb.studyEvents.bulkPut(data.studyEvents);
        }
        if (Array.isArray(data.activityLogs) && data.activityLogs.length) {
          await targetDb.activityLogs.bulkPut(data.activityLogs);
        }
        if (Array.isArray(data.userState) && data.userState.length) {
          const incomingState = data.userState.find(s => s.id === 'local') ?? data.userState[0];
          if (mode === 'replace-personal') {
            await targetDb.userState.put({ ...DEFAULT_USER_STATE, ...incomingState, id: 'local' });
          } else {
            const current = await ensureUserState(targetDb);
            const completed = [...new Set([...current.completedLessonIds, ...(incomingState.completedLessonIds || [])])];
            await targetDb.userState.put({
              ...DEFAULT_USER_STATE,
              ...current,
              ...incomingState,
              id: 'local',
              completedLessonIds: completed,
              xp: Math.max(current.xp, incomingState.xp || 0),
              level: getLevelInfo(Math.max(current.xp, incomingState.xp || 0)).level,
              quizAttempts: Math.max(current.quizAttempts, incomingState.quizAttempts || 0),
              correctAnswers: Math.max(current.correctAnswers, incomingState.correctAnswers || 0),
              focusSessions: Math.max(current.focusSessions || 0, incomingState.focusSessions || 0),
              longestStreak: Math.max(current.longestStreak || 0, incomingState.longestStreak || 0),
            });
          }
        }
      }
    },
  );

  await recomputeStreak(targetDb);
  return preview;
}

export async function exportAll(targetDb: LearningDB = db): Promise<HubData> {
  return {
    schemaVersion: 1,
    app: 'learning-hub',
    exportedAt: new Date().toISOString(),
    courses: await targetDb.courses.toArray(),
    groups: await targetDb.groups.toArray(),
    lessons: await targetDb.lessons.toArray(),
    exerciseSets: await targetDb.exerciseSets.toArray(),
    questions: await targetDb.questions.toArray(),
  };
}

export async function exportFullBackup(targetDb: LearningDB = db): Promise<FullBackup> {
  const source = await exportAll(targetDb);
  return {
    ...source,
    backupVersion: 2,
    backupType: 'full',
    bookmarks: await targetDb.bookmarks.toArray(),
    notes: await targetDb.notes.toArray(),
    userState: await targetDb.userState.toArray(),
    quizAttempts: await targetDb.quizAttempts.toArray(),
    questionMastery: await targetDb.questionMastery.toArray(),
    studyEvents: await targetDb.studyEvents.toArray(),
    activityLogs: await targetDb.activityLogs.toArray(),
  };
}

export async function recomputeStreak(targetDb: LearningDB = db) {
  const logs = await targetDb.activityLogs.toArray();
  const state = await ensureUserState(targetDb);
  const { streak, longestStreak } = computeStreakFromDates(logs.map(l => l.date));
  const best = Math.max(state.longestStreak || 0, longestStreak);
  await targetDb.userState.put({
    ...state,
    streak,
    longestStreak: best,
    lastStudyDate: logs.length ? logs.map(l => l.date).sort().slice(-1)[0] : state.lastStudyDate,
  });
  return { streak, longestStreak: best };
}

export async function recordActivity(
  entry: { type: ActivityType; refId?: string; minutes?: number; xpDelta?: number },
  targetDb: LearningDB = db,
): Promise<{ leveledUp: boolean; level: number; xp: number; streak: number }> {
  const state = await ensureUserState(targetDb);
  const oldLevel = getLevelInfo(state.xp).level;
  const newXp = Math.max(0, (state.xp || 0) + (entry.xpDelta ?? 0));
  const newLevel = getLevelInfo(newXp).level;
  const date = toLocalDateKey();

  await targetDb.activityLogs.add({
    id: `act:${entry.type}:${Date.now()}:${Math.random().toString(36).slice(2, 7)}`,
    date,
    type: entry.type,
    refId: entry.refId,
    minutes: entry.minutes ?? 0,
    xpEarned: Math.max(0, entry.xpDelta ?? 0),
    createdAt: new Date().toISOString(),
  });

  const logs = await targetDb.activityLogs.toArray();
  const { streak, longestStreak } = computeStreakFromDates(logs.map(l => l.date));

  await targetDb.userState.put({
    ...state,
    xp: newXp,
    level: newLevel,
    streak,
    longestStreak: Math.max(state.longestStreak || 0, longestStreak),
    lastStudyDate: date,
  });

  return { leveledUp: newLevel > oldLevel, level: newLevel, xp: newXp, streak };
}

export async function toggleBookmarkItem(
  targetType: BookmarkTargetType,
  targetId: string,
  targetDb: LearningDB = db,
): Promise<boolean> {
  const id = `${targetType}:${targetId}`;
  const existing = await targetDb.bookmarks.get(id);
  if (existing) {
    await targetDb.bookmarks.delete(id);
    return false;
  }
  await targetDb.bookmarks.put({
    id,
    targetType,
    targetId,
    createdAt: new Date().toISOString(),
  });
  return true;
}

export async function toggleLessonComplete(lessonId: string, targetDb: LearningDB = db) {
  const state = await ensureUserState(targetDb);
  const set = new Set(state.completedLessonIds || []);
  const wasDone = set.has(lessonId);
  if (wasDone) {
    set.delete(lessonId);
    const newXp = Math.max(0, state.xp - 10);
    await targetDb.userState.put({
      ...state,
      completedLessonIds: [...set],
      xp: newXp,
      level: getLevelInfo(newXp).level,
    });
    return { done: false, leveledUp: false, level: getLevelInfo(newXp).level, xp: newXp };
  }
  set.add(lessonId);
  await targetDb.userState.put({
    ...state,
    completedLessonIds: [...set],
  });
  const res = await recordActivity({ type: 'lesson', refId: lessonId, minutes: 10, xpDelta: 10 }, targetDb);
  return { done: true, leveledUp: res.leveledUp, level: res.level, xp: res.xp };
}

export async function saveLastStudied(
  courseId: string,
  lessonId: string,
  groupId?: string | null,
  targetDb: LearningDB = db,
) {
  const state = await ensureUserState(targetDb);
  if (state.lastCourseId === courseId && state.lastLessonId === lessonId && state.lastGroupId === (groupId ?? state.lastGroupId)) {
    return;
  }
  await targetDb.userState.put({
    ...state,
    lastCourseId: courseId,
    lastLessonId: lessonId,
    lastGroupId: groupId ?? undefined,
  });
}

export async function recordQuizAttempt(
  payload: {
    exerciseSetId: string;
    exerciseSetTitle: string;
    courseId?: string;
    groupId?: string | null;
    mode: 'set' | 'group' | 'mixed' | 'weak';
    results: QuizQuestionResult[];
    durationSeconds: number;
  },
  targetDb: LearningDB = db,
): Promise<{ attempt: QuizAttempt; leveledUp: boolean; level: number }> {
  const correctCount = payload.results.filter(r => r.grade === 'correct').length;
  const reviewCount = payload.results.filter(r => r.grade === 'review').length;
  const incorrectCount = payload.results.filter(r => r.grade === 'incorrect').length;
  const total = Math.max(1, payload.results.length);
  const scorePercent = Math.round(((correctCount + reviewCount * 0.5) / total) * 100);
  const xpEarned = Math.max(5, correctCount * 15 + reviewCount * 6 + incorrectCount * 2);

  const attempt: QuizAttempt = {
    id: `quiz:${Date.now()}:${Math.random().toString(36).slice(2, 7)}`,
    exerciseSetId: payload.exerciseSetId,
    exerciseSetTitle: payload.exerciseSetTitle,
    courseId: payload.courseId,
    groupId: payload.groupId,
    mode: payload.mode,
    results: payload.results,
    scorePercent,
    correctCount,
    reviewCount,
    incorrectCount,
    xpEarned,
    durationSeconds: Math.max(1, Math.round(payload.durationSeconds)),
    completedAt: new Date().toISOString(),
  };

  await targetDb.quizAttempts.put(attempt);

  // Update per-question mastery records
  for (const r of payload.results) {
    const existing = await targetDb.questionMastery.get(r.questionId);
    const gradeToStatus: Record<QuizSelfGrade, QuestionMastery['status']> = {
      correct: 'mastered',
      review: 'review',
      incorrect: 'review',
    };
    await targetDb.questionMastery.put({
      id: r.questionId,
      questionId: r.questionId,
      status: gradeToStatus[r.grade],
      attempts: (existing?.attempts || 0) + 1,
      correctCount: (existing?.correctCount || 0) + (r.grade === 'correct' ? 1 : 0),
      lastDraft: r.userAnswer,
      updatedAt: new Date().toISOString(),
    });
  }

  const state = await ensureUserState(targetDb);
  await targetDb.userState.put({
    ...state,
    quizAttempts: (state.quizAttempts || 0) + 1,
    correctAnswers: (state.correctAnswers || 0) + correctCount,
  });

  const res = await recordActivity(
    {
      type: 'quiz',
      refId: attempt.id,
      minutes: Math.max(1, Math.round(attempt.durationSeconds / 60)),
      xpDelta: xpEarned,
    },
    targetDb,
  );

  return { attempt, leveledUp: res.leveledUp, level: res.level };
}

export async function updateQuestionMasteryStatus(
  questionId: string,
  status: QuestionMastery['status'],
  targetDb: LearningDB = db,
) {
  const existing = await targetDb.questionMastery.get(questionId);
  await targetDb.questionMastery.put({
    id: questionId,
    questionId,
    status,
    attempts: existing?.attempts || 0,
    correctCount: existing?.correctCount || 0,
    lastDraft: existing?.lastDraft,
    updatedAt: new Date().toISOString(),
  });
}

export async function updateUserPreferences(
  patch: Partial<Pick<UserState, 'dailyGoalLessons' | 'dailyGoalMinutes' | 'pomodoroMinutes' | 'sfxEnabled' | 'sfxVolume' | 'reducedMotion'>>,
  targetDb: LearningDB = db,
) {
  const state = await ensureUserState(targetDb);
  const next = { ...state, ...patch };
  await targetDb.userState.put(next);
  configureSfx({ enabled: next.sfxEnabled, volume: next.sfxVolume });
  return next;
}

export async function resetUserProgress(targetDb: LearningDB = db) {
  await targetDb.transaction(
    'rw',
    [
      targetDb.bookmarks,
      targetDb.notes,
      targetDb.userState,
      targetDb.quizAttempts,
      targetDb.questionMastery,
      targetDb.studyEvents,
      targetDb.activityLogs,
    ],
    async () => {
      await Promise.all([
        targetDb.bookmarks.clear(),
        targetDb.notes.clear(),
        targetDb.quizAttempts.clear(),
        targetDb.questionMastery.clear(),
        targetDb.studyEvents.clear(),
        targetDb.activityLogs.clear(),
      ]);
      await targetDb.userState.put({ ...DEFAULT_USER_STATE, id: 'local' });
    },
  );
  configureSfx({ enabled: DEFAULT_USER_STATE.sfxEnabled, volume: DEFAULT_USER_STATE.sfxVolume });
}
