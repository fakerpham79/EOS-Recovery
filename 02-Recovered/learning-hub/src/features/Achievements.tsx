import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Award,
  BookOpen,
  Bookmark,
  CalendarDays,
  Compass,
  Crown,
  Flame,
  Gem,
  Layers3,
  NotebookPen,
  Shield,
  Sparkles,
  Star,
  Swords,
  Target,
  Timer,
  Trophy,
} from 'lucide-react';
import { db } from '../database/db';
import { computeAchievements } from '../services/achievements';
import { getLevelInfo } from '../services/format';
import { Badge, PageHeader, ProgressBar } from '../components/UI';

const ICON_MAP: Record<string, typeof Trophy> = {
  book: BookOpen,
  layers: Layers3,
  compass: Compass,
  trophy: Trophy,
  sparkles: Sparkles,
  swords: Swords,
  shield: Shield,
  crown: Crown,
  target: Target,
  award: Award,
  flame: Flame,
  note: NotebookPen,
  bookmark: Bookmark,
  calendar: CalendarDays,
  timer: Timer,
  star: Star,
  gem: Gem,
};

const RARITY_STYLES = {
  common: 'border-sky-400/25 bg-sky-500/12 text-sky-300',
  rare: 'border-violet-400/35 bg-violet-500/15 text-violet-300',
  epic: 'border-amber-400/40 bg-amber-500/15 text-amber-300',
};

const RARITY_LABELS = {
  common: 'Cơ bản',
  rare: 'Hiếm',
  epic: 'Sử thi',
};

export function Achievements() {
  const courses = useLiveQuery(() => db.courses.toArray(), []) || [];
  const lessons = useLiveQuery(() => db.lessons.toArray(), []) || [];
  const questions = useLiveQuery(() => db.questions.toArray(), []) || [];
  const notes = useLiveQuery(() => db.notes.toArray(), []) || [];
  const bookmarks = useLiveQuery(() => db.bookmarks.toArray(), []) || [];
  const events = useLiveQuery(() => db.studyEvents.toArray(), []) || [];
  const attempts = useLiveQuery(() => db.quizAttempts.toArray(), []) || [];
  const mastery = useLiveQuery(() => db.questionMastery.toArray(), []) || [];
  const state = useLiveQuery(() => db.userState.get('local'), []);

  const [filter, setFilter] = useState<'all' | 'earned' | 'locked'>('all');

  const items = useMemo(() => {
    const completedSet = new Set(state?.completedLessonIds || []);
    const coursesStarted = new Set(
      lessons.filter(l => completedSet.has(l.id)).map(l => l.courseId),
    ).size;
    return computeAchievements({
      completedLessons: completedSet.size,
      totalLessons: lessons.length,
      coursesStarted,
      totalCourses: courses.length,
      quizAttempts: Math.max(state?.quizAttempts || 0, attempts.length),
      masteredQuestions: mastery.filter(m => m.status === 'mastered').length,
      totalQuestions: questions.length,
      xp: state?.xp || 0,
      level: getLevelInfo(state?.xp || 0).level,
      streak: state?.streak || 0,
      longestStreak: state?.longestStreak || 0,
      notesCount: notes.length,
      bookmarksCount: bookmarks.length,
      eventsCount: events.length,
      focusSessions: state?.focusSessions || 0,
      perfectQuizCount: attempts.filter(a => a.scorePercent === 100).length,
    });
  }, [courses, lessons, questions, notes, bookmarks, events, attempts, mastery, state]);

  const earnedCount = items.filter(i => i.earned).length;
  const visible = items.filter(i =>
    filter === 'all' ? true : filter === 'earned' ? i.earned : !i.earned,
  );
  const levelInfo = getLevelInfo(state?.xp || 0);

  return (
    <div className="rpg-arena-bg -m-1 p-1 sm:p-2">
      <PageHeader
        eyebrow="HỌC VIỆN RPG · HUY HIỆU"
        title="Thành tựu"
        desc="Các cột mốc tự động mở khóa từ dữ liệu học tập thực tế lưu trên trình duyệt của bạn."
        tone="rpg"
        action={
          <Badge tone="rpg">
            {earnedCount}/{items.length} đã mở khóa
          </Badge>
        }
      />

      {/* Level overview banner */}
      <div className="rpg-panel mb-6 p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-violet-400/35 bg-gradient-to-br from-violet-500/25 to-indigo-500/20 text-xl font-extrabold text-violet-100">
              L{levelInfo.level}
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-violet-300">
                Hạng hiện tại
              </div>
              <div className="text-xl font-extrabold text-slate-50">{levelInfo.rank}</div>
              <div className="text-xs text-slate-400">
                {levelInfo.totalXp} XP tổng cộng · còn {levelInfo.nextLevelXp - levelInfo.currentXp} XP để lên cấp Lv.
                {levelInfo.level + 1}
              </div>
            </div>
          </div>
          <div className="w-full sm:max-w-xs">
            <div className="mb-1.5 flex justify-between text-xs text-slate-300">
              <span>Tiến trình cấp độ</span>
              <span className="font-bold text-violet-200">{Math.round(levelInfo.progress)}%</span>
            </div>
            <ProgressBar value={levelInfo.progress} tone="rpg" />
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="mb-5 flex flex-wrap gap-1.5">
        {(
          [
            ['all', `Tất cả (${items.length})`],
            ['earned', `Đã mở khóa (${earnedCount})`],
            ['locked', `Chưa mở (${items.length - earnedCount})`],
          ] as const
        ).map(([val, label]) => (
          <button
            key={val}
            onClick={() => setFilter(val)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              filter === val
                ? 'border-violet-400/50 bg-violet-500/18 text-violet-100'
                : 'border-violet-400/15 bg-slate-900/45 text-slate-400 hover:text-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {visible.map(item => {
          const Icon = ICON_MAP[item.icon] || Trophy;
          const pct = item.target > 0 ? Math.round((item.progress / item.target) * 100) : 0;
          return (
            <div
              key={item.id}
              className={`rpg-panel-subtle flex flex-col gap-3 p-5 transition ${
                item.earned
                  ? 'border-violet-400/40 opacity-100'
                  : 'opacity-70'
              }`}
            >
              <div className="flex items-start gap-3.5">
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border ${
                    item.earned
                      ? RARITY_STYLES[item.rarity]
                      : 'border-slate-700 bg-slate-900/70 text-slate-500'
                  }`}
                >
                  <Icon size={21} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="text-sm font-bold text-slate-100">{item.title}</h3>
                    <Badge
                      tone={item.earned ? (item.rarity === 'epic' ? 'amber' : 'rpg') : 'slate'}
                      className="py-0.5 text-[10px]"
                    >
                      {RARITY_LABELS[item.rarity]}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    {item.description}
                  </p>
                </div>
              </div>

              <div className="mt-auto pt-1">
                <div className="mb-1.5 flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">
                    {item.progress}/{item.target}
                  </span>
                  <span className={item.earned ? 'font-bold text-emerald-300' : 'text-slate-400'}>
                    {item.earned ? 'Đã mở khóa' : `${pct}%`}
                  </span>
                </div>
                <ProgressBar value={pct} tone={item.earned ? 'teal' : 'rpg'} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
