import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Database,
  Download,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  db,
  exportAll,
  exportFullBackup,
  inspectBackupPayload,
  mergeImport,
  resetUserProgress,
  restoreFullBackup,
  updateUserPreferences,
} from '../database/db';
import { Badge, ConfirmModal, PageHeader } from '../components/UI';
import { downloadJson } from '../services/format';
import { getSfxConfig, playSfx } from '../services/sfx';
import { useUI } from '../stores/ui';
import type { ImportPreview } from '../types';

export function SettingsPage() {
  const { notify, resetTimer } = useUI();
  const state = useLiveQuery(() => db.userState.get('local'), []);
  const coursesCount = useLiveQuery(() => db.courses.count(), []) ?? 0;
  const groupsCount = useLiveQuery(() => db.groups.count(), []) ?? 0;
  const lessonsCount = useLiveQuery(() => db.lessons.count(), []) ?? 0;
  const setsCount = useLiveQuery(() => db.exerciseSets.count(), []) ?? 0;
  const questionsCount = useLiveQuery(() => db.questions.count(), []) ?? 0;
  const notesCount = useLiveQuery(() => db.notes.count(), []) ?? 0;
  const bookmarksCount = useLiveQuery(() => db.bookmarks.count(), []) ?? 0;
  const attemptsCount = useLiveQuery(() => db.quizAttempts.count(), []) ?? 0;
  const eventsCount = useLiveQuery(() => db.studyEvents.count(), []) ?? 0;

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingRestore, setPendingRestore] = useState<{
    raw: unknown;
    preview: ImportPreview;
    fileName: string;
  } | null>(null);
  const [restoreMode, setRestoreMode] = useState<'merge' | 'replace-personal'>('merge');
  const [resetModalOpen, setResetModalOpen] = useState(false);

  const sfxEnabled = state?.sfxEnabled ?? true;
  const sfxVolume = state?.sfxVolume ?? 0.35;
  const reducedMotion = state?.reducedMotion ?? false;
  const dailyGoalLessons = state?.dailyGoalLessons ?? 2;
  const pomodoroMinutes = state?.pomodoroMinutes ?? 25;
  const sfxConfig = getSfxConfig();

  async function handleExportFull() {
    try {
      const backup = await exportFullBackup();
      downloadJson(backup, `learning-hub-full-backup-${new Date().toISOString().slice(0, 10)}.json`);
      playSfx('click');
      notify('Đã xuất bản sao lưu đầy đủ (bao gồm tiến độ, ghi chú, lịch học và kết quả quiz).', 'success');
    } catch {
      notify('Không thể xuất sao lưu.', 'error');
    }
  }

  async function handleExportSource() {
    try {
      const src = await exportAll();
      downloadJson(src, `learning-hub-source-v1-${new Date().toISOString().slice(0, 10)}.json`);
      playSfx('click');
      notify('Đã xuất dữ liệu nguồn học tập (schema v1).', 'success');
    } catch {
      notify('Không thể xuất dữ liệu nguồn.', 'error');
    }
  }

  async function handleFileSelected(file?: File) {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const preview = inspectBackupPayload(parsed);
      setPendingRestore({ raw: parsed, preview, fileName: file.name });
      setRestoreMode('merge');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể đọc file JSON.', 'error');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function confirmRestore() {
    if (!pendingRestore) return;
    try {
      if (pendingRestore.preview.backupType === 'source') {
        const res = await mergeImport(pendingRestore.raw);
        notify(
          `Đã hợp nhất ${res.courses} khóa học, ${res.groups} nhóm, ${res.lessons} bài học. Dữ liệu khác được giữ nguyên.`,
          'success',
        );
      } else {
        await restoreFullBackup(pendingRestore.raw, restoreMode);
        notify(
          restoreMode === 'merge'
            ? 'Đã khôi phục và hợp nhất bản sao lưu đầy đủ an toàn.'
            : 'Đã khôi phục dữ liệu cá nhân từ bản sao lưu (dữ liệu nguồn vẫn được hợp nhất an toàn).',
          'success',
        );
      }
      playSfx('complete');
      setPendingRestore(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Khôi phục thất bại.', 'error');
    }
  }

  async function handleResetProgress() {
    await resetUserProgress();
    setResetModalOpen(false);
    playSfx('click');
    notify('Đã đặt lại tiến độ cá nhân. Toàn bộ dữ liệu khóa học gốc vẫn được giữ nguyên.', 'success');
  }

  return (
    <div className="max-w-4xl">
      <PageHeader
        eyebrow="CẤU HÌNH HỆ THỐNG"
        title="Cài đặt & Sao lưu"
        desc="Quản lý trải nghiệm giao diện, âm thanh SFX, mục tiêu học tập và sao lưu/khôi phục dữ liệu cục bộ."
      />

      <div className="space-y-5">
        {/* Database Summary */}
        <section className="ocean-panel p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-100">
              <Database size={17} className="text-sky-300" />
              Trạng thái dữ liệu IndexedDB (Dexie)
            </h2>
            <Badge tone="teal">Local-first · Không dùng backend</Badge>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-3 md:grid-cols-5">
            <MiniStat label="Khóa học" value={coursesCount} />
            <MiniStat label="Nhóm" value={groupsCount} />
            <MiniStat label="Bài học" value={lessonsCount} />
            <MiniStat label="Bộ bài tập" value={setsCount} />
            <MiniStat label="Câu hỏi" value={questionsCount} />
            <MiniStat label="Ghi chú" value={notesCount} />
            <MiniStat label="Đã lưu" value={bookmarksCount} />
            <MiniStat label="Lượt Quiz" value={attemptsCount} />
            <MiniStat label="Lịch học" value={eventsCount} />
          </div>
        </section>

        {/* Backup & Restore */}
        <section className="ocean-panel p-5 sm:p-6">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-100">
            <ShieldCheck size={17} className="text-emerald-300" />
            Sao lưu & Khôi phục dữ liệu
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            Mọi bản nhập đều được kiểm tra schema và toàn vẹn tham chiếu trước khi ghi. Hợp nhất theo ID ổn định sẽ không bao giờ âm thầm xóa khóa học hiện có.
          </p>

          <div className="mt-4 flex flex-wrap gap-2.5">
            <button
              onClick={handleExportFull}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-400 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-sky-300"
            >
              <Download size={15} /> Sao lưu đầy đủ (JSON)
            </button>
            <button
              onClick={handleExportSource}
              className="inline-flex items-center gap-2 rounded-xl border border-sky-400/35 bg-sky-500/12 px-4 py-2.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/20"
            >
              <Download size={15} /> Xuất dữ liệu nguồn (v1)
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/12 px-4 py-2.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/20"
            >
              <Upload size={15} /> Nhập / Khôi phục JSON
            </button>
            <input
              ref={fileInputRef}
              hidden
              type="file"
              accept="application/json,.json"
              onChange={e => handleFileSelected(e.target.files?.[0])}
            />
          </div>
        </section>

        {/* Preferences & Study Goals */}
        <section className="ocean-panel divide-y divide-[var(--line)] p-5 sm:p-6">
          <div className="pb-4">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-100">
              <Sliders size={17} className="text-sky-300" />
              Giao diện & Mục tiêu học tập
            </h2>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 py-4">
            <div>
              <div className="text-sm font-semibold text-slate-100">Chế độ chuyển động</div>
              <div className="text-xs text-slate-400">
                Giảm hiệu ứng chuyển động khi cần sự tối giản hoặc thiết bị yếu.
              </div>
            </div>
            <button
              onClick={async () => {
                await updateUserPreferences({ reducedMotion: !reducedMotion });
                notify(!reducedMotion ? 'Đã bật giảm chuyển động.' : 'Đã chuyển về chế độ cân bằng.');
              }}
              className={`rounded-lg border px-3.5 py-2 text-xs font-semibold ${
                reducedMotion
                  ? 'border-cyan-400/45 bg-cyan-500/18 text-cyan-200'
                  : 'border-[var(--line)] bg-slate-900/60 text-slate-300'
              }`}
            >
              {reducedMotion ? 'Giảm chuyển động' : 'Cân bằng'}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 py-4">
            <div>
              <div className="text-sm font-semibold text-slate-100">Mục tiêu bài học mỗi ngày</div>
              <div className="text-xs text-slate-400">Hiển thị thanh tiến độ trên Tổng quan.</div>
            </div>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 5].map(n => (
                <button
                  key={n}
                  onClick={async () => {
                    await updateUserPreferences({ dailyGoalLessons: n });
                    notify(`Đã đặt mục tiêu ${n} bài/ngày.`);
                  }}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-bold ${
                    dailyGoalLessons === n
                      ? 'border-sky-400/50 bg-sky-500/20 text-cyan-200'
                      : 'border-[var(--line)] text-slate-400 hover:text-white'
                  }`}
                >
                  {n} bài
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 py-4">
            <div>
              <div className="text-sm font-semibold text-slate-100">Thời lượng Pomodoro mặc định</div>
              <div className="text-xs text-slate-400">Áp dụng cho đồng hồ trong Study Room & Focus Mode.</div>
            </div>
            <div className="flex items-center gap-2">
              {[15, 25, 45, 60].map(mins => (
                <button
                  key={mins}
                  onClick={async () => {
                    await updateUserPreferences({ pomodoroMinutes: mins });
                    resetTimer(mins);
                    notify(`Đã đặt đồng hồ mặc định ${mins} phút.`);
                  }}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-bold ${
                    pomodoroMinutes === mins
                      ? 'border-sky-400/50 bg-sky-500/20 text-cyan-200'
                      : 'border-[var(--line)] text-slate-400 hover:text-white'
                  }`}
                >
                  {mins}p
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* SFX Module */}
        <section className="ocean-panel p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-100">
                {sfxEnabled ? (
                  <Volume2 size={17} className="text-sky-300" />
                ) : (
                  <VolumeX size={17} className="text-slate-500" />
                )}
                Âm thanh hiệu ứng (SFX)
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Module SFX tách riêng để bảo toàn khả năng cắm lại các file âm thanh cũ ({sfxConfig.registeredLegacyEvents.length} file gốc đã đăng ký). Khi chưa có file âm thanh gốc trong bản khôi phục, hệ thống dùng Web Audio tổng hợp nhẹ nhàng.
              </p>
            </div>
            <button
              onClick={async () => {
                const next = !sfxEnabled;
                await updateUserPreferences({ sfxEnabled: next });
                if (next) playSfx('click');
                notify(next ? 'Đã bật âm thanh SFX.' : 'Đã tắt âm thanh SFX.');
              }}
              className={`rounded-lg border px-3.5 py-2 text-xs font-bold ${
                sfxEnabled
                  ? 'border-emerald-400/45 bg-emerald-500/18 text-emerald-200'
                  : 'border-[var(--line)] bg-slate-900/60 text-slate-400'
              }`}
            >
              {sfxEnabled ? 'Đang bật' : 'Đang tắt'}
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-3 text-xs text-slate-300">
              <span>Âm lượng</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={sfxVolume}
                onChange={e => updateUserPreferences({ sfxVolume: Number(e.target.value) })}
                className="accent-sky-400"
              />
              <span className="w-9 font-mono text-sky-300">{Math.round(sfxVolume * 100)}%</span>
            </label>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['complete', 'Hoàn thành'],
                  ['correct', 'Đúng'],
                  ['levelUp', 'Lên cấp'],
                  ['timerDone', 'Hết giờ'],
                ] as const
              ).map(([ev, label]) => (
                <button
                  key={ev}
                  disabled={!sfxEnabled}
                  onClick={() => playSfx(ev)}
                  className="rounded-lg border border-[var(--line)] bg-slate-900/60 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-sky-400/40 disabled:opacity-40"
                >
                  Thử: {label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Danger Zone */}
        <section className="ocean-panel border-rose-400/20 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-rose-200">
                <RotateCcw size={17} />
                Đặt lại tiến độ cá nhân
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Xóa ghi chú, bookmark, lịch học, lịch sử quiz và XP. Toàn bộ 3 khóa học, 27 nhóm, 30 bài học, 38 bộ bài tập và 273 câu hỏi gốc luôn được giữ nguyên.
              </p>
            </div>
            <button
              onClick={() => setResetModalOpen(true)}
              className="rounded-xl border border-rose-400/40 bg-rose-500/12 px-4 py-2.5 text-xs font-bold text-rose-200 hover:bg-rose-500/22"
            >
              Đặt lại tiến độ
            </button>
          </div>
        </section>
      </div>

      {/* Restore Preview Modal */}
      {pendingRestore && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => setPendingRestore(null)}
        >
          <div
            className="ocean-panel w-full max-w-lg p-6 shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            <h2 className="text-base font-bold text-slate-100">Xác nhận nhập dữ liệu</h2>
            <p className="mt-1 text-xs text-slate-400">
              File: <code className="text-sky-300">{pendingRestore.fileName}</code> · Loại:{' '}
              <strong className="text-slate-200">
                {pendingRestore.preview.backupType === 'full'
                  ? 'Bản sao lưu đầy đủ'
                  : 'Dữ liệu nguồn schema v1'}
              </strong>
            </p>
            <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
              <MiniStat label="Khóa học" value={pendingRestore.preview.counts.courses} />
              <MiniStat label="Nhóm" value={pendingRestore.preview.counts.groups} />
              <MiniStat label="Bài học" value={pendingRestore.preview.counts.lessons} />
              <MiniStat label="Bộ bài tập" value={pendingRestore.preview.counts.exerciseSets} />
              <MiniStat label="Câu hỏi" value={pendingRestore.preview.counts.questions} />
              {pendingRestore.preview.backupType === 'full' && (
                <>
                  <MiniStat label="Ghi chú" value={pendingRestore.preview.counts.notes} />
                  <MiniStat label="Đã lưu" value={pendingRestore.preview.counts.bookmarks} />
                  <MiniStat label="Lượt Quiz" value={pendingRestore.preview.counts.quizAttempts} />
                  <MiniStat label="Lịch học" value={pendingRestore.preview.counts.studyEvents} />
                </>
              )}
            </div>

            {pendingRestore.preview.backupType === 'full' && (
              <div className="mt-4 space-y-2 text-xs">
                <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-[var(--line)] bg-slate-900/50 p-3">
                  <input
                    type="radio"
                    name="restore-mode"
                    checked={restoreMode === 'merge'}
                    onChange={() => setRestoreMode('merge')}
                    className="mt-0.5 accent-sky-400"
                  />
                  <span>
                    <strong className="block text-slate-100">Hợp nhất an toàn (khuyên dùng)</strong>
                    <span className="text-slate-400">
                      Gộp theo ID, giữ nguyên mọi ghi chú/lịch/khóa học không có trong file sao lưu.
                    </span>
                  </span>
                </label>
                <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-amber-400/25 bg-amber-500/5 p-3">
                  <input
                    type="radio"
                    name="restore-mode"
                    checked={restoreMode === 'replace-personal'}
                    onChange={() => setRestoreMode('replace-personal')}
                    className="mt-0.5 accent-amber-400"
                  />
                  <span>
                    <strong className="block text-amber-100">Thay thế dữ liệu cá nhân</strong>
                    <span className="text-slate-400">
                      Ghi đè ghi chú, bookmark, lịch học và kết quả quiz bằng bản sao lưu. Dữ liệu khóa học nguồn vẫn được hợp nhất an toàn.
                    </span>
                  </span>
                </label>
              </div>
            )}

            <div className="mt-6 flex justify-end gap-2">
              <button
                onClick={() => setPendingRestore(null)}
                className="rounded-lg border border-slate-600/50 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
              >
                Hủy
              </button>
              <button
                onClick={confirmRestore}
                className="rounded-lg bg-sky-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-sky-300"
              >
                Tiến hành khôi phục
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={resetModalOpen}
        title="Xác nhận đặt lại tiến độ?"
        message="Tất cả ghi chú, bookmarks, lịch học, kết quả quiz, XP và chuỗi ngày sẽ bị xóa. Bạn nên xuất bản sao lưu JSON trước khi tiếp tục. Dữ liệu 3 khóa học gốc không bị xóa."
        confirmLabel="Đặt lại tiến độ"
        danger
        onConfirm={handleResetProgress}
        onCancel={() => setResetModalOpen(false)}
      />
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-[var(--line)] bg-slate-900/50 px-3 py-2.5">
      <div className="text-[10px] uppercase tracking-wider text-slate-400">{label}</div>
      <div className="mt-0.5 text-base font-extrabold text-slate-100">{value}</div>
    </div>
  );
}
