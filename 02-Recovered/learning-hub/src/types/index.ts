export type Course = {
  id: string;
  name: string;
  shortName: string;
  description: string;
  accent?: string;
  groupIds: string[];
  overview?: string;
};

export type StudyGroup = {
  id: string;
  courseId: string;
  title: string;
  lessonIds: string[];
  exerciseSetIds: string[];
  overviewMarkdown?: string;
};

export type Lesson = {
  id: string;
  courseId: string;
  title: string;
  weekNumber?: number;
  fileName?: string;
  rawMarkdown: string;
  summary?: string;
  noted?: boolean;
  source?: string;
  contentBlocks?: { id: string; type: string; content: string }[];
};

export type ExerciseSet = {
  id: string;
  courseId: string;
  groupId: string | null;
  title: string;
  questionIds: string[];
};

export type Question = {
  id: string;
  prompt: string;
  solution: string;
  type: string;
  lessonId?: string;
};

export type HubData = {
  schemaVersion: number;
  app?: string;
  exportedAt?: string;
  courses: Course[];
  groups: StudyGroup[];
  lessons: Lesson[];
  exerciseSets: ExerciseSet[];
  questions: Question[];
};

export type BookmarkTargetType = 'lesson' | 'course' | 'question' | 'exerciseSet';

export type Bookmark = {
  id: string;
  targetType: BookmarkTargetType;
  targetId: string;
  createdAt: string;
};

export type Note = {
  id: string;
  targetId: string;
  courseId?: string;
  title?: string;
  body: string;
  tags?: string[];
  updatedAt: string;
  createdAt?: string;
};

export type UserState = {
  id: string;
  xp: number;
  level: number;
  streak: number;
  longestStreak?: number;
  lastStudyDate?: string;
  completedLessonIds: string[];
  lastLessonId?: string;
  lastCourseId?: string;
  lastGroupId?: string;
  quizAttempts: number;
  correctAnswers: number;
  focusSessions?: number;
  dailyGoalLessons?: number;
  dailyGoalMinutes?: number;
  pomodoroMinutes?: number;
  sfxEnabled?: boolean;
  sfxVolume?: number;
  reducedMotion?: boolean;
};

export type QuizSelfGrade = 'correct' | 'review' | 'incorrect';

export type QuizQuestionResult = {
  questionId: string;
  prompt: string;
  userAnswer: string;
  grade: QuizSelfGrade;
  solutionShown: boolean;
};

export type QuizAttempt = {
  id: string;
  exerciseSetId: string;
  exerciseSetTitle: string;
  courseId?: string;
  groupId?: string | null;
  mode: 'set' | 'group' | 'mixed' | 'weak';
  results: QuizQuestionResult[];
  scorePercent: number;
  correctCount: number;
  reviewCount: number;
  incorrectCount: number;
  xpEarned: number;
  durationSeconds: number;
  completedAt: string;
};

export type QuestionMastery = {
  id: string;
  questionId: string;
  status: 'new' | 'review' | 'mastered';
  attempts: number;
  correctCount: number;
  lastDraft?: string;
  updatedAt: string;
};

export type StudyEventType = 'study' | 'quiz' | 'review' | 'deadline';

export type StudyEvent = {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:mm
  durationMinutes?: number;
  courseId?: string;
  groupId?: string;
  lessonId?: string;
  type: StudyEventType;
  notes?: string;
  completed: boolean;
  createdAt: string;
};

export type ActivityType = 'lesson' | 'quiz' | 'note' | 'focus' | 'event';

export type ActivityLog = {
  id: string;
  date: string; // YYYY-MM-DD
  type: ActivityType;
  refId?: string;
  minutes?: number;
  xpEarned: number;
  createdAt: string;
};

export type FullBackup = HubData & {
  backupVersion?: number;
  backupType?: 'source' | 'full';
  bookmarks?: Bookmark[];
  notes?: Note[];
  userState?: UserState[];
  quizAttempts?: QuizAttempt[];
  questionMastery?: QuestionMastery[];
  studyEvents?: StudyEvent[];
  activityLogs?: ActivityLog[];
};

export type ImportPreview = {
  schemaVersion: number;
  backupType: 'source' | 'full';
  exportedAt?: string;
  counts: {
    courses: number;
    groups: number;
    lessons: number;
    exerciseSets: number;
    questions: number;
    bookmarks: number;
    notes: number;
    quizAttempts: number;
    questionMastery: number;
    studyEvents: number;
    activityLogs: number;
  };
};
