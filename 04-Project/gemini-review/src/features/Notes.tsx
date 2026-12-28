import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Eye,
  NotebookPen,
  Pencil,
  Plus,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import { db, recordActivity } from '../database/db';
import { Markdown } from '../components/Markdown';
import { Badge, ConfirmModal, EmptyState, PageHeader } from '../components/UI';
import { formatDateTimeVi, matchesQuery, slugNoteTitle } from '../services/format';
import { playSfx } from '../services/sfx';
import { useUI } from '../stores/ui';
import type { Note } from '../types';

export function Notes() {
  const { notify } = useUI();
  const notes = useLiveQuery(() => db.notes.toArray(), []) || [];
  const courses = useLiveQuery(() => db.courses.toArray(), []) || [];
  const lessons = useLiveQuery(() => db.lessons.toArray(), []) || [];

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [courseId, setCourseId] = useState('');
  const [previewMode, setPreviewMode] = useState(false);

  const [query, setQuery] = useState('');
  const [courseFilter, setCourseFilter] = useState('all');
  const [deleteTarget, setDeleteTarget] = useState<Note | null>(null);

  const filteredNotes = useMemo(() => {
    return [...notes]
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .filter(n => {
        if (courseFilter !== 'all') {
          const linkedLesson = lessons.find(l => l.id === n.targetId);
          const nCourse = n.courseId || linkedLesson?.courseId || '';
          if (courseFilter === 'quick') {
            if (nCourse) return false;
          } else if (nCourse !== courseFilter) {
            return false;
          }
        }
        return matchesQuery(`${slugNoteTitle(n)} ${n.body}`, query);
      });
  }, [notes, lessons, courseFilter, query]);

  function startNew() {
    setEditingId(null);
    setTitle('');
    setBody('');
    setCourseId('');
    setPreviewMode(false);
  }

  function startEdit(note: Note) {
    setEditingId(note.id);
    setTitle(slugNoteTitle(note));
    setBody(note.body);
    const linkedLesson = lessons.find(l => l.id === note.targetId);
    setCourseId(note.courseId || linkedLesson?.courseId || '');
    setPreviewMode(false);
  }

  async function saveNote() {
    if (!body.trim()) {
      notify('Vui lòng nhập nội dung ghi chú.', 'warning');
      return;
    }
    const now = new Date().toISOString();
    const isNew = !editingId;
    const id = editingId || `note:quick-${Date.now()}`;
    const existing = editingId ? notes.find(n => n.id === editingId) : undefined;

    await db.notes.put({
      id,
      targetId: existing?.targetId || 'quick',
      courseId: courseId || undefined,
      title: title.trim() || slugNoteTitle({ body }),
      body: body.trim(),
      updatedAt: now,
      createdAt: existing?.createdAt || now,
    });

    if (isNew) {
      await recordActivity({ type: 'note', refId: id, xpDelta: 2 });
      playSfx('click');
      notify('Đã lưu ghi chú mới · +2 XP', 'success');
    } else {
      playSfx('click');
      notify('Đã cập nhật ghi chú.', 'success');
    }
    startNew();
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    await db.notes.delete(deleteTarget.id);
    if (editingId === deleteTarget.id) startNew();
    setDeleteTarget(null);
    notify('Đã xóa ghi chú.');
  }

  return (
    <div>
      <PageHeader
        eyebrow="TRI THỨC CÁ NHÂN"
        title="Ghi chú"
        desc="Lưu công thức, ý tưởng và tổng hợp kiến thức với hỗ trợ Markdown & KaTeX trực tiếp trên thiết bị."
        action={<Badge tone="ocean">{notes.length} ghi chú</Badge>}
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        {/* Editor */}
        <div className="ocean-panel h-fit p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-100">
              {editingId ? <Pencil size={16} className="text-sky-300" /> : <Plus size={16} className="text-sky-300" />}
              {editingId ? 'Chỉnh sửa ghi chú' : 'Tạo ghi chú mới'}
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setPreviewMode(v => !v)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${
                  previewMode
                    ? 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200'
                    : 'border-[var(--line)] text-slate-300 hover:border-sky-400/40'
                }`}
              >
                <Eye size={13} /> {previewMode ? 'Soạn thảo' : 'Xem trước'}
              </button>
              {editingId && (
                <button
                  onClick={startNew}
                  className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-[11px] text-slate-300 hover:text-white"
                >
                  Hủy
                </button>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <input
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="Tiêu đề ghi chú..."
              className="w-full rounded-xl border border-[var(--line)] bg-[#07111d] px-3.5 py-2.5 text-sm text-slate-100 outline-none focus:border-sky-400/50"
            />
            <select
              value={courseId}
              onChange={e => setCourseId(e.target.value)}
              className="w-full rounded-xl border border-[var(--line)] bg-[#07111d] px-3.5 py-2.5 text-xs text-slate-200 outline-none focus:border-sky-400/50"
            >
              <option value="">Ghi chú chung (không gắn môn)</option>
              {courses.map(c => (
                <option key={c.id} value={c.id}>
                  Gắn với: {c.name}
                </option>
              ))}
            </select>

            {previewMode ? (
              <div className="min-h-[220px] rounded-xl border border-[var(--line)] bg-[#07111d] p-4">
                <Markdown>{body || '*Chưa có nội dung xem trước.*'}</Markdown>
              </div>
            ) : (
              <textarea
                value={body}
                onChange={e => setBody(e.target.value)}
                rows={10}
                placeholder="Viết ghi chú bằng Markdown. Ví dụ: $E(X) = \sum x_i p_i$..."
                className="w-full rounded-xl border border-[var(--line)] bg-[#07111d] p-3.5 text-sm leading-relaxed text-slate-100 outline-none focus:border-sky-400/50"
              />
            )}

            <button
              onClick={saveNote}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-400 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-sky-300"
            >
              <Save size={15} /> {editingId ? 'Lưu thay đổi' : 'Lưu ghi chú (+2 XP)'}
            </button>
          </div>
        </div>

        {/* Notes list */}
        <div className="ocean-panel flex flex-col p-5">
          <div className="mb-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="flex h-10 flex-1 items-center gap-2 rounded-xl border border-[var(--line)] bg-[#07111d] px-3 text-slate-400">
              <Search size={15} />
              <input
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Tìm ghi chú..."
                className="w-full bg-transparent text-xs text-slate-100 outline-none placeholder:text-slate-500"
              />
            </div>
            <select
              value={courseFilter}
              onChange={e => setCourseFilter(e.target.value)}
              className="h-10 rounded-xl border border-[var(--line)] bg-[#07111d] px-3 text-xs text-slate-200 outline-none"
            >
              <option value="all">Tất cả</option>
              <option value="quick">Ghi chú chung</option>
              {courses.map(c => (
                <option key={c.id} value={c.id}>
                  {c.shortName}
                </option>
              ))}
            </select>
          </div>

          {filteredNotes.length === 0 ? (
            <EmptyState
              icon={<NotebookPen size={22} />}
              title="Chưa có ghi chú phù hợp"
              desc="Hãy tạo ghi chú đầu tiên ở khung bên cạnh hoặc ghi chú trực tiếp trong Phòng học."
            />
          ) : (
            <div className="space-y-3">
              {filteredNotes.map(n => {
                const lesson = lessons.find(l => l.id === n.targetId);
                const course = courses.find(c => c.id === (n.courseId || lesson?.courseId));
                const isSelected = editingId === n.id;
                return (
                  <div
                    key={n.id}
                    className={`rounded-xl border p-4 transition ${
                      isSelected
                        ? 'border-sky-400/50 bg-sky-500/10'
                        : 'border-[var(--line)] bg-slate-900/45 hover:border-sky-400/25'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="truncate text-sm font-bold text-slate-100">
                            {slugNoteTitle(n)}
                          </h3>
                          {course && <Badge tone="ocean">{course.shortName}</Badge>}
                        </div>
                        <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-slate-400">
                          {n.body}
                        </p>
                        <div className="mt-2.5 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                          <span>Cập nhật: {formatDateTimeVi(n.updatedAt)}</span>
                          {lesson && (
                            <Link
                              to={`/courses/${lesson.courseId}/lessons/${lesson.id}`}
                              className="text-sky-300 hover:underline"
                            >
                              Mở bài: {lesson.title}
                            </Link>
                          )}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          onClick={() => startEdit(n)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-sky-500/15 hover:text-sky-200"
                          title="Chỉnh sửa"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(n)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                          title="Xóa ghi chú"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        open={!!deleteTarget}
        title="Xóa ghi chú?"
        message={`Bạn có chắc muốn xóa ghi chú "${deleteTarget ? slugNoteTitle(deleteTarget) : ''}"? Thao tác này không thể hoàn tác.`}
        confirmLabel="Xóa ghi chú"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
