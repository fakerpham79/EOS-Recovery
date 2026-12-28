import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  CheckCircle2,
  Clock,
  Flame,
  Star,
  Target,
  Trophy,
} from 'lucide-react';
import { db } from '../database/db';
import { Badge, PageHeader, ProgressBar, StatCard } from '../components/UI';
import { addDays, toLocalDateKey } from '../services/format';

export function Analytics() {
  const courses = useLiveQuery(() => db.courses.toArray(), []) || [];
  const lessons = useLiveQuery(() => db.lessons.toArray(), []) || [];
  const questions = useLiveQuery(() => db.questions.toArray(), []) || [];
  const mastery = useLiveQuery(() => db.questionMastery.toArray(), []) || [];
  const attempts = useLiveQuery(() => db.quizAttempts.toArray(), []) || [];
  const logs = useLiveQuery(() => db.activityLogs.toArray(), []) || [];
  const state = useLiveQuery(() => db.userState.get('local'), []);

  const [range, setRange] = useState<7 | 14 | 30>(14);

  const completedSet = useMemo(() => new Set(state?.completedLessonIds || []), [state]);
  const totalMinutes = useMemo(() => logs.reduce((acc, l) => acc + (l.minutes || 0), 0), [logs]);
  const avgQuizScore = attempts.length
    ? Math.round(attempts.reduce((acc, a) => acc + a.scorePercent, 0) / attempts.length)
    : 0;

  const activitySeries = useMemo(() => {
    const today = toLocalDateKey();
    const map = new Map<string, { xp: number; minutes: number }>();
    for (const l of logs) {
      const cur = map.get(l.date) || { xp: 0, minutes: 0 };
      cur.xp += l.xpEarned || 0;
      cur.minutes += l.minutes || 0;
      map.set(l.date, cur);
    }
    return Array.from({ length: range }, (_, i) => {
      const key = addDays(today, i - (range - 1));
      const stat = map.get(key) || { xp: 0, minutes: 0 };
      return {
        date: key,
        label: `${key.slice(8, 10)}/${key.slice(5, 7)}`,
        xp: stat.xp,
        minutes: stat.minutes,
      };
    });
  }, [logs, range]);

  const masteryData = useMemo(() => {
    const mastered = questions.filter(q => mastery.find(m => m.questionId === q.id)?.status === 'mastered').length;
    const review = questions.filter(q => mastery.find(m => m.questionId === q.id)?.status === 'review').length;
    const untouched = Math.max(0, questions.length - mastered - review);
    return [
      { name: 'Đã nắm vững', value: mastered, color: '#34d399' },
      { name: 'Cần ôn lại', value: review, color: '#fbbf24' },
      { name: 'Chưa luyện', value: untouched, color: '#475569' },
    ];
  }, [questions, mastery]);

  return (
    <div>
      <PageHeader
        eyebrow="PHÂN TÍCH TIẾN ĐỘ"
        title="Thống kê học tập"
        desc="Dữ liệu thực tế từ nhật ký học tập, phiên Pomodoro và kết quả Đấu trường Quiz trên thiết bị của bạn."
      />

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard
          label="Bài hoàn thành"
          value={`${completedSet.size}/${lessons.length}`}
          sub={`${lessons.length ? Math.round((completedSet.size / lessons.length) * 100) : 0}% thư viện`}
          icon={<CheckCircle2 size={16} />}
          tone="teal"
        />
        <StatCard
          label="Tổng XP"
          value={state?.xp || 0}
          sub={`Cấp độ Lv.${state?.level || 1}`}
          icon={<Star size={16} />}
          tone="rpg"
        />
        <StatCard
          label="Thời gian ước tính"
          value={`${totalMinutes}p`}
          sub="Từ nhật ký hoạt động"
          icon={<Clock size={16} />}
        />
        <StatCard
          label="Chuỗi hiện tại"
          value={`${state?.streak || 0} ngày`}
          sub={`Cao nhất: ${state?.longestStreak || 0}`}
          icon={<Flame size={16} />}
          tone="amber"
        />
        <StatCard
          label="Lượt Quiz"
          value={attempts.length}
          sub="Đã ghi nhận kết quả"
          icon={<Target size={16} />}
          tone="rpg"
        />
        <StatCard
          label="Điểm TB Quiz"
          value={`${avgQuizScore}%`}
          sub="Dựa trên tự đánh giá"
          icon={<Trophy size={16} />}
          tone="teal"
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        {/* Daily Activity Bar Chart */}
        <div className="ocean-panel p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.15em] text-sky-300">
                Nhịp độ học tập
              </div>
              <h2 className="mt-0.5 text-base font-bold text-slate-100">
                XP tích lũy {range} ngày gần nhất
              </h2>
            </div>
            <div className="flex gap-1">
              {([7, 14, 30] as const).map(r => (
                <button
                  key={r}
                  onClick={() => setRange(r)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                    range === r
                      ? 'border-sky-400/50 bg-sky-500/18 text-cyan-200'
                      : 'border-[var(--line)] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {r} ngày
                </button>
              ))}
            </div>
          </div>

          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={activitySeries} margin={{ top: 10, right: 8, left: -22, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,197,228,0.1)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#8ba3b8', fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  interval={range === 30 ? 3 : 0}
                />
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
                  formatter={(value: number, name: string) => [
                    name === 'xp' ? `${value} XP` : `${value} phút`,
                    name === 'xp' ? 'Kinh nghiệm' : 'Thời gian',
                  ]}
                />
                <Bar dataKey="xp" fill="#38bdf8" radius={[5, 5, 2, 2]} maxBarSize={26} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Question Mastery Pie Chart */}
        <div className="ocean-panel p-5 sm:p-6">
          <div className="text-[10px] font-bold uppercase tracking-[0.15em] text-violet-300">
            Kho câu hỏi
          </div>
          <h2 className="mt-0.5 text-base font-bold text-slate-100">Phân bố độ thành thạo</h2>
          <div className="mt-2 h-[200px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={masteryData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={78}
                  paddingAngle={3}
                >
                  {masteryData.map(entry => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0e1b2a',
                    border: '1px solid rgba(139,92,246,0.35)',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#e2eef8',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 space-y-2">
            {masteryData.map(d => (
              <div key={d.name} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 text-slate-300">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: d.color }} />
                  {d.name}
                </span>
                <span className="font-bold text-slate-100">{d.value} câu</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Per-Course Progress */}
      <div className="ocean-panel mt-5 p-5 sm:p-6">
        <h2 className="mb-4 text-base font-bold text-slate-100">Tiến độ theo từng khóa học</h2>
        <div className="space-y-4">
          {courses.map(c => {
            const cLessons = lessons.filter(l => l.courseId === c.id);
            const cDone = cLessons.filter(l => completedSet.has(l.id)).length;
            const pct = cLessons.length ? Math.round((cDone / cLessons.length) * 100) : 0;
            return (
              <div key={c.id}>
                <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-slate-100">{c.name}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-400">
                      {cDone}/{cLessons.length} bài
                    </span>
                    <Badge tone={pct === 100 ? 'teal' : 'ocean'}>{pct}%</Badge>
                  </div>
                </div>
                <ProgressBar value={pct} tone={pct === 100 ? 'teal' : 'ocean'} />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
