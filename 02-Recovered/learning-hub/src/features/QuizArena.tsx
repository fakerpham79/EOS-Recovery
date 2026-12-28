import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  HelpCircle,
  Layers3,
  RotateCcw,
  Shield,
  Shuffle,
  Sparkles,
  Swords,
  Trophy,
  XCircle,
} from 'lucide-react';
import { db, recordQuizAttempt } from '../database/db';
import { Markdown } from '../components/Markdown';
import { Badge, EmptyState, PageHeader, ProgressBar } from '../components/UI';
import { formatDuration } from '../services/format';
import { playSfx } from '../services/sfx';
import { useUI } from '../stores/ui';
import type { Question, QuizAttempt, QuizQuestionResult, QuizSelfGrade } from '../types';

type ArenaMode = 'set' | 'mixed' | 'weak';

export function QuizArena() {
  const { notify } = useUI();
  const [params] = useSearchParams();
  const paramGroup = params.get('group');
  const paramSet = params.get('set');

  const courses = useLiveQuery(() => db.courses.toArray(), []) || [];
  const groups = useLiveQuery(() => db.groups.toArray(), []) || [];
  const sets = useLiveQuery(() => db.exerciseSets.toArray(), []) || [];
  const questions = useLiveQuery(() => db.questions.toArray(), []) || [];
  const mastery = useLiveQuery(() => db.questionMastery.toArray(), []) || [];

  const masteryMap = useMemo(() => new Map(mastery.map(m => [m.questionId, m])), [mastery]);
  const questionMap = useMemo(() => new Map(questions.map(q => [q.id, q])), [questions]);

  const [mode, setMode] = useState<ArenaMode>('set');
  const [selectedSetId, setSelectedSetId] = useState<string | null>(paramSet);
  const [mixedOrder, setMixedOrder] = useState<string[]>([]);

  // Active session state
  const [idx, setIdx] = useState(0);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [revealedIds, setRevealedIds] = useState<string[]>([]);
  const [grades, setGrades] = useState<Record<string, QuizSelfGrade>>({});
  const [finishedAttempt, setFinishedAttempt] = useState<QuizAttempt | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const startedAtRef = useRef<number>(Date.now());

  const availableSets = useMemo(
    () => sets.filter(s => !paramGroup || s.groupId === paramGroup),
    [sets, paramGroup],
  );

  const handledParamRef = useRef<string>('');

  // Sync URL ?set= or ?group= once per param change without resetting mid-session drafts
  useEffect(() => {
    const paramKey = `${paramSet || ''}|${paramGroup || ''}`;
    if (!paramSet && !paramGroup) return;
    if (handledParamRef.current === paramKey) return;
    if (paramSet && sets.some(s => s.id === paramSet)) {
      handledParamRef.current = paramKey;
      setMode('set');
      setSelectedSetId(paramSet);
      resetSession();
    } else if (paramGroup) {
      const groupSet = sets.find(s => s.groupId === paramGroup);
      if (groupSet) {
        handledParamRef.current = paramKey;
        setMode('set');
        setSelectedSetId(groupSet.id);
        resetSession();
      }
    }
  }, [paramSet, paramGroup, sets]);

  const activeSet = useMemo(() => {
    if (mode !== 'set') return null;
    return availableSets.find(s => s.id === selectedSetId) || availableSets[0] || null;
  }, [mode, availableSets, selectedSetId]);

  const weakQuestions = useMemo(
    () => questions.filter(q => masteryMap.get(q.id)?.status !== 'mastered'),
    [questions, masteryMap],
  );

  const sessionQuestions: Question[] = useMemo(() => {
    if (mode === 'set') {
      return (activeSet?.questionIds || [])
        .map(id => questionMap.get(id))
        .filter((q): q is Question => !!q);
    }
    if (mode === 'weak') {
      return weakQuestions;
    }
    // mixed
    if (mixedOrder.length > 0) {
      return mixedOrder.map(id => questionMap.get(id)).filter((q): q is Question => !!q);
    }
    return questions;
  }, [mode, activeSet, questionMap, weakQuestions, mixedOrder, questions]);

  const current = sessionQuestions[idx];
  const currentId = current?.id || '';
  const currentDraft = drafts[currentId] || '';
  const currentGrade = grades[currentId];
  const isRevealed = revealedIds.includes(currentId);
  const gradedCount = sessionQuestions.filter(q => !!grades[q.id]).length;

  function resetSession() {
    setIdx(0);
    setDrafts({});
    setRevealedIds([]);
    setGrades({});
    setFinishedAttempt(null);
    startedAtRef.current = Date.now();
  }

  function startMixed() {
    const ids = [...questions.map(q => q.id)];
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    setMixedOrder(ids);
    setMode('mixed');
    resetSession();
    playSfx('click');
  }

  function startWeak() {
    setMode('weak');
    resetSession();
    playSfx('click');
  }

  function pickSet(setId: string) {
    setMode('set');
    setSelectedSetId(setId);
    resetSession();
    playSfx('click');
  }

  function setGrade(qid: string, g: QuizSelfGrade) {
    setGrades(prev => ({ ...prev, [qid]: g }));
    playSfx(g === 'correct' ? 'correct' : g === 'review' ? 'review' : 'incorrect');
  }

  async function finishSession() {
    if (!sessionQuestions.length || submitting) return;
    setSubmitting(true);
    try {
      const results: QuizQuestionResult[] = sessionQuestions.map(q => ({
        questionId: q.id,
        prompt: q.prompt,
        userAnswer: drafts[q.id] || '',
        grade: grades[q.id] || 'review',
        solutionShown: revealedIds.includes(q.id),
      }));

      const title =
        mode === 'mixed'
          ? 'Luyện tổng hợp ngẫu nhiên'
          : mode === 'weak'
            ? 'Ôn tập câu chưa nắm vững'
            : activeSet?.title || 'Lượt luyện tập';

      const durationSeconds = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));

      const res = await recordQuizAttempt({
        exerciseSetId: mode === 'set' ? activeSet?.id || 'set' : mode,
        exerciseSetTitle: title,
        courseId: mode === 'set' ? activeSet?.courseId : undefined,
        groupId: mode === 'set' ? activeSet?.groupId : null,
        mode,
        results,
        durationSeconds,
      });

      setFinishedAttempt(res.attempt);
      playSfx(res.leveledUp ? 'levelUp' : 'complete');
      notify(
        res.leveledUp
          ? `Hoàn thành! +${res.attempt.xpEarned} XP · Lên cấp Lv.${res.level}!`
          : `Đã lưu kết quả · +${res.attempt.xpEarned} XP`,
        'success',
      );
    } finally {
      setSubmitting(false);
    }
  }

  const activeGroupObj = activeSet?.groupId ? groups.find(g => g.id === activeSet.groupId) : undefined;

  return (
    <div className="rpg-arena-bg -m-1 p-1 sm:p-2">
      <PageHeader
        eyebrow="HỌC VIỆN RPG · LUYỆN TẬP"
        title="Đấu trường Quiz"
        desc="Toàn bộ 11 câu hỏi gốc là dạng tự luận. Hãy tự trả lời, mở lời giải gợi ý và tự chấm điểm trung thực để hệ thống theo dõi độ thành thạo."
        tone="rpg"
        action={
          <div className="flex flex-wrap gap-2">
            <Link
              to="/quests"
              className="inline-flex items-center gap-1.5 rounded-xl border border-violet-400/30 bg-violet-500/12 px-3 py-2 text-xs font-semibold text-violet-200 hover:bg-violet-500/20"
            >
              <Compass size={14} /> Bản đồ nhiệm vụ
            </Link>
            <Link
              to="/results"
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-400/30 bg-indigo-500/12 px-3 py-2 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/20"
            >
              <Trophy size={14} /> Lịch sử kết quả
            </Link>
          </div>
        }
      />

      {/* Mode Switcher */}
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <button
          onClick={() => {
            setMode('set');
            resetSession();
          }}
          className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition ${
            mode === 'set'
              ? 'border-violet-400/50 bg-violet-500/16 text-violet-50'
              : 'border-violet-400/15 bg-[#12162e]/80 text-slate-300 hover:border-violet-400/35'
          }`}
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-violet-500/20 text-violet-300">
            <Layers3 size={18} />
          </span>
          <div>
            <div className="text-xs font-bold">Theo bộ bài tập</div>
            <div className="text-[11px] text-slate-400">{sets.length} bộ gốc</div>
          </div>
        </button>

        <button
          onClick={startMixed}
          className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition ${
            mode === 'mixed'
              ? 'border-indigo-400/55 bg-indigo-500/18 text-indigo-50'
              : 'border-violet-400/15 bg-[#12162e]/80 text-slate-300 hover:border-indigo-400/40'
          }`}
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-300">
            <Shuffle size={18} />
          </span>
          <div>
            <div className="text-xs font-bold">Đấu trường tổng hợp</div>
            <div className="text-[11px] text-slate-400">Trộn toàn bộ {questions.length} câu</div>
          </div>
        </button>

        <button
          onClick={startWeak}
          className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition ${
            mode === 'weak'
              ? 'border-sky-400/55 bg-sky-500/16 text-sky-50'
              : 'border-violet-400/15 bg-[#12162e]/80 text-slate-300 hover:border-sky-400/40'
          }`}
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-500/20 text-sky-300">
            <Shield size={18} />
          </span>
          <div>
            <div className="text-xs font-bold">Ôn câu chưa vững</div>
            <div className="text-[11px] text-slate-400">{weakQuestions.length} câu cần chinh phục</div>
          </div>
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
        {/* Quest / Exercise Set Sidebar */}
        <aside className="rpg-panel h-fit p-4">
          <div className="mb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-violet-300">
            Danh sách nhiệm vụ
          </div>
          <h2 className="mb-3 text-sm font-bold text-slate-100">
            {paramGroup ? 'Bộ bài tập của nhóm' : `Chọn bộ bài tập (${availableSets.length})`}
          </h2>
          <div className="max-h-[520px] space-y-1.5 overflow-y-auto pr-1">
            {availableSets.map(s => {
              const g = groups.find(x => x.id === s.groupId);
              const qMastered = s.questionIds.filter(id => masteryMap.get(id)?.status === 'mastered').length;
              const isSelected = mode === 'set' && activeSet?.id === s.id;
              return (
                <button
                  key={s.id}
                  onClick={() => pickSet(s.id)}
                  className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition ${
                    isSelected
                      ? 'border-violet-400/45 bg-violet-500/18 text-violet-50'
                      : 'border-transparent bg-slate-900/35 text-slate-300 hover:border-violet-400/25 hover:bg-violet-500/8'
                  }`}
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                      qMastered === s.questionIds.length && s.questionIds.length > 0
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-violet-500/18 text-violet-300'
                    }`}
                  >
                    {qMastered === s.questionIds.length && s.questionIds.length > 0 ? (
                      <CheckCircle2 size={15} />
                    ) : (
                      <Swords size={15} />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold">{s.title}</div>
                    <div className="truncate text-[10px] text-slate-400">
                      {g ? `${g.title} · ` : ''}
                      {qMastered}/{s.questionIds.length} vững
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
          {paramGroup && (
            <Link
              to="/quiz"
              className="mt-3 block rounded-lg border border-violet-400/25 py-2 text-center text-xs font-semibold text-violet-200 hover:bg-violet-500/12"
            >
              Xem tất cả {sets.length} bộ bài tập
            </Link>
          )}
        </aside>

        {/* Main Quiz Stage */}
        <section className="rpg-panel p-5 sm:p-7">
          {finishedAttempt ? (
            <div className="flex flex-col items-center py-6 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-violet-400/35 bg-gradient-to-br from-violet-500/25 to-indigo-500/20 text-violet-200">
                <Trophy size={30} />
              </div>
              <div className="mt-4 text-[11px] font-bold uppercase tracking-[0.18em] text-violet-300">
                Hoàn thành phiên luyện tập
              </div>
              <h2 className="mt-1 text-2xl font-extrabold text-slate-50">
                {finishedAttempt.exerciseSetTitle}
              </h2>
              <div className="mt-5 grid w-full max-w-md grid-cols-3 gap-3">
                <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 p-3">
                  <div className="text-xl font-extrabold text-emerald-300">
                    {finishedAttempt.correctCount}
                  </div>
                  <div className="text-[11px] text-slate-300">Đúng</div>
                </div>
                <div className="rounded-xl border border-amber-400/25 bg-amber-500/10 p-3">
                  <div className="text-xl font-extrabold text-amber-300">
                    {finishedAttempt.reviewCount}
                  </div>
                  <div className="text-[11px] text-slate-300">Cần ôn</div>
                </div>
                <div className="rounded-xl border border-rose-400/25 bg-rose-500/10 p-3">
                  <div className="text-xl font-extrabold text-rose-300">
                    {finishedAttempt.incorrectCount}
                  </div>
                  <div className="text-[11px] text-slate-300">Chưa đúng</div>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Badge tone="rpg">Điểm: {finishedAttempt.scorePercent}%</Badge>
                <Badge tone="teal">+{finishedAttempt.xpEarned} XP</Badge>
                <Badge tone="slate">{formatDuration(finishedAttempt.durationSeconds)}</Badge>
              </div>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <button
                  onClick={resetSession}
                  className="inline-flex items-center gap-2 rounded-xl border border-violet-400/35 bg-violet-500/14 px-4 py-2.5 text-xs font-bold text-violet-100 hover:bg-violet-500/24"
                >
                  <RotateCcw size={14} /> Luyện lại
                </button>
                <Link
                  to="/results"
                  className="inline-flex items-center gap-2 rounded-xl bg-violet-500 px-5 py-2.5 text-xs font-bold text-white hover:bg-violet-400"
                >
                  Xem bảng kết quả <ArrowRight size={14} />
                </Link>
              </div>
            </div>
          ) : !current ? (
            <EmptyState
              icon={<Sparkles size={24} />}
              title={
                mode === 'weak'
                  ? 'Bạn đã nắm vững toàn bộ câu hỏi!'
                  : 'Chưa có câu hỏi để luyện tập'
              }
              desc={
                mode === 'weak'
                  ? 'Không còn câu hỏi nào ở trạng thái chưa vững. Bạn có thể luyện tổng hợp để duy trì phản xạ.'
                  : 'Chọn một bộ bài tập ở danh sách bên trái.'
              }
              action={
                mode === 'weak' ? (
                  <button
                    onClick={startMixed}
                    className="rounded-xl bg-violet-500 px-4 py-2 text-xs font-bold text-white hover:bg-violet-400"
                  >
                    Luyện tổng hợp ngẫu nhiên
                  </button>
                ) : undefined
              }
            />
          ) : (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="rpg">
                    <Swords size={12} /> CÂU {idx + 1} / {sessionQuestions.length}
                  </Badge>
                  {activeGroupObj && (
                    <Badge tone="slate" className="max-w-[260px] truncate">
                      {activeGroupObj.title}
                    </Badge>
                  )}
                </div>
                <span className="text-xs text-slate-400">
                  Đã tự chấm: {gradedCount}/{sessionQuestions.length}
                </span>
              </div>

              <ProgressBar
                value={((idx + 1) / sessionQuestions.length) * 100}
                tone="rpg"
                className="my-4"
              />

              {/* Question Prompt */}
              <div className="py-2">
                <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-indigo-300">
                  Đề bài tự luận
                </div>
                <div className="text-base leading-relaxed text-slate-50">
                  <Markdown>{current.prompt}</Markdown>
                </div>
                <div className="mt-4">
                  <label className="mb-1.5 block text-xs font-medium text-slate-400">
                    Bài làm / Các bước giải nháp của bạn (lưu cùng kết quả phiên):
                  </label>
                  <textarea
                    value={currentDraft}
                    onChange={e =>
                      setDrafts(prev => ({ ...prev, [currentId]: e.target.value }))
                    }
                    rows={4}
                    placeholder="Viết câu trả lời hoặc hướng giải trước khi mở lời giải..."
                    className="w-full rounded-xl border border-violet-400/25 bg-[#090d1e] p-3.5 text-sm leading-relaxed text-slate-100 outline-none focus:border-violet-400/60"
                  />
                </div>
              </div>

              {/* Reveal Suggested Solution */}
              <div className="mt-3">
                <button
                  onClick={() =>
                    setRevealedIds(prev =>
                      prev.includes(currentId) ? prev.filter(x => x !== currentId) : [...prev, currentId],
                    )
                  }
                  className="inline-flex items-center gap-2 rounded-xl border border-violet-400/35 bg-violet-500/12 px-4 py-2 text-xs font-semibold text-violet-200 hover:bg-violet-500/22"
                >
                  {isRevealed ? <EyeOff size={15} /> : <Eye size={15} />}
                  <span>{isRevealed ? 'Ẩn lời giải gợi ý' : 'Mở lời giải gợi ý'}</span>
                </button>
              </div>

              {isRevealed && (
                <div className="mt-4 rounded-xl border border-violet-400/30 bg-violet-500/10 p-4">
                  <div className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-violet-300">
                    Lời giải tham chiếu (dữ liệu gốc)
                  </div>
                  {current.solution && current.solution.trim() ? (
                    <Markdown>{current.solution}</Markdown>
                  ) : (
                    <p className="text-xs leading-relaxed text-slate-300">
                      Câu hỏi này chưa có lời giải tách riêng trong dữ liệu nguồn. Bạn có thể mở bài học liên quan bên dưới để đối chiếu.
                    </p>
                  )}
                </div>
              )}

              {/* Honest Self-Grading */}
              <div className="mt-5 rounded-xl border border-indigo-400/20 bg-indigo-950/35 p-4">
                <div className="mb-2.5 text-xs font-semibold text-slate-200">
                  Tự đánh giá câu trả lời của bạn:
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <button
                    onClick={() => setGrade(currentId, 'incorrect')}
                    className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                      currentGrade === 'incorrect'
                        ? 'border-rose-400/60 bg-rose-500/22 text-rose-100'
                        : 'border-slate-700/70 bg-slate-900/50 text-slate-300 hover:border-rose-400/40 hover:text-rose-200'
                    }`}
                  >
                    <XCircle size={15} /> Chưa đúng (+2 XP)
                  </button>
                  <button
                    onClick={() => setGrade(currentId, 'review')}
                    className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                      currentGrade === 'review'
                        ? 'border-amber-400/60 bg-amber-500/22 text-amber-100'
                        : 'border-slate-700/70 bg-slate-900/50 text-slate-300 hover:border-amber-400/40 hover:text-amber-200'
                    }`}
                  >
                    <HelpCircle size={15} /> Cần ôn lại (+6 XP)
                  </button>
                  <button
                    onClick={() => setGrade(currentId, 'correct')}
                    className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                      currentGrade === 'correct'
                        ? 'border-emerald-400/60 bg-emerald-500/22 text-emerald-100'
                        : 'border-slate-700/70 bg-slate-900/50 text-slate-300 hover:border-emerald-400/40 hover:text-emerald-200'
                    }`}
                  >
                    <CheckCircle2 size={15} /> Trả lời đúng (+15 XP)
                  </button>
                </div>
              </div>

              {/* Navigation Controls */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-violet-400/18 pt-4">
                <button
                  disabled={idx === 0}
                  onClick={() => setIdx(v => Math.max(0, v - 1))}
                  className="rounded-xl border border-slate-700 bg-slate-900/50 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:border-violet-400/40 disabled:opacity-40"
                >
                  Câu trước
                </button>

                <div className="flex flex-wrap gap-1.5">
                  {sessionQuestions.map((q, i) => (
                    <button
                      key={q.id}
                      onClick={() => setIdx(i)}
                      className={`h-7 w-7 rounded-lg text-[11px] font-bold transition ${
                        i === idx
                          ? 'bg-violet-500 text-white'
                          : grades[q.id] === 'correct'
                            ? 'bg-emerald-500/25 text-emerald-200'
                            : grades[q.id] === 'review'
                              ? 'bg-amber-500/25 text-amber-200'
                              : grades[q.id] === 'incorrect'
                                ? 'bg-rose-500/25 text-rose-200'
                                : 'bg-slate-800/80 text-slate-400 hover:text-white'
                      }`}
                    >
                      {i + 1}
                    </button>
                  ))}
                </div>

                {idx < sessionQuestions.length - 1 ? (
                  <button
                    onClick={() => setIdx(v => v + 1)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-500 px-5 py-2.5 text-xs font-bold text-white hover:bg-indigo-400"
                  >
                    Câu tiếp theo <ArrowRight size={14} />
                  </button>
                ) : (
                  <button
                    onClick={finishSession}
                    disabled={submitting}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-500 to-indigo-500 px-5 py-2.5 text-xs font-bold text-white hover:from-violet-400 hover:to-indigo-400 disabled:opacity-60"
                  >
                    <Trophy size={14} /> Hoàn thành & Lưu kết quả
                  </button>
                )}
              </div>

              {current.lessonId && (
                <div className="mt-4 text-right text-[11px] text-slate-400">
                  Cần xem lại lý thuyết?{' '}
                  <Link
                    to={`/courses/${activeSet?.courseId || courses[0]?.id || 'probstats'}/lessons/${current.lessonId}`}
                    className="text-sky-300 hover:underline"
                  >
                    Mở bài học liên quan
                  </Link>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

/**
 * Original Quest Map route (/quests) preserved & upgraded with restrained RPG styling.
 */
export function QuestMap() {
  const courses = useLiveQuery(() => db.courses.toArray(), []) || [];
  const groups = useLiveQuery(() => db.groups.toArray(), []) || [];
  const sets = useLiveQuery(() => db.exerciseSets.toArray(), []) || [];
  const mastery = useLiveQuery(() => db.questionMastery.toArray(), []) || [];

  const masteryMap = useMemo(() => new Map(mastery.map(m => [m.questionId, m])), [mastery]);

  return (
    <div className="rpg-arena-bg -m-1 p-1 sm:p-2">
      <PageHeader
        eyebrow="HỌC VIỆN RPG · BẢN ĐỒ"
        title="Bản đồ nhiệm vụ"
        desc="Khám phá các vùng kiến thức theo từng học phần và nhảy thẳng vào bài luyện tập hoặc Phòng học."
        tone="rpg"
        action={
          <Link
            to="/quiz"
            className="inline-flex items-center gap-2 rounded-xl bg-violet-500 px-4 py-2.5 text-xs font-bold text-white hover:bg-violet-400"
          >
            <Swords size={15} /> Vào Đấu trường
          </Link>
        }
      />

      <div className="grid gap-5 lg:grid-cols-2">
        {courses.map(course => {
          const order = new Map(course.groupIds.map((id, i) => [id, i]));
          const cGroups = groups
            .filter(g => g.courseId === course.id)
            .sort((a, b) => (order.get(a.id) ?? 999) - (order.get(b.id) ?? 999));

          return (
            <div key={course.id} className="rpg-panel p-5">
              <div className="flex items-center gap-3 border-b border-violet-400/18 pb-4">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-violet-400/30 bg-violet-500/15 text-violet-300">
                  <Compass size={20} />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-50">{course.name}</h2>
                  <p className="text-xs text-slate-400">{cGroups.length} vùng kiến thức</p>
                </div>
              </div>

              <div className="mt-2 divide-y divide-violet-400/12">
                {cGroups.map((g, i) => {
                  const gSets = sets.filter(s => s.groupId === g.id);
                  const qIds = gSets.flatMap(s => s.questionIds);
                  const qMastered = qIds.filter(id => masteryMap.get(id)?.status === 'mastered').length;
                  const target =
                    gSets.length > 0
                      ? `/quiz?group=${g.id}`
                      : `/courses/${course.id}?group=${g.id}`;

                  return (
                    <Link
                      key={g.id}
                      to={target}
                      className="flex items-center gap-3 py-3 transition hover:text-violet-200"
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                          qIds.length > 0 && qMastered === qIds.length
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-violet-500/18 text-violet-200'
                        }`}
                      >
                        {i + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold text-slate-100">
                          {g.title}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {qIds.length > 0
                            ? `${qIds.length} câu hỏi · ${qMastered}/${qIds.length} đã vững`
                            : `${g.lessonIds.length} bài học (chưa có câu hỏi gốc)`}
                        </div>
                      </div>
                      <ArrowRight size={14} className="shrink-0 text-violet-300" />
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
