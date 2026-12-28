import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  CheckCircle2,
  ChevronDown,
  HelpCircle,
  RotateCcw,
  Swords,
  Target,
  Trash2,
  Trophy,
  XCircle,
} from 'lucide-react';
import { db } from '../database/db';
import { Badge, ConfirmModal, EmptyState, PageHeader, StatCard } from '../components/UI';
import { formatDateTimeVi, formatDuration } from '../services/format';
import { useUI } from '../stores/ui';
import type { QuizAttempt } from '../types';

export function Results() {
  const { notify } = useUI();
  const attempts = useLiveQuery(() => db.quizAttempts.toArray(), []) || [];
  const mastery = useLiveQuery(() => db.questionMastery.toArray(), []) || [];
  const questions = useLiveQuery(() => db.questions.toArray(), []) || [];

  const [modeFilter, setModeFilter] = useState<'all' | 'set' | 'mixed' | 'weak'>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<QuizAttempt | null>(null);

  const sorted = useMemo(
    () =>
      [...attempts]
        .filter(a => modeFilter === 'all' || a.mode === modeFilter)
        .sort((a, b) => b.completedAt.localeCompare(a.completedAt)),
    [attempts, modeFilter],
  );

  const avgScore = attempts.length
    ? Math.round(attempts.reduce((acc, a) => acc + a.scorePercent, 0) / attempts.length)
    : 0;
  const bestScore = attempts.length
    ? Math.max(...attempts.map(a => a.scorePercent))
    : 0;
  const masteredCount = mastery.filter(m => m.status === 'mastered').length;

  async function confirmDelete() {
    if (!deleteTarget) return;
    await db.quizAttempts.delete(deleteTarget.id);
    setDeleteTarget(null);
    notify('Đã xóa bản ghi kết quả luyện tập.');
  }

  return (
    <div className="rpg-arena-bg -m-1 p-1 sm:p-2">
      <PageHeader
        eyebrow="HỌC VIỆN RPG · KẾT QUẢ"
        title="Lịch sử & Kết quả Quiz"
        desc="Theo dõi chi tiết các phiên luyện tập đã thực hiện, bài làm nháp và kết quả tự đánh giá."
        tone="rpg"
        action={
          <Link
            to="/quiz"
            className="inline-flex items-center gap-2 rounded-xl bg-violet-500 px-4 py-2.5 text-xs font-bold text-white hover:bg-violet-400"
          >
            <Swords size={15} /> Luyện tập ngay
          </Link>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Tổng lượt làm"
          value={attempts.length}
          sub="Phiên luyện đã lưu"
          icon={<Swords size={16} />}
          tone="rpg"
        />
        <StatCard
          label="Điểm trung bình"
          value={`${avgScore}%`}
          sub="Dựa trên tự đánh giá"
          icon={<Target size={16} />}
        />
        <StatCard
          label="Điểm cao nhất"
          value={`${bestScore}%`}
          sub="Kỷ lục cá nhân"
          icon={<Trophy size={16} />}
          tone="amber"
        />
        <StatCard
          label="Câu đã nắm vững"
          value={`${masteredCount}/${questions.length}`}
          sub="Trong kho câu hỏi gốc"
          icon={<CheckCircle2 size={16} />}
          tone="teal"
        />
      </div>

      {/* Mode filter */}
      <div className="mb-4 flex flex-wrap gap-1.5">
        {(
          [
            ['all', 'Tất cả'],
            ['set', 'Theo bộ bài tập'],
            ['mixed', 'Tổng hợp ngẫu nhiên'],
            ['weak', 'Ôn câu chưa vững'],
          ] as const
        ).map(([val, label]) => (
          <button
            key={val}
            onClick={() => setModeFilter(val)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              modeFilter === val
                ? 'border-violet-400/50 bg-violet-500/18 text-violet-100'
                : 'border-violet-400/15 bg-slate-900/45 text-slate-400 hover:text-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="rpg-panel divide-y divide-violet-400/14">
        {sorted.length === 0 ? (
          <EmptyState
            icon={<Trophy size={24} />}
            title="Chưa có kết quả luyện tập"
            desc="Hoàn thành một lượt trong Đấu trường Quiz để kết quả và bài làm chi tiết xuất hiện tại đây."
            action={
              <Link
                to="/quiz"
                className="rounded-xl bg-violet-500 px-4 py-2 text-xs font-bold text-white hover:bg-violet-400"
              >
                Bắt đầu luyện tập
              </Link>
            }
          />
        ) : (
          sorted.map(att => {
            const isOpen = expandedId === att.id;
            const retryLink =
              att.mode === 'set' ? `/quiz?set=${att.exerciseSetId}` : '/quiz';
            return (
              <div key={att.id}>
                <div className="flex flex-wrap items-center gap-3 p-4 sm:px-5">
                  <button
                    onClick={() => setExpandedId(isOpen ? null : att.id)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border text-sm font-extrabold ${
                        att.scorePercent >= 80
                          ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300'
                          : att.scorePercent >= 50
                            ? 'border-amber-400/35 bg-amber-500/15 text-amber-300'
                            : 'border-rose-400/35 bg-rose-500/15 text-rose-300'
                      }`}
                    >
                      {att.scorePercent}%
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-bold text-slate-100">
                        {att.exerciseSetTitle}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                        <span>{formatDateTimeVi(att.completedAt)}</span>
                        <span>·</span>
                        <span>{formatDuration(att.durationSeconds)}</span>
                        <span>·</span>
                        <span className="text-emerald-300">+{att.xpEarned} XP</span>
                      </div>
                    </div>
                    <ChevronDown
                      size={17}
                      className={`shrink-0 text-violet-300 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  <div className="flex items-center gap-1.5">
                    <Link
                      to={retryLink}
                      className="inline-flex items-center gap-1 rounded-lg border border-violet-400/30 bg-violet-500/12 px-2.5 py-1.5 text-[11px] font-semibold text-violet-200 hover:bg-violet-500/22"
                    >
                      <RotateCcw size={12} /> Làm lại
                    </Link>
                    <button
                      onClick={() => setDeleteTarget(att)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/15 hover:text-rose-300"
                      title="Xóa bản ghi"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="border-t border-violet-400/14 bg-[#0b1022]/75 px-5 py-4">
                    <div className="space-y-3">
                      {att.results.map((r, i) => (
                        <div
                          key={`${att.id}:${r.questionId}:${i}`}
                          className="rounded-xl border border-violet-400/15 bg-slate-900/45 p-3.5"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <p className="flex-1 text-xs font-semibold leading-relaxed text-slate-100">
                              Câu {i + 1}: {r.prompt}
                            </p>
                            <Badge
                              tone={
                                r.grade === 'correct'
                                  ? 'teal'
                                  : r.grade === 'review'
                                    ? 'amber'
                                    : 'rose'
                              }
                            >
                              {r.grade === 'correct' ? (
                                <>
                                  <CheckCircle2 size={12} /> Đúng
                                </>
                              ) : r.grade === 'review' ? (
                                <>
                                  <HelpCircle size={12} /> Cần ôn
                                </>
                              ) : (
                                <>
                                  <XCircle size={12} /> Chưa đúng
                                </>
                              )}
                            </Badge>
                          </div>
                          {r.userAnswer && (
                            <div className="mt-2 rounded-lg bg-[#080e1c] px-3 py-2 text-xs text-slate-300">
                              <span className="font-semibold text-slate-400">Bài làm nháp: </span>
                              {r.userAnswer}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      <ConfirmModal
        open={!!deleteTarget}
        title="Xóa bản ghi kết quả?"
        message="Bản ghi lịch sử này sẽ bị xóa khỏi thiết bị. Điểm XP và độ thành thạo câu hỏi hiện tại không bị thay đổi."
        confirmLabel="Xóa"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
