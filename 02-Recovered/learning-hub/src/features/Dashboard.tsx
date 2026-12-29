import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  FileText,
  Flame,
  Layers3,
  NotebookPen,
  Play,
  Star,
  Swords,
} from 'lucide-react';
import { db } from '../database/db';
import { Badge, PageHeader, ProgressBar, StatCard } from '../components/UI';
import { addDays, formatDateVi, getLevelInfo, toLocalDateKey } from '../services/format';

export function Dashboard() {
  const courses = useLiveQuery(() => db.courses.toArray(), []) || [];
  const groups = useLiveQuery(() => db.groups.toArray(), []) || [];
  const lessons = useLiveQuery(() => db.lessons.toArray(), []) || [];
  const exerciseSets = useLiveQuery(() => db.exerciseSets.toArray(), []) || [];
  const questions = useLiveQuery(() => db.questions.toArray(), []) || [];
  const notes = useLiveQuery(() => db.notes.toArray(), []) || [];
  const events = useLiveQuery(() => db.studyEvents.toArray(), []) || [];
  const logs = useLiveQuery(() => db.activityLogs.toArray(), []) || [];
  const state = useLiveQuery(() => db.userState.get('local'), []);

  const completedIds = useMemo(() => new Set(state?.completedLessonIds || []), [state]);
  const completedCount = completedIds.size;
  const totalLessons = lessons.length;
  const levelInfo = getLevelInfo(state?.xp || 0);

  const resumeLesson = useMemo(() => {
    if (state?.lastLessonId) {
      const found = lessons.find(l => l.id === state.lastLessonId);
      if (found) return found;
    }
    return lessons.find(l => !completedIds.has(l.id)) || lessons[0];
  }, [lessons, state?.lastLessonId, completedIds]);

  const weeklyData = useMemo(() => {
    const today = toLocalDateKey();
    const map = new Map<string, { xp: number; minutes: number; count: number }>();
    for (const log of logs) {
      const cur = map.get(log.date) || { xp: 0, minutes: 0, count: 0 };
      cur.xp += log.xpEarned || 0;
      cur.minutes += log.minutes || 0;
      cur.count += 1;
      map.set(log.date, cur);
    }
    const dayNames = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
    return Array.from({ length: 7 }, (_, i) => {
      const key = addDays(today, i - 6);
      const [y, m, d] = key.split('-').map(Number);
      const dt = new Date(y, m - 1, d);
      const stat = map.get(key) || { xp: 0, minutes: 0, count: 0 };
      return {
        date: key,
        label: dayNames[dt.getDay()],
        xp: stat.xp,
        minutes: stat.minutes,
        count: stat.count,
      };
    });
  }, [logs]);

  const upcomingEvents = useMemo(() => {
    const today = toLocalDateKey();
    return events
      .filter(e => !e.completed && e.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''))
      .slice(0, 4);
  }, [events]);

  const todayLogs = logs.filter(l => l.date === toLocalDateKey());
  const todayLessons = todayLogs.filter(l => l.type === 'lesson').length;
  const dailyGoalLessons = state?.dailyGoalLessons || 2;
  const totalWeeklyXp = weeklyData.reduce((acc, d) => acc + d.xp, 0);

  return (
    <div>
      <PageHeader
        eyebrow="KHÔNG GIAN HỌC TẬP"
        title="Chào mừng bạn quay lại."
        desc="Toàn bộ dữ liệu học tập được lưu cục bộ an toàn trên trình duyệt bằng IndexedDB."
        action={
          <Badge tone="teal">
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
            Local-first · Ngoại tuyến
          </Badge>
        }
      />

      {/* Formula-first course shortcuts */}
      <section className="ocean-panel mb-6 p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-cyan-300">Bắt đầu tra cứu</div>
            <h2 className="mt-1 text-xl font-extrabold text-slate-50">Công thức theo môn học</h2>
            <p className="mt-1 text-xs text-slate-400">Chọn môn và nhóm kiến thức để mở bảng công thức, phần giải thích nằm phía sau.</p>
          </div>
          <Link to="/courses" className="inline-flex items-center gap-1 text-xs font-bold text-cyan-300 hover:text-cyan-100">
            Tất cả chủ đề <ArrowRight size={14} />
          </Link>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {courses.map(course => {
            const cGroups = groups.filter(g => g.courseId === course.id);
            return (
              <Link key={course.id} to={`/courses/${course.id}`} className="rounded-xl border border-cyan-400/20 bg-slate-950/35 p-4 transition hover:border-cyan-300/45 hover:bg-cyan-500/8">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-300">{course.shortName}</span>
                  <BookOpen size={16} className="text-cyan-300" />
                </div>
                <div className="mt-2 text-sm font-bold text-slate-50">{course.name}</div>
                <div className="mt-1 text-[11px] text-slate-400">{cGroups.length} nhóm công thức · {lessons.filter(l => l.courseId === course.id).length} bài tham khảo</div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Primary stats grid */}
      <section className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard
          label="Khóa học"
          value={courses.length}
          sub="Học phần gốc"
          icon={<BookOpen size={16} />}
        />
        <StatCard
          label="Nhóm kiến thức"
          value={groups.length}
          sub="Cấu trúc Course › Group"
          icon={<Layers3 size={16} />}
        />
        <StatCard
          label="Bài học"
          value={`${completedCount}/${totalLessons}`}
          sub={`${totalLessons ? Math.round((completedCount / totalLessons) * 100) : 0}% hoàn thành`}
          icon={<CheckCircle2 size={16} />}
          tone="teal"
        />
        <StatCard
          label="Kho bài tập"
          value={`${exerciseSets.length} bộ`}
          sub={`${questions.length} câu hỏi gốc`}
          icon={<ClipboardList size={16} />}
        />
        <StatCard
          label="Cấp độ RPG"
          value={`Lv.${levelInfo.level}`}
          sub={`${levelInfo.totalXp} XP · ${levelInfo.rank}`}
          icon={<Star size={16} />}
          tone="rpg"
        />
        <StatCard
          label="Chuỗi ngày"
          value={`${state?.streak || 0} ngày`}
          sub={`Kỷ lục: ${state?.longestStreak || 0} ngày`}
          icon={<Flame size={16} />}
          tone="amber"
        />
      </section>

      {/* Main 2-column grid */}
      <section className="grid gap-4 lg:grid-cols-2">
        {/* Continue Studying */}
        <div className="ocean-panel p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.15em] text-sky-300">
                Tiếp tục hành trình
              </div>
              <h2 className="mt-1 text-lg font-bold text-slate-100">Học tiếp bài gần nhất</h2>
            </div>
            <Link
              to="/study"
              className="inline-flex items-center gap-1 text-xs font-semibold text-sky-300 hover:text-cyan-200"
            >
              Mở Phòng học <ArrowRight size={14} />
            </Link>
          </div>

          {resumeLesson ? (
            <Link
              to={`/courses/${resumeLesson.courseId}/lessons/${resumeLesson.id}${
                state?.lastGroupId ? `?group=${state.lastGroupId}` : ''
              }`}
              className="mt-4 flex items-center gap-4 rounded-xl border border-sky-400/25 bg-sky-500/8 p-4 transition hover:border-sky-400/45 hover:bg-sky-500/14"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-500/18 text-cyan-300">
                <Play size={20} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-semibold text-sky-300">
                  {courses.find(c => c.id === resumeLesson.courseId)?.name}
                </div>
                <div className="mt-0.5 truncate text-sm font-bold text-slate-50">
                  {resumeLesson.title}
                </div>
                <div className="mt-1 text-[11px] text-slate-400">
                  {completedIds.has(resumeLesson.id) ? 'Đã hoàn thành · Ôn lại' : 'Chưa hoàn thành'}
                </div>
              </div>
              <span className="hidden rounded-lg bg-sky-400 px-3 py-1.5 text-xs font-bold text-slate-950 sm:inline-flex">
                Vào học
              </span>
            </Link>
          ) : (
            <p className="mt-4 text-xs text-slate-400">Chưa có bài học nào trong thư viện.</p>
          )}

          {/* Daily goal bar */}
          <div className="mt-5 rounded-xl border border-slate-700/40 bg-slate-900/45 p-3.5">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-300">Mục tiêu bài học hôm nay</span>
              <span className="font-bold text-cyan-300">
                {todayLessons}/{dailyGoalLessons} bài
              </span>
            </div>
            <ProgressBar
              value={(todayLessons / Math.max(1, dailyGoalLessons)) * 100}
              tone={todayLessons >= dailyGoalLessons ? 'teal' : 'ocean'}
            />
          </div>
        </div>

        {/* 7-day Activity Chart */}
        <div className="ocean-panel p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.15em] text-sky-300">
                Hoạt động 7 ngày gần nhất
              </div>
              <h2 className="mt-1 text-lg font-bold text-slate-100">
                {totalWeeklyXp} XP trong tuần
              </h2>
            </div>
            <Link
              to="/analytics"
              className="inline-flex items-center gap-1 text-xs font-semibold text-sky-300 hover:text-cyan-200"
            >
              Xem chi tiết <ArrowRight size={14} />
            </Link>
          </div>
          <div className="mt-4 h-[175px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyData} margin={{ top: 8, right: 6, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,197,228,0.1)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#8ba3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#8ba3b8', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip
                  cursor={{ fill: 'rgba(56,189,248,0.08)' }}
                  contentStyle={{
                    backgroundColor: '#0e1b2a',
                    border: '1px solid rgba(56,189,248,0.3)',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#e2eef8',
                  }}
                  formatter={(value: number) => [`${value} XP`, 'Kinh nghiệm']}
                />
                <Bar dataKey="xp" fill="#38bdf8" radius={[6, 6, 2, 2]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Courses Progress */}
        <div className="ocean-panel p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.15em] text-sky-300">
                Thư viện môn học
              </div>
              <h2 className="mt-1 text-lg font-bold text-slate-100">Tiến độ theo học phần</h2>
            </div>
            <Link
              to="/courses"
              className="inline-flex items-center gap-1 text-xs font-semibold text-sky-300 hover:text-cyan-200"
            >
              Tất cả khóa học <ArrowRight size={14} />
            </Link>
          </div>
          <div className="mt-4 space-y-3">
            {courses.map(course => {
              const cGroups = groups.filter(g => g.courseId === course.id);
              const cLessons = lessons.filter(l => l.courseId === course.id);
              const cDone = cLessons.filter(l => completedIds.has(l.id)).length;
              const pct = cLessons.length ? Math.round((cDone / cLessons.length) * 100) : 0;
              return (
                <Link
                  key={course.id}
                  to={`/courses/${course.id}`}
                  className="block rounded-xl border border-slate-700/45 bg-slate-900/45 p-3.5 transition hover:border-sky-400/35"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-slate-100">{course.name}</div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        {cGroups.length} nhóm kiến thức · {cLessons.length} bài học
                      </div>
                    </div>
                    <Badge tone={pct === 100 ? 'teal' : 'ocean'}>{pct}%</Badge>
                  </div>
                  <ProgressBar value={pct} tone={pct === 100 ? 'teal' : 'ocean'} className="mt-2.5" />
                </Link>
              );
            })}
          </div>
        </div>

        {/* Quick Hub + Upcoming Calendar */}
        <div className="grid gap-4">
          <div className="rpg-panel p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.15em] text-violet-300">
                  Đấu trường RPG
                </div>
                <h2 className="mt-1 text-base font-bold text-slate-100">
                  Luyện tập & Kiểm tra trí nhớ
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  {exerciseSets.length} bộ bài tập · {questions.length} câu hỏi tự luận kèm lời giải gốc.
                </p>
              </div>
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-violet-400/25 bg-violet-500/15 text-violet-300">
                <Swords size={20} />
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                to="/quiz"
                className="inline-flex items-center gap-1.5 rounded-lg bg-violet-500 px-3.5 py-2 text-xs font-bold text-white hover:bg-violet-400"
              >
                <Swords size={14} /> Vào Đấu trường
              </Link>
              <Link
                to="/exercises"
                className="inline-flex items-center gap-1.5 rounded-lg border border-violet-400/30 bg-violet-500/10 px-3.5 py-2 text-xs font-semibold text-violet-200 hover:bg-violet-500/20"
              >
                <FileText size={14} /> Kho bài tập
              </Link>
            </div>
          </div>

          <div className="ocean-panel p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-100">
                <CalendarDays size={16} className="text-sky-300" />
                Lịch học sắp tới
              </h2>
              <Link to="/calendar" className="text-xs font-semibold text-sky-300 hover:text-cyan-200">
                Mở lịch
              </Link>
            </div>
            {upcomingEvents.length > 0 ? (
              <div className="mt-3 space-y-2">
                {upcomingEvents.map(ev => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-slate-700/40 bg-slate-900/40 px-3 py-2 text-xs"
                  >
                    <span className="truncate font-medium text-slate-200">{ev.title}</span>
                    <span className="shrink-0 text-[11px] text-sky-300">
                      {formatDateVi(ev.date)}
                      {ev.time ? ` · ${ev.time}` : ''}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
                <span>Chưa có sự kiện nào sắp tới. Ghi chú hiện có: {notes.length}.</span>
                <Link
                  to="/notes"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700/60 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-sky-400/40"
                >
                  <NotebookPen size={13} /> Tạo ghi chú
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
