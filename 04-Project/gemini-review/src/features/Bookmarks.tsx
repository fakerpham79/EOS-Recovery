import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowRight,
  BookOpen,
  Bookmark,
  ClipboardList,
  FileText,
  Search,
  Swords,
  Trash2,
} from 'lucide-react';
import { db } from '../database/db';
import { Badge, EmptyState, PageHeader } from '../components/UI';
import { formatDateTimeVi, matchesQuery } from '../services/format';
import { useUI } from '../stores/ui';
import type { BookmarkTargetType } from '../types';

const TYPE_LABELS: Record<BookmarkTargetType | 'all', string> = {
  all: 'Tất cả',
  lesson: 'Bài học',
  course: 'Khóa học',
  exerciseSet: 'Bộ bài tập',
  question: 'Câu hỏi',
};

export function Bookmarks() {
  const { notify } = useUI();
  const marks = useLiveQuery(() => db.bookmarks.toArray(), []) || [];
  const courses = useLiveQuery(() => db.courses.toArray(), []) || [];
  const lessons = useLiveQuery(() => db.lessons.toArray(), []) || [];
  const sets = useLiveQuery(() => db.exerciseSets.toArray(), []) || [];
  const questions = useLiveQuery(() => db.questions.toArray(), []) || [];

  const [tab, setTab] = useState<'all' | BookmarkTargetType>('all');
  const [query, setQuery] = useState('');

  const items = useMemo(() => {
    return marks
      .map(m => {
        if (m.targetType === 'lesson') {
          const l = lessons.find(x => x.id === m.targetId);
          if (!l) return null;
          return {
            mark: m,
            title: l.title,
            subtitle: courses.find(c => c.id === l.courseId)?.name || 'Bài học',
            to: `/courses/${l.courseId}/lessons/${l.id}`,
            icon: <FileText size={16} />,
          };
        }
        if (m.targetType === 'course') {
          const c = courses.find(x => x.id === m.targetId);
          if (!c) return null;
          return {
            mark: m,
            title: c.name,
            subtitle: c.description,
            to: `/courses/${c.id}`,
            icon: <BookOpen size={16} />,
          };
        }
        if (m.targetType === 'exerciseSet') {
          const s = sets.find(x => x.id === m.targetId);
          if (!s) return null;
          return {
            mark: m,
            title: s.title,
            subtitle: `${s.questionIds.length} câu hỏi · ${courses.find(c => c.id === s.courseId)?.name || ''}`,
            to: `/quiz?set=${s.id}`,
            icon: <ClipboardList size={16} />,
          };
        }
        const q = questions.find(x => x.id === m.targetId);
        if (!q) return null;
        const s = sets.find(x => x.questionIds.includes(q.id));
        return {
          mark: m,
          title: q.prompt,
          subtitle: s ? s.title : 'Câu hỏi luyện tập',
          to: s ? `/quiz?set=${s.id}` : '/exercises',
          icon: <Swords size={16} />,
        };
      })
      .filter((x): x is NonNullable<typeof x> => !!x)
      .filter(x => tab === 'all' || x.mark.targetType === tab)
      .filter(x => matchesQuery(`${x.title} ${x.subtitle}`, query))
      .sort((a, b) => b.mark.createdAt.localeCompare(a.mark.createdAt));
  }, [marks, courses, lessons, sets, questions, tab, query]);

  async function remove(id: string) {
    await db.bookmarks.delete(id);
    notify('Đã xóa khỏi danh sách đã lưu.');
  }

  return (
    <div>
      <PageHeader
        eyebrow="DANH SÁCH ĐÃ LƯU"
        title="Bookmarks"
        desc="Truy cập nhanh các khóa học, bài học, bộ bài tập và câu hỏi bạn đã đánh dấu."
        action={<Badge tone="ocean">{marks.length} mục đã lưu</Badge>}
      />

      <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(['all', 'lesson', 'course', 'exerciseSet', 'question'] as const).map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                tab === t
                  ? 'border-sky-400/45 bg-sky-500/15 text-cyan-200'
                  : 'border-[var(--line)] bg-slate-900/50 text-slate-400 hover:text-slate-200'
              }`}
            >
              {TYPE_LABELS[t]}
            </button>
          ))}
        </div>

        <div className="flex h-10 w-full max-w-xs items-center gap-2 rounded-xl border border-[var(--line)] bg-[#0c1826] px-3 text-slate-400">
          <Search size={15} />
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Tìm trong mục đã lưu..."
            className="w-full bg-transparent text-xs text-slate-100 outline-none placeholder:text-slate-500"
          />
        </div>
      </div>

      <div className="ocean-panel divide-y divide-[var(--line)]">
        {items.length === 0 ? (
          <EmptyState
            icon={<Bookmark size={22} />}
            title="Chưa có mục đã lưu"
            desc="Nhấn biểu tượng bookmark ở khóa học, bài học hoặc kho bài tập để lưu nhanh tại đây."
            action={
              <Link
                to="/courses"
                className="rounded-lg bg-sky-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-sky-300"
              >
                Khám phá khóa học
              </Link>
            }
          />
        ) : (
          items.map(item => (
            <div
              key={item.mark.id}
              className="flex items-center gap-3 p-4 transition hover:bg-sky-500/4 sm:px-5"
            >
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                  item.mark.targetType === 'question' || item.mark.targetType === 'exerciseSet'
                    ? 'border-violet-400/25 bg-violet-500/12 text-violet-300'
                    : 'border-sky-400/25 bg-sky-500/12 text-cyan-300'
                }`}
              >
                {item.icon}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate text-sm font-semibold text-slate-100">{item.title}</span>
                  <Badge tone="slate" className="py-0.5 text-[10px]">
                    {TYPE_LABELS[item.mark.targetType]}
                  </Badge>
                </div>
                <div className="mt-0.5 truncate text-[11px] text-slate-400">
                  {item.subtitle} · Lưu lúc {formatDateTimeVi(item.mark.createdAt)}
                </div>
              </div>
              <Link
                to={item.to}
                className="hidden items-center gap-1 rounded-lg border border-sky-400/30 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/20 sm:inline-flex"
              >
                Mở <ArrowRight size={13} />
              </Link>
              <button
                onClick={() => remove(item.mark.id)}
                className="rounded-lg p-2 text-slate-500 hover:bg-rose-500/15 hover:text-rose-300"
                title="Xóa bookmark"
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
