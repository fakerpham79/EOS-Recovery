import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  ClipboardList,
  Eye,
  EyeOff,
  RotateCcw,
  Search,
  Swords,
} from 'lucide-react';
import { db, toggleBookmarkItem, updateQuestionMasteryStatus } from '../database/db';
import { Markdown } from '../components/Markdown';
import { Badge, EmptyState, PageHeader, StatCard } from '../components/UI';
import { matchesQuery } from '../services/format';
import { playSfx } from '../services/sfx';
import { useUI } from '../stores/ui';
import type { QuestionMastery } from '../types';

export function ExerciseLibrary() {
  const { notify } = useUI();
  const courses = useLiveQuery(() => db.courses.toArray(), []) || [];
  const groups = useLiveQuery(() => db.groups.toArray(), []) || [];
  const lessons = useLiveQuery(() => db.lessons.toArray(), []) || [];
  const exerciseSets = useLiveQuery(() => db.exerciseSets.toArray(), []) || [];
  const questions = useLiveQuery(() => db.questions.toArray(), []) || [];
  const mastery = useLiveQuery(() => db.questionMastery.toArray(), []) || [];
  const bookmarks = useLiveQuery(() => db.bookmarks.toArray(), []) || [];

  const [query, setQuery] = useState('');
  const [courseFilter, setCourseFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'new' | 'review' | 'mastered'>('all');
  const [revealedIds, setRevealedIds] = useState<string[]>([]);

  const masteryMap = useMemo(() => new Map(mastery.map(m => [m.questionId, m])), [mastery]);
  const questionMap = useMemo(() => new Map(questions.map(q => [q.id, q])), [questions]);
  const bookmarkedQuestions = useMemo(
    () => new Set(bookmarks.filter(b => b.targetType === 'question').map(b => b.targetId)),
    [bookmarks],
  );
  const bookmarkedSets = useMemo(
    () => new Set(bookmarks.filter(b => b.targetType === 'exerciseSet').map(b => b.targetId)),
    [bookmarks],
  );

  const masteredCount = questions.filter(q => masteryMap.get(q.id)?.status === 'mastered').length;
  const reviewCount = questions.filter(q => masteryMap.get(q.id)?.status === 'review').length;

  const filteredSets = useMemo(() => {
    return exerciseSets
      .filter(s => courseFilter === 'all' || s.courseId === courseFilter)
      .map(s => {
        const group = groups.find(g => g.id === s.groupId);
        const setQuestions = s.questionIds
          .map(id => questionMap.get(id))
          .filter((q): q is NonNullable<typeof q> => !!q)
          .filter(q => {
            const st = masteryMap.get(q.id)?.status || 'new';
            if (statusFilter !== 'all' && st !== statusFilter) return false;
            if (!query.trim()) return true;
            return matchesQuery(`${s.title} ${group?.title || ''} ${q.prompt} ${q.solution}`, query);
          });
        return { set: s, group, questions: setQuestions };
      })
      .filter(item => item.questions.length > 0);
  }, [exerciseSets, groups, questionMap, masteryMap, courseFilter, statusFilter, query]);

  function toggleReveal(qid: string) {
    setRevealedIds(prev => (prev.includes(qid) ? prev.filter(x => x !== qid) : [...prev, qid]));
  }

  async function setStatus(qid: string, status: QuestionMastery['status']) {
    await updateQuestionMasteryStatus(qid, status);
    playSfx(status === 'mastered' ? 'correct' : 'click');
    notify(
      status === 'mastered'
        ? 'Đã đánh dấu nắm vững câu hỏi.'
        : status === 'review'
          ? 'Đã thêm vào danh sách cần ôn tập.'
          : 'Đã đặt lại trạng thái câu hỏi.',
    );
  }

  return (
    <div>
      <PageHeader
        eyebrow="THƯ VIỆN LUYỆN TẬP"
        title="Kho bài tập"
        desc="Quản lý toàn bộ bộ bài tập và câu hỏi tự luận gốc kèm lời giải, trạng thái ôn tập và lối vào Đấu trường Quiz."
        action={
          <Link
            to="/quiz"
            className="inline-flex items-center gap-2 rounded-xl bg-violet-500 px-4 py-2.5 text-xs font-bold text-white hover:bg-violet-400"
          >
            <Swords size={15} /> Mở Quiz Arena
          </Link>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Bộ bài tập"
          value={exerciseSets.length}
          sub="Bộ gốc theo nhóm kiến thức"
          icon={<ClipboardList size={16} />}
        />
        <StatCard
          label="Tổng câu hỏi"
          value={questions.length}
          sub="Tự luận kèm lời giải mẫu"
          icon={<Swords size={16} />}
          tone="rpg"
        />
        <StatCard
          label="Đã nắm vững"
          value={masteredCount}
          sub={`${questions.length ? Math.round((masteredCount / questions.length) * 100) : 0}% câu hỏi`}
          icon={<CheckCircle2 size={16} />}
          tone="teal"
        />
        <StatCard
          label="Cần ôn lại"
          value={reviewCount}
          sub="Có thể luyện riêng ở Quiz Arena"
          icon={<RotateCcw size={16} />}
          tone="amber"
        />
      </div>

      {/* Filters */}
      <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center">
        <div className="flex h-10 flex-1 items-center gap-2.5 rounded-xl border border-[var(--line)] bg-[#0c1826] px-3 text-slate-400 focus-within:border-sky-400/50">
          <Search size={15} />
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Tìm theo đề bài, lời giải hoặc tên bộ bài tập..."
            className="w-full bg-transparent text-xs text-slate-100 outline-none placeholder:text-slate-500"
          />
        </div>
        <select
          value={courseFilter}
          onChange={e => setCourseFilter(e.target.value)}
          className="h-10 rounded-xl border border-[var(--line)] bg-[#0c1826] px-3 text-xs text-slate-200 outline-none"
        >
          <option value="all">Tất cả môn học</option>
          {courses.map(c => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value as typeof statusFilter)}
          className="h-10 rounded-xl border border-[var(--line)] bg-[#0c1826] px-3 text-xs text-slate-200 outline-none"
        >
          <option value="all">Mọi trạng thái</option>
          <option value="new">Chưa luyện</option>
          <option value="review">Cần ôn lại</option>
          <option value="mastered">Đã nắm vững</option>
        </select>
      </div>

      {filteredSets.length === 0 ? (
        <div className="ocean-panel">
          <EmptyState
            icon={<ClipboardList size={22} />}
            title="Không có bài tập phù hợp"
            desc="Thử thay đổi bộ lọc môn học, trạng thái hoặc từ khóa tìm kiếm."
          />
        </div>
      ) : (
        <div className="space-y-4">
          {filteredSets.map(({ set, group, questions: setQs }) => {
            const setSaved = bookmarkedSets.has(set.id);
            return (
              <div key={set.id} className="ocean-panel overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] bg-slate-900/45 px-5 py-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-bold text-slate-100 sm:text-base">{set.title}</h2>
                      <Badge tone="rpg">{set.questionIds.length} câu</Badge>
                    </div>
                    {group && (
                      <Link
                        to={`/courses/${group.courseId}?group=${group.id}`}
                        className="mt-1 inline-block text-xs text-sky-300 hover:text-cyan-200"
                      >
                        {group.title}
                      </Link>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={async () => {
                        const saved = await toggleBookmarkItem('exerciseSet', set.id);
                        playSfx('bookmark');
                        notify(saved ? 'Đã lưu bộ bài tập.' : 'Đã bỏ lưu bộ bài tập.');
                      }}
                      className={`rounded-lg border p-2 transition ${
                        setSaved
                          ? 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200'
                          : 'border-[var(--line)] text-slate-400 hover:text-white'
                      }`}
                      title={setSaved ? 'Bỏ lưu bộ bài tập' : 'Lưu bộ bài tập'}
                    >
                      {setSaved ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}
                    </button>
                    <Link
                      to={`/quiz?set=${set.id}`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-violet-500 px-3.5 py-2 text-xs font-bold text-white hover:bg-violet-400"
                    >
                      <Swords size={14} /> Luyện bộ này
                    </Link>
                  </div>
                </div>

                <div className="divide-y divide-[var(--line)]">
                  {setQs.map(q => {
                    const m = masteryMap.get(q.id);
                    const status = m?.status || 'new';
                    const isRevealed = revealedIds.includes(q.id);
                    const qSaved = bookmarkedQuestions.has(q.id);
                    const lesson = q.lessonId ? lessons.find(l => l.id === q.lessonId) : undefined;
                    return (
                      <div key={q.id} className="p-5">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="mb-2 flex flex-wrap items-center gap-2">
                              <Badge
                                tone={
                                  status === 'mastered'
                                    ? 'teal'
                                    : status === 'review'
                                      ? 'amber'
                                      : 'slate'
                                }
                              >
                                {status === 'mastered'
                                  ? 'Đã nắm vững'
                                  : status === 'review'
                                    ? 'Cần ôn lại'
                                    : 'Chưa luyện'}
                              </Badge>
                              <Badge tone="ocean">Tự luận</Badge>
                              {lesson && (
                                <Link
                                  to={`/courses/${lesson.courseId}/lessons/${lesson.id}`}
                                  className="text-[11px] text-sky-300 hover:underline"
                                >
                                  Bài liên quan: {lesson.title}
                                </Link>
                              )}
                            </div>
                            <div className="text-sm leading-relaxed text-slate-100">
                              <Markdown>{q.prompt}</Markdown>
                            </div>
                          </div>

                          <button
                            onClick={async () => {
                              const saved = await toggleBookmarkItem('question', q.id);
                              playSfx('bookmark');
                              notify(saved ? 'Đã lưu câu hỏi.' : 'Đã bỏ lưu câu hỏi.');
                            }}
                            className={`rounded-lg p-2 transition ${
                              qSaved
                                ? 'bg-sky-500/15 text-cyan-300'
                                : 'text-slate-500 hover:bg-slate-800 hover:text-slate-200'
                            }`}
                            title={qSaved ? 'Bỏ lưu câu hỏi' : 'Lưu câu hỏi'}
                          >
                            {qSaved ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}
                          </button>
                        </div>

                        {isRevealed && (
                          <div className="mt-4 rounded-xl border border-violet-400/25 bg-violet-500/8 p-4">
                            <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-violet-300">
                              Lời giải gợi ý (dữ liệu gốc)
                            </div>
                            {q.solution && q.solution.trim() ? (
                              <Markdown>{q.solution}</Markdown>
                            ) : (
                              <p className="text-xs leading-relaxed text-slate-300">
                                Câu hỏi này chưa có lời giải tách riêng trong dữ liệu nguồn. Bạn có thể xem lại ngữ cảnh đầy đủ trong bài học liên quan.
                              </p>
                            )}
                          </div>
                        )}

                        <div className="mt-4 flex flex-wrap items-center gap-2">
                          <button
                            onClick={() => toggleReveal(q.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-slate-900/60 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-sky-400/40"
                          >
                            {isRevealed ? <EyeOff size={14} /> : <Eye size={14} />}
                            {isRevealed ? 'Ẩn lời giải' : 'Xem lời giải'}
                          </button>
                          <button
                            onClick={() => setStatus(q.id, 'mastered')}
                            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                              status === 'mastered'
                                ? 'border-emerald-400/45 bg-emerald-500/20 text-emerald-200'
                                : 'border-slate-700 text-slate-300 hover:border-emerald-400/40 hover:text-emerald-200'
                            }`}
                          >
                            Nắm vững
                          </button>
                          <button
                            onClick={() => setStatus(q.id, 'review')}
                            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                              status === 'review'
                                ? 'border-amber-400/45 bg-amber-500/20 text-amber-200'
                                : 'border-slate-700 text-slate-300 hover:border-amber-400/40 hover:text-amber-200'
                            }`}
                          >
                            Cần ôn
                          </button>
                          {status !== 'new' && (
                            <button
                              onClick={() => setStatus(q.id, 'new')}
                              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-400 hover:text-slate-200"
                            >
                              Đặt lại
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
