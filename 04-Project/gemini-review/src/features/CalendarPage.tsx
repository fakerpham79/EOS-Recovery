import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Plus,
  Trash2,
} from 'lucide-react';
import { db, recordActivity } from '../database/db';
import { Badge, EmptyState, PageHeader } from '../components/UI';
import { formatDateVi, toLocalDateKey } from '../services/format';
import { playSfx } from '../services/sfx';
import { useUI } from '../stores/ui';
import type { StudyEvent, StudyEventType } from '../types';

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

const EVENT_TYPE_META: Record<StudyEventType, { label: string; tone: 'ocean' | 'rpg' | 'amber' | 'rose' }> = {
  study: { label: 'Học bài', tone: 'ocean' },
  quiz: { label: 'Luyện quiz', tone: 'rpg' },
  review: { label: 'Ôn tập', tone: 'amber' },
  deadline: { label: 'Hạn chót', tone: 'rose' },
};

export function CalendarPage() {
  const { notify } = useUI();
  const events = useLiveQuery(() => db.studyEvents.toArray(), []) || [];
  const courses = useLiveQuery(() => db.courses.toArray(), []) || [];

  const todayKey = toLocalDateKey();
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState(todayKey);

  // Form state
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('19:30');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [type, setType] = useState<StudyEventType>('study');
  const [courseId, setCourseId] = useState('');
  const [notes, setNotes] = useState('');

  const year = cursor.getFullYear();
  const month = cursor.getMonth();

  const calendarCells = useMemo(() => {
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    // Monday-first index (0..6)
    const startOffset = (firstDay.getDay() + 6) % 7;
    const cells: { key: string; day: number; inMonth: boolean }[] = [];

    const prevMonthDays = new Date(year, month, 0).getDate();
    for (let i = startOffset - 1; i >= 0; i--) {
      const d = new Date(year, month - 1, prevMonthDays - i);
      cells.push({ key: toLocalDateKey(d), day: d.getDate(), inMonth: false });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day);
      cells.push({ key: toLocalDateKey(d), day, inMonth: true });
    }
    while (cells.length % 7 !== 0) {
      const extra = cells.length - (startOffset + daysInMonth) + 1;
      const d = new Date(year, month + 1, extra);
      cells.push({ key: toLocalDateKey(d), day: d.getDate(), inMonth: false });
    }
    return cells;
  }, [year, month]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, StudyEvent[]>();
    for (const ev of events) {
      const list = map.get(ev.date) || [];
      list.push(ev);
      map.set(ev.date, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => (a.time || '').localeCompare(b.time || ''));
    }
    return map;
  }, [events]);

  const dayEvents = eventsByDate.get(selectedDate) || [];
  const upcoming = useMemo(
    () =>
      events
        .filter(e => !e.completed && e.date >= todayKey)
        .sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''))
        .slice(0, 6),
    [events, todayKey],
  );

  async function addEvent(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      notify('Vui lòng nhập tiêu đề lịch học.', 'warning');
      return;
    }
    const ev: StudyEvent = {
      id: `ev:${Date.now()}:${Math.random().toString(36).slice(2, 6)}`,
      title: title.trim(),
      date: selectedDate,
      time: time || undefined,
      durationMinutes: Number(durationMinutes) || 30,
      courseId: courseId || undefined,
      type,
      notes: notes.trim() || undefined,
      completed: false,
      createdAt: new Date().toISOString(),
    };
    await db.studyEvents.put(ev);
    setTitle('');
    setNotes('');
    playSfx('click');
    notify('Đã thêm sự kiện vào lịch học.', 'success');
  }

  async function toggleDone(ev: StudyEvent) {
    const nextDone = !ev.completed;
    await db.studyEvents.put({ ...ev, completed: nextDone });
    if (nextDone) {
      await recordActivity({
        type: 'event',
        refId: ev.id,
        minutes: ev.durationMinutes || 20,
        xpDelta: 5,
      });
      playSfx('complete');
      notify('Đã hoàn thành lịch học · +5 XP', 'success');
    } else {
      playSfx('click');
    }
  }

  async function removeEvent(id: string) {
    await db.studyEvents.delete(id);
    notify('Đã xóa sự kiện.');
  }

  return (
    <div>
      <PageHeader
        eyebrow="LẬP KẾ HOẠCH HỌC TẬP"
        title="Lịch học"
        desc="Lên lịch buổi học, ôn tập và hạn chót. Toàn bộ dữ liệu lịch được lưu cục bộ trong IndexedDB."
        action={<Badge tone="ocean">{events.length} sự kiện</Badge>}
      />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        {/* Monthly Calendar Grid */}
        <div className="ocean-panel p-4 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold capitalize text-slate-100">
              Tháng {month + 1}, {year}
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setCursor(new Date(year, month - 1, 1))}
                className="rounded-lg border border-[var(--line)] p-2 text-slate-300 hover:border-sky-400/40 hover:text-white"
                aria-label="Tháng trước"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                onClick={() => {
                  const d = new Date();
                  setCursor(new Date(d.getFullYear(), d.getMonth(), 1));
                  setSelectedDate(todayKey);
                }}
                className="rounded-lg border border-[var(--line)] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-sky-400/40"
              >
                Hôm nay
              </button>
              <button
                onClick={() => setCursor(new Date(year, month + 1, 1))}
                className="rounded-lg border border-[var(--line)] p-2 text-slate-300 hover:border-sky-400/40 hover:text-white"
                aria-label="Tháng sau"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold text-slate-400">
            {WEEKDAYS.map(w => (
              <div key={w} className="py-1.5">
                {w}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {calendarCells.map(cell => {
              const list = eventsByDate.get(cell.key) || [];
              const isToday = cell.key === todayKey;
              const isSelected = cell.key === selectedDate;
              return (
                <button
                  key={cell.key}
                  onClick={() => setSelectedDate(cell.key)}
                  className={`flex min-h-[64px] flex-col items-start rounded-xl border p-2 text-left transition sm:min-h-[76px] ${
                    isSelected
                      ? 'border-sky-400/70 bg-sky-500/18 text-white'
                      : isToday
                        ? 'border-cyan-400/35 bg-cyan-500/8 text-cyan-100'
                        : cell.inMonth
                          ? 'border-[var(--line)] bg-slate-900/40 text-slate-200 hover:border-sky-400/35'
                          : 'border-transparent bg-transparent text-slate-600'
                  }`}
                >
                  <span className={`text-xs font-bold ${isToday ? 'text-cyan-300' : ''}`}>
                    {cell.day}
                  </span>
                  {list.length > 0 && (
                    <div className="mt-auto flex flex-wrap gap-1 pt-1">
                      {list.slice(0, 3).map(ev => (
                        <span
                          key={ev.id}
                          className={`h-1.5 w-1.5 rounded-full ${
                            ev.completed
                              ? 'bg-emerald-400'
                              : ev.type === 'quiz'
                                ? 'bg-violet-400'
                                : ev.type === 'deadline'
                                  ? 'bg-rose-400'
                                  : ev.type === 'review'
                                    ? 'bg-amber-400'
                                    : 'bg-sky-400'
                          }`}
                        />
                      ))}
                      {list.length > 3 && (
                        <span className="text-[9px] text-slate-400">+{list.length - 3}</span>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Day + Add Event */}
        <div className="space-y-5">
          <div className="ocean-panel p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-100">
                <CalendarDays size={17} className="text-sky-300" />
                Ngày {formatDateVi(selectedDate)}
              </h2>
              <Badge tone="ocean">{dayEvents.length} mục</Badge>
            </div>

            {dayEvents.length === 0 ? (
              <p className="py-3 text-xs text-slate-400">
                Chưa có lịch học nào trong ngày này. Thêm kế hoạch mới ở biểu mẫu bên dưới.
              </p>
            ) : (
              <div className="mb-4 space-y-2">
                {dayEvents.map(ev => (
                  <div
                    key={ev.id}
                    className={`flex items-start gap-2.5 rounded-xl border p-3 ${
                      ev.completed
                        ? 'border-emerald-400/20 bg-emerald-500/5 opacity-80'
                        : 'border-[var(--line)] bg-slate-900/45'
                    }`}
                  >
                    <button
                      onClick={() => toggleDone(ev)}
                      className={`mt-0.5 shrink-0 ${
                        ev.completed ? 'text-emerald-400' : 'text-slate-500 hover:text-sky-300'
                      }`}
                      title={ev.completed ? 'Đánh dấu chưa xong' : 'Hoàn thành (+5 XP)'}
                    >
                      {ev.completed ? <CheckCircle2 size={17} /> : <Circle size={17} />}
                    </button>
                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-xs font-bold ${
                          ev.completed ? 'text-slate-400 line-through' : 'text-slate-100'
                        }`}
                      >
                        {ev.title}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400">
                        <Badge tone={EVENT_TYPE_META[ev.type].tone} className="py-0 text-[10px]">
                          {EVENT_TYPE_META[ev.type].label}
                        </Badge>
                        {ev.time && <span>{ev.time}</span>}
                        {ev.durationMinutes && <span>· {ev.durationMinutes}p</span>}
                        {ev.courseId && (
                          <span>· {courses.find(c => c.id === ev.courseId)?.shortName}</span>
                        )}
                      </div>
                      {ev.notes && <p className="mt-1 text-[11px] text-slate-400">{ev.notes}</p>}
                    </div>
                    <button
                      onClick={() => removeEvent(ev.id)}
                      className="rounded-lg p-1 text-slate-500 hover:bg-rose-500/15 hover:text-rose-300"
                      title="Xóa sự kiện"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={addEvent} className="space-y-2.5 border-t border-[var(--line)] pt-4">
              <div className="text-xs font-bold text-sky-200">Thêm sự kiện mới</div>
              <input
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="VD: Ôn Nhóm 1 XSTK, Luyện Quiz..."
                className="w-full rounded-xl border border-[var(--line)] bg-[#07111d] px-3 py-2 text-xs text-slate-100 outline-none focus:border-sky-400/50"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="time"
                  value={time}
                  onChange={e => setTime(e.target.value)}
                  className="rounded-xl border border-[var(--line)] bg-[#07111d] px-3 py-2 text-xs text-slate-100 outline-none"
                />
                <input
                  type="number"
                  min={5}
                  max={360}
                  value={durationMinutes}
                  onChange={e => setDurationMinutes(Number(e.target.value))}
                  placeholder="Phút"
                  className="rounded-xl border border-[var(--line)] bg-[#07111d] px-3 py-2 text-xs text-slate-100 outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={type}
                  onChange={e => setType(e.target.value as StudyEventType)}
                  className="rounded-xl border border-[var(--line)] bg-[#07111d] px-3 py-2 text-xs text-slate-200 outline-none"
                >
                  <option value="study">Học bài</option>
                  <option value="quiz">Luyện quiz</option>
                  <option value="review">Ôn tập</option>
                  <option value="deadline">Hạn chót</option>
                </select>
                <select
                  value={courseId}
                  onChange={e => setCourseId(e.target.value)}
                  className="rounded-xl border border-[var(--line)] bg-[#07111d] px-3 py-2 text-xs text-slate-200 outline-none"
                >
                  <option value="">Không gắn môn</option>
                  {courses.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.shortName}
                    </option>
                  ))}
                </select>
              </div>
              <input
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="Ghi chú ngắn (tùy chọn)"
                className="w-full rounded-xl border border-[var(--line)] bg-[#07111d] px-3 py-2 text-xs text-slate-100 outline-none focus:border-sky-400/50"
              />
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-sky-400 py-2.5 text-xs font-bold text-slate-950 hover:bg-sky-300"
              >
                <Plus size={15} /> Thêm vào ngày {formatDateVi(selectedDate)}
              </button>
            </form>
          </div>

          <div className="ocean-panel p-5">
            <h3 className="mb-3 text-sm font-bold text-slate-100">Sắp tới (chưa hoàn thành)</h3>
            {upcoming.length === 0 ? (
              <EmptyState
                icon={<CalendarDays size={20} />}
                title="Không có lịch sắp tới"
                desc="Tạo kế hoạch để giữ nhịp học tập đều đặn."
              />
            ) : (
              <div className="space-y-2">
                {upcoming.map(ev => (
                  <button
                    key={ev.id}
                    onClick={() => setSelectedDate(ev.date)}
                    className="flex w-full items-center justify-between gap-2 rounded-lg border border-[var(--line)] bg-slate-900/40 px-3 py-2 text-left text-xs hover:border-sky-400/35"
                  >
                    <span className="truncate font-medium text-slate-200">{ev.title}</span>
                    <span className="shrink-0 text-[11px] text-sky-300">{formatDateVi(ev.date)}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
