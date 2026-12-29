import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  ChevronRight,
  Clock,
  Focus,
  GraduationCap,
  Layers3,
  ListTree,
  NotebookPen,
  Pause,
  Play,
  RotateCcw,
  Save,
  Swords,
} from 'lucide-react';
import {
  db,
  saveLastStudied,
  toggleBookmarkItem,
  toggleLessonComplete,
} from '../database/db';
import { Markdown, extractHeadings } from '../components/Markdown';
import { Badge, EmptyState, PageHeader, ProgressBar } from '../components/UI';
import { estimateReadingMinutes, formatTimer } from '../services/format';
import { playSfx } from '../services/sfx';
import { useUI } from '../stores/ui';

/**
 * Study Room hub (/study) — entry point to continue studying, switch between courses/groups,
 * and manage the Pomodoro study timer.
 */
export function StudyRoom() {
  const { setFocus, setFocusLabel, timerRunning, timerRemaining, timerTotal, setTimerState, resetTimer } =
    useUI();
  const courses = useLiveQuery(() => db.courses.toArray(), []) || [];
  const groups = useLiveQuery(() => db.groups.toArray(), []) || [];
  const lessons = useLiveQuery(() => db.lessons.toArray(), []) || [];
  const state = useLiveQuery(() => db.userState.get('local'), []);

  const completedIds = useMemo(() => new Set(state?.completedLessonIds || []), [state]);

  const activeLesson = useMemo(() => {
    if (state?.lastLessonId) {
      const found = lessons.find(l => l.id === state.lastLessonId);
      if (found) return found;
    }
    return lessons.find(l => !completedIds.has(l.id)) || lessons[0];
  }, [lessons, state?.lastLessonId, completedIds]);

  const activeCourse = courses.find(c => c.id === activeLesson?.courseId);

  return (
    <div>
      <PageHeader
        eyebrow="PHÒNG HỌC TẬP TRUNG"
        title="Study Room"
        desc="Chọn bài học để đọc kèm công thức KaTeX, ghi chú trực tiếp, mục lục và đồng hồ Pomodoro."
        action={
          <button
            onClick={() => {
              setFocusLabel(activeLesson ? activeLesson.title : 'Phiên học tập trung');
              setFocus(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-sky-400 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-sky-300"
          >
            <Focus size={15} /> Chế độ Tập trung
          </button>
        }
      />

      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        {/* Resume Card */}
        <div className="ocean-panel p-5 sm:p-6 lg:col-span-2">
          <div className="text-[10px] font-bold uppercase tracking-[0.15em] text-sky-300">
            Phiên học đang mở
          </div>
          {activeLesson ? (
            <div className="mt-3 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-cyan-300">{activeCourse?.name}</div>
                <h2 className="mt-1 text-xl font-bold text-slate-50">{activeLesson.title}</h2>
                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <Clock size={13} /> ~{estimateReadingMinutes(activeLesson.rawMarkdown)} phút đọc
                  </span>
                  <Badge tone={completedIds.has(activeLesson.id) ? 'teal' : 'ocean'}>
                    {completedIds.has(activeLesson.id) ? 'Đã hoàn thành' : 'Đang học'}
                  </Badge>
                </div>
              </div>
              <Link
                to={`/courses/${activeLesson.courseId}/lessons/${activeLesson.id}${
                  state?.lastGroupId ? `?group=${state.lastGroupId}` : ''
                }`}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-sky-400 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-sky-300"
              >
                <GraduationCap size={17} /> Vào đọc bài
              </Link>
            </div>
          ) : (
            <p className="mt-2 text-xs text-slate-400">Chưa có bài học nào.</p>
          )}
        </div>

        {/* Pomodoro Timer */}
        <div className="ocean-panel p-5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-cyan-300">
              Đồng hồ Pomodoro
            </span>
            <Badge tone={timerRunning ? 'teal' : 'slate'}>
              {timerRunning ? 'Đang chạy' : 'Tạm dừng'}
            </Badge>
          </div>
          <div className="my-3 text-center font-mono text-4xl font-extrabold text-slate-50">
            {formatTimer(timerRemaining)}
          </div>
          <div className="mb-3 flex justify-center gap-1.5">
            {[15, 25, 45].map(m => (
              <button
                key={m}
                onClick={() => resetTimer(m)}
                className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold ${
                  Math.round(timerTotal / 60) === m
                    ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200'
                    : 'border-slate-700 text-slate-400 hover:text-slate-200'
                }`}
              >
                {m}p
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setTimerState({ timerRunning: !timerRunning })}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-cyan-400 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-300"
            >
              {timerRunning ? <Pause size={14} /> : <Play size={14} />}
              {timerRunning ? 'Tạm dừng' : 'Bắt đầu'}
            </button>
            <button
              onClick={() => resetTimer()}
              className="inline-flex items-center justify-center rounded-lg border border-slate-700 px-3 py-2 text-slate-300 hover:border-sky-400/40 hover:text-white"
              title="Đặt lại đồng hồ"
            >
              <RotateCcw size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Browse by Course > Group > Lessons */}
      <div className="grid gap-4 lg:grid-cols-3">
        {courses.map(course => {
          const cGroups = groups.filter(g => g.courseId === course.id);
          const order = new Map(course.groupIds.map((id, i) => [id, i]));
          const sortedGroups = [...cGroups].sort((a, b) => (order.get(a.id) ?? 999) - (order.get(b.id) ?? 999));
          const cLessons = lessons.filter(l => l.courseId === course.id);
          const cDone = cLessons.filter(l => completedIds.has(l.id)).length;
          return (
            <div key={course.id} className="ocean-panel flex flex-col p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                    {course.shortName}
                  </div>
                  <h3 className="mt-0.5 text-base font-bold text-slate-100">{course.name}</h3>
                </div>
                <Badge tone="ocean">
                  {cDone}/{cLessons.length}
                </Badge>
              </div>
              <ProgressBar
                value={cLessons.length ? (cDone / cLessons.length) * 100 : 0}
                className="my-3"
              />
              <div className="flex-1 space-y-2 overflow-y-auto pr-1">
                {sortedGroups.map(g => {
                  const firstLessonId = g.lessonIds[0];
                  return (
                    <Link
                      key={g.id}
                      to={
                        firstLessonId
                          ? `/courses/${course.id}/lessons/${firstLessonId}?group=${g.id}`
                          : `/courses/${course.id}?group=${g.id}`
                      }
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-700/40 bg-slate-900/45 px-3 py-2 text-xs transition hover:border-sky-400/35 hover:bg-sky-500/8"
                    >
                      <span className="truncate font-medium text-slate-200">{g.title}</span>
                      <span className="shrink-0 text-[10px] text-slate-400">
                        {g.lessonIds.length} bài
                      </span>
                    </Link>
                  );
                })}
              </div>
              <Link
                to={`/courses/${course.id}`}
                className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-lg border border-sky-400/30 bg-sky-500/10 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/20"
              >
                <Layers3 size={14} /> Xem toàn bộ nhóm
              </Link>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Lesson Reader / Active Study Room (/courses/:courseId/lessons/:lessonId)
 */
export function LessonPage() {
  const { courseId, lessonId } = useParams();
  const [params] = useSearchParams();
  const activeGroupParam = params.get('group');
  const { notify, setFocus, setFocusLabel } = useUI();

  const course = useLiveQuery(() => db.courses.get(courseId!), [courseId]);
  const lesson = useLiveQuery(() => db.lessons.get(lessonId!), [lessonId]);
  const allGroups = useLiveQuery(() => db.groups.where('courseId').equals(courseId!).toArray(), [courseId]) || [];
  const allLessons = useLiveQuery(() => db.lessons.where('courseId').equals(courseId!).toArray(), [courseId]) || [];
  const exerciseSets = useLiveQuery(() => db.exerciseSets.where('courseId').equals(courseId!).toArray(), [courseId]) || [];
  const bookmark = useLiveQuery(() => db.bookmarks.get(`lesson:${lessonId}`), [lessonId]);
  const state = useLiveQuery(() => db.userState.get('local'), []);

  const [noteBody, setNoteBody] = useState('');
  const [noteTitle, setNoteTitle] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [outlineTab, setOutlineTab] = useState<'course' | 'toc'>('course');

  const orderedGroups = useMemo(() => {
    if (!course) return allGroups;
    const order = new Map(course.groupIds.map((id, i) => [id, i]));
    return [...allGroups].sort((a, b) => (order.get(a.id) ?? 999) - (order.get(b.id) ?? 999));
  }, [course, allGroups]);

  const lessonMap = useMemo(() => new Map(allLessons.map(l => [l.id, l])), [allLessons]);
  const completedIds = useMemo(() => new Set(state?.completedLessonIds || []), [state]);
  const isDone = !!(lessonId && completedIds.has(lessonId));
  const isSaved = !!bookmark;

  const activeGroup = useMemo(() => {
    if (activeGroupParam) {
      const exact = orderedGroups.find(g => g.id === activeGroupParam);
      if (exact) return exact;
    }
    return orderedGroups.find(g => g.lessonIds.includes(lessonId || ''));
  }, [orderedGroups, activeGroupParam, lessonId]);

  const relatedSets = useMemo(() => {
    if (!activeGroup) return [];
    return exerciseSets.filter(s => s.groupId === activeGroup.id);
  }, [exerciseSets, activeGroup]);

  const headings = useMemo(() => extractHeadings(lesson?.rawMarkdown || ''), [lesson?.rawMarkdown]);

  // Prev / next within the course's unique lessons
  const { prevLesson, nextLesson } = useMemo(() => {
    const idx = allLessons.findIndex(l => l.id === lessonId);
    return {
      prevLesson: idx > 0 ? allLessons[idx - 1] : null,
      nextLesson: idx >= 0 && idx < allLessons.length - 1 ? allLessons[idx + 1] : null,
    };
  }, [allLessons, lessonId]);

  // Save last studied & load existing lesson note
  useEffect(() => {
    if (!courseId || !lessonId) return;
    saveLastStudied(courseId, lessonId, activeGroup?.id).catch(() => {});
  }, [courseId, lessonId, activeGroup?.id]);

  useEffect(() => {
    if (!lessonId) return;
    db.notes.get(`note:${lessonId}`).then(existing => {
      setNoteBody(existing?.body || '');
      setNoteTitle(existing?.title || '');
    });
  }, [lessonId]);

  useEffect(() => {
    if (lesson) setFocusLabel(lesson.title);
  }, [lesson, setFocusLabel]);

  if (!lesson) {
    return (
      <div className="ocean-panel">
        <EmptyState
          icon={<BookOpen size={22} />}
          title="Đang tải hoặc không tìm thấy bài học"
          desc="Bài học có thể chưa tồn tại trong cơ sở dữ liệu cục bộ."
          action={
            <Link to="/courses" className="rounded-lg bg-sky-400 px-4 py-2 text-xs font-bold text-slate-950">
              Về danh sách khóa học
            </Link>
          }
        />
      </div>
    );
  }

  async function onToggleBookmark() {
    const saved = await toggleBookmarkItem('lesson', lesson!.id);
    playSfx('bookmark');
    notify(saved ? 'Đã lưu bài học vào Bookmarks.' : 'Đã bỏ lưu bài học.');
  }

  async function onSaveNote() {
    setSavingNote(true);
    try {
      await db.notes.put({
        id: `note:${lesson!.id}`,
        targetId: lesson!.id,
        courseId: lesson!.courseId,
        title: noteTitle.trim() || `Ghi chú: ${lesson!.title}`,
        body: noteBody,
        updatedAt: new Date().toISOString(),
      });
      playSfx('click');
      notify('Đã lưu ghi chú cho bài học.', 'success');
    } finally {
      setSavingNote(false);
    }
  }

  async function onToggleComplete() {
    const res = await toggleLessonComplete(lesson!.id);
    if (res.done) {
      playSfx(res.leveledUp ? 'levelUp' : 'complete');
      notify(
        res.leveledUp
          ? `Hoàn thành bài học · +10 XP · Lên cấp Lv.${res.level}!`
          : 'Đã đánh dấu hoàn thành · +10 XP',
        'success',
      );
    } else {
      playSfx('click');
      notify('Đã bỏ đánh dấu hoàn thành bài học.');
    }
  }

  const readMins = estimateReadingMinutes(lesson.rawMarkdown);

  return (
    <div>
      {/* Breadcrumbs */}
      <nav className="mb-4 flex flex-wrap items-center gap-2 text-xs text-slate-400">
        <Link to="/courses" className="text-sky-300 hover:text-cyan-200">
          Khóa học
        </Link>
        <ChevronRight size={13} />
        <Link to={`/courses/${courseId}`} className="text-sky-300 hover:text-cyan-200">
          {course?.name}
        </Link>
        {activeGroup && (
          <>
            <ChevronRight size={13} />
            <Link
              to={`/courses/${courseId}?group=${activeGroup.id}`}
              className="max-w-[220px] truncate text-sky-300 hover:text-cyan-200"
            >
              {activeGroup.title}
            </Link>
          </>
        )}
        <ChevronRight size={13} />
        <span className="truncate text-slate-200">{lesson.title}</span>
      </nav>

      <div className="grid gap-6 xl:grid-cols-[270px_minmax(0,1fr)]">
        {/* Sidebar Outline / TOC */}
        <aside className="order-2 xl:order-1">
          <div className="ocean-panel p-4 xl:sticky xl:top-20 xl:max-h-[calc(100vh-100px)] xl:overflow-y-auto">
            <div className="mb-3 grid grid-cols-2 gap-1 rounded-lg bg-slate-900/70 p-1">
              <button
                onClick={() => setOutlineTab('course')}
                className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-[11px] font-semibold transition ${
                  outlineTab === 'course'
                    ? 'bg-sky-500/20 text-cyan-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Layers3 size={13} /> Nhóm
              </button>
              <button
                onClick={() => setOutlineTab('toc')}
                className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-[11px] font-semibold transition ${
                  outlineTab === 'toc'
                    ? 'bg-sky-500/20 text-cyan-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <ListTree size={13} /> Mục lục
              </button>
            </div>

            {outlineTab === 'course' ? (
              <div className="space-y-3">
                {orderedGroups.map(g => (
                  <div key={g.id} className="border-t border-[var(--line)] pt-2.5 first:border-t-0 first:pt-0">
                    <div
                      className={`mb-1.5 text-[11px] font-bold leading-snug ${
                        activeGroup?.id === g.id ? 'text-cyan-300' : 'text-slate-300'
                      }`}
                    >
                      {g.title}
                    </div>
                    <div className="space-y-1">
                      {g.lessonIds.map(id => {
                        const l = lessonMap.get(id);
                        if (!l) return null;
                        const current = id === lessonId;
                        const done = completedIds.has(id);
                        return (
                          <Link
                            key={`${g.id}:${id}`}
                            to={`/courses/${courseId}/lessons/${id}?group=${g.id}`}
                            className={`flex items-center gap-2 rounded-md px-2 py-1 text-[11px] transition ${
                              current
                                ? 'bg-sky-500/18 font-semibold text-cyan-200'
                                : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                done ? 'bg-emerald-400' : current ? 'bg-cyan-300' : 'bg-slate-600'
                              }`}
                            />
                            <span className="truncate">{l.title}</span>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-1">
                {headings.length === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-400">
                    Bài học này chưa có tiêu đề phụ.
                  </p>
                ) : (
                  headings.map(h => (
                    <a
                      key={h.id}
                      href={`#${h.id}`}
                      onClick={e => {
                        e.preventDefault();
                        const el = document.getElementById(h.id);
                        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }}
                      className={`block truncate rounded-md px-2 py-1 text-[11px] text-slate-400 hover:bg-sky-500/10 hover:text-cyan-200 ${
                        h.level === 3 ? 'pl-5' : h.level === 2 ? 'pl-3 font-medium text-slate-300' : 'font-bold text-slate-200'
                      }`}
                    >
                      {h.text}
                    </a>
                  ))
                )}
              </div>
            )}
          </div>
        </aside>

        {/* Main Lesson Article */}
        <article className="order-1 min-w-0 xl:order-2">
          <div className="ocean-panel p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="ocean">{course?.shortName || 'BÀI HỌC'}</Badge>
                {activeGroup && <Badge tone="slate">{activeGroup.title}</Badge>}
                <Badge tone={isDone ? 'teal' : 'slate'}>
                  {isDone ? 'Đã hoàn thành' : `~${readMins} phút đọc`}
                </Badge>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={onToggleBookmark}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                    isSaved
                      ? 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200'
                      : 'border-[var(--line)] bg-slate-900/60 text-slate-300 hover:border-sky-400/40'
                  }`}
                >
                  {isSaved ? <BookmarkCheck size={14} /> : <Bookmark size={14} />}
                  <span>{isSaved ? 'Đã lưu' : 'Lưu bài'}</span>
                </button>
                <button
                  onClick={() => {
                    setFocusLabel(lesson.title);
                    setFocus(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-slate-900/60 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:border-sky-400/40 hover:text-white"
                >
                  <Focus size={14} />
                  <span>Focus</span>
                </button>
              </div>
            </div>

            <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-slate-50 sm:text-3xl">
              {lesson.title}
            </h1>
            <p className="mt-1.5 text-xs text-slate-400">
              {course?.name}
              {lesson.fileName ? ` · Nguồn: ${lesson.fileName}` : ''}
            </p>

            {lesson.summary && lesson.summary.trim() && (
              <section className="formula-focus mt-6 overflow-hidden rounded-2xl border border-cyan-400/35 bg-[linear-gradient(145deg,rgba(8,47,73,0.72),rgba(10,25,42,0.92))] shadow-[0_12px_40px_rgba(8,145,178,0.08)]">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cyan-300/15 px-5 py-3 sm:px-6">
                  <div>
                    <div className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-cyan-300">Tra cứu nhanh · Ưu tiên</div>
                    <h2 className="mt-1 text-base font-extrabold text-slate-50 sm:text-lg">Công thức trọng tâm</h2>
                  </div>
                  <span className="rounded-full border border-cyan-300/25 bg-cyan-300/10 px-2.5 py-1 text-[10px] font-bold text-cyan-200">Luôn hiển thị</span>
                </div>
                <div className="px-5 py-4 sm:px-6 sm:py-5">
                  <div className="markdown text-[1.02rem] leading-[1.9] text-slate-100 [&_.katex]:text-[1.08em] [&_.katex-display]:my-5 [&_.katex-display]:rounded-xl [&_.katex-display]:bg-slate-950/35 [&_.katex-display]:px-3 [&_.katex-display]:py-3">
                    <Markdown>{lesson.summary}</Markdown>
                  </div>
                </div>
              </section>
            )}

            {lesson.rawMarkdown.length < 400 && (
              <div className="mt-4 rounded-xl border border-amber-400/25 bg-amber-500/8 px-4 py-3 text-xs leading-relaxed text-amber-200">
                Lưu ý dữ liệu nguồn: Phần bài giảng chi tiết của bài học này trong bản khôi phục chỉ có bản tóm tắt tham chiếu slide gốc (các công thức trọng tâm đã được hiển thị ở mục phía trên nếu có). Hệ thống giữ nguyên nội dung gốc và không tự tạo thêm nội dung chưa được xác minh.
              </div>
            )}

            <div className="mt-6 border-t border-[var(--line)] pt-6">
              <Markdown enableAnchors>{lesson.rawMarkdown}</Markdown>
            </div>

            {/* Complete & Linked Exercises */}
            <div className="mt-8 flex flex-col gap-3 border-t border-[var(--line)] pt-6 sm:flex-row sm:items-center sm:justify-between">
              <button
                onClick={onToggleComplete}
                className={`inline-flex items-center justify-center gap-2 rounded-xl border px-5 py-3 text-xs font-bold transition ${
                  isDone
                    ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                    : 'border-sky-400/40 bg-sky-400 text-slate-950 hover:bg-sky-300'
                }`}
              >
                <CheckCircle2 size={16} />
                <span>
                  {isDone ? 'Đã hoàn thành bài học · Bỏ đánh dấu' : 'Đánh dấu hoàn thành · +10 XP'}
                </span>
              </button>

              {relatedSets.length > 0 && (
                <Link
                  to={`/quiz?set=${relatedSets[0].id}`}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-violet-400/35 bg-violet-500/15 px-4 py-3 text-xs font-bold text-violet-200 hover:bg-violet-500/25"
                >
                  <Swords size={15} />
                  <span>Luyện bài tập của nhóm ({relatedSets[0].questionIds.length} câu)</span>
                </Link>
              )}
            </div>

            {/* Prev / Next Navigation */}
            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {prevLesson ? (
                <Link
                  to={`/courses/${courseId}/lessons/${prevLesson.id}`}
                  className="flex items-center gap-3 rounded-xl border border-[var(--line)] bg-slate-900/45 px-4 py-3 transition hover:border-sky-400/35"
                >
                  <ArrowLeft size={16} className="shrink-0 text-sky-300" />
                  <div className="min-w-0">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">Bài trước</div>
                    <div className="truncate text-xs font-semibold text-slate-100">{prevLesson.title}</div>
                  </div>
                </Link>
              ) : (
                <div />
              )}
              {nextLesson && (
                <Link
                  to={`/courses/${courseId}/lessons/${nextLesson.id}`}
                  className="flex items-center justify-end gap-3 rounded-xl border border-[var(--line)] bg-slate-900/45 px-4 py-3 text-right transition hover:border-sky-400/35"
                >
                  <div className="min-w-0">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">Bài tiếp theo</div>
                    <div className="truncate text-xs font-semibold text-slate-100">{nextLesson.title}</div>
                  </div>
                  <ArrowRight size={16} className="shrink-0 text-sky-300" />
                </Link>
              )}
            </div>
          </div>

          {/* Inline Personal Lesson Note Editor */}
          <div className="ocean-panel mt-5 p-5 sm:p-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-100">
                <NotebookPen size={17} className="text-sky-300" />
                Ghi chú cá nhân cho bài học
              </h2>
              <button
                onClick={onSaveNote}
                disabled={savingNote}
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-400 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-sky-300 disabled:opacity-60"
              >
                <Save size={14} /> Lưu ghi chú
              </button>
            </div>
            <input
              value={noteTitle}
              onChange={e => setNoteTitle(e.target.value)}
              placeholder={`Tiêu đề ghi chú (mặc định: Ghi chú: ${lesson.title})`}
              className="mb-2.5 w-full rounded-xl border border-[var(--line)] bg-[#07111d] px-3.5 py-2 text-xs text-slate-100 outline-none focus:border-sky-400/50"
            />
            <textarea
              value={noteBody}
              onChange={e => setNoteBody(e.target.value)}
              rows={5}
              placeholder="Ghi lại công thức (hỗ trợ Markdown & KaTeX $...$), điểm cần lưu ý hoặc câu hỏi..."
              className="w-full rounded-xl border border-[var(--line)] bg-[#07111d] p-3.5 text-sm leading-relaxed text-slate-100 outline-none focus:border-sky-400/50"
            />
          </div>
        </article>
      </div>
    </div>
  );
}
