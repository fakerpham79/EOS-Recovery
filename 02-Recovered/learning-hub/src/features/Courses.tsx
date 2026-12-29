import { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowRight,
  BookOpen,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  FileText,
  Layers3,
  Search,
  Swords,
} from 'lucide-react';
import { db, toggleBookmarkItem } from '../database/db';
import { Markdown } from '../components/Markdown';
import { Badge, EmptyState, PageHeader, ProgressBar } from '../components/UI';
import { matchesQuery } from '../services/format';
import { playSfx } from '../services/sfx';
import { useUI } from '../stores/ui';
import type { Course, Lesson } from '../types';

export function Courses() {
  const [params] = useSearchParams();
  const [query, setQuery] = useState(params.get('q') || '');

  const courses = useLiveQuery(() => db.courses.toArray(), []) || [];
  const groups = useLiveQuery(() => db.groups.toArray(), []) || [];
  const lessons = useLiveQuery(() => db.lessons.toArray(), []) || [];
  const exerciseSets = useLiveQuery(() => db.exerciseSets.toArray(), []) || [];
  const bookmarks = useLiveQuery(() => db.bookmarks.toArray(), []) || [];
  const state = useLiveQuery(() => db.userState.get('local'), []);

  const completedIds = useMemo(() => new Set(state?.completedLessonIds || []), [state]);
  const bookmarkedCourses = useMemo(
    () => new Set(bookmarks.filter(b => b.targetType === 'course').map(b => b.targetId)),
    [bookmarks],
  );

  const filtered = useMemo(
    () =>
      courses.filter(c => {
        if (!query.trim()) return true;
        const cGroups = groups.filter(g => g.courseId === c.id);
        const cLessons = lessons.filter(l => l.courseId === c.id);
        const text = [
          c.name,
          c.shortName,
          c.description,
          ...cGroups.map(g => g.title),
          ...cLessons.map(l => l.title),
        ].join(' ');
        return matchesQuery(text, query);
      }),
    [courses, groups, lessons, query],
  );

  return (
    <div>
      <PageHeader
        eyebrow="THƯ VIỆN HỌC PHẦN"
        title="Khóa học của bạn"
        desc="Cấu trúc gốc được giữ nguyên: Khóa học › Nhóm kiến thức › Bài học. Nhóm XSTK không bị ép thành tuần."
        action={
          <Badge tone="ocean">
            {courses.length} môn · {groups.length} nhóm · {lessons.length} bài
          </Badge>
        }
      />

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex h-11 w-full max-w-md items-center gap-2.5 rounded-xl border border-[var(--line)] bg-[#0c1826] px-3.5 text-slate-400 focus-within:border-sky-400/50">
          <Search size={16} />
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Tìm khóa học, nhóm kiến thức hoặc bài học..."
            className="w-full bg-transparent text-sm text-slate-100 outline-none placeholder:text-slate-500"
          />
        </div>
        <span className="text-xs text-slate-400">Hiển thị {filtered.length}/{courses.length} học phần</span>
      </div>

      {filtered.length === 0 ? (
        <div className="ocean-panel">
          <EmptyState
            icon={<BookOpen size={22} />}
            title="Không tìm thấy học phần"
            desc="Thử từ khóa khác hoặc xóa bộ lọc tìm kiếm."
          />
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map(course => {
            const cGroups = groups.filter(g => g.courseId === course.id);
            const cLessons = lessons.filter(l => l.courseId === course.id);
            const cSets = exerciseSets.filter(s => s.courseId === course.id);
            const cDone = cLessons.filter(l => completedIds.has(l.id)).length;
            const pct = cLessons.length ? Math.round((cDone / cLessons.length) * 100) : 0;
            return (
              <CourseCard
                key={course.id}
                course={course}
                groupCount={cGroups.length}
                lessonCount={cLessons.length}
                completedCount={cDone}
                exerciseSetCount={cSets.length}
                progress={pct}
                isBookmarked={bookmarkedCourses.has(course.id)}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

function CourseCard({
  course,
  groupCount,
  lessonCount,
  completedCount,
  exerciseSetCount,
  progress,
  isBookmarked,
}: {
  course: Course;
  groupCount: number;
  lessonCount: number;
  completedCount: number;
  exerciseSetCount: number;
  progress: number;
  isBookmarked: boolean;
}) {
  const { notify } = useUI();

  async function onBookmark(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    const saved = await toggleBookmarkItem('course', course.id);
    playSfx('bookmark');
    notify(saved ? 'Đã lưu khóa học vào Bookmarks.' : 'Đã bỏ lưu khóa học.');
  }

  return (
    <Link to={`/courses/${course.id}`} className="ocean-panel-interactive flex flex-col p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-sky-400/25 bg-sky-500/12 text-cyan-300">
          <BookOpen size={22} />
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="ocean">{course.shortName}</Badge>
          <button
            onClick={onBookmark}
            className={`rounded-lg p-1.5 transition ${
              isBookmarked
                ? 'bg-sky-500/15 text-cyan-300'
                : 'text-slate-500 hover:bg-slate-800 hover:text-slate-200'
            }`}
            title={isBookmarked ? 'Bỏ lưu khóa học' : 'Lưu khóa học'}
          >
            {isBookmarked ? <BookmarkCheck size={17} /> : <Bookmark size={17} />}
          </button>
        </div>
      </div>

      <h2 className="mt-5 text-lg font-bold text-slate-50">{course.name}</h2>
      <p className="mt-1.5 flex-1 text-xs leading-relaxed text-slate-400">
        {course.description || 'Học phần được tổ chức theo nhóm kiến thức.'}
      </p>

      <div className="mt-4 flex flex-wrap gap-3 text-[11px] text-slate-300">
        <span className="inline-flex items-center gap-1">
          <Layers3 size={13} className="text-sky-400" /> {groupCount} nhóm
        </span>
        <span className="inline-flex items-center gap-1">
          <FileText size={13} className="text-sky-400" /> {lessonCount} bài học
        </span>
        {exerciseSetCount > 0 && (
          <span className="inline-flex items-center gap-1 text-violet-300">
            <ClipboardList size={13} /> {exerciseSetCount} bộ bài tập
          </span>
        )}
      </div>

      <div className="mt-4">
        <div className="mb-1.5 flex items-center justify-between text-[11px]">
          <span className="text-slate-400">
            Tiến độ: {completedCount}/{lessonCount} bài
          </span>
          <span className="font-bold text-cyan-300">{progress}%</span>
        </div>
        <ProgressBar value={progress} tone={progress === 100 ? 'teal' : 'ocean'} />
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-[var(--line)] pt-3.5 text-xs font-bold text-sky-300">
        <span>Mở học phần</span>
        <ArrowRight size={15} />
      </div>
    </Link>
  );
}

export function CourseDetail() {
  const { courseId } = useParams();
  const [params] = useSearchParams();
  const initialGroup = params.get('group');

  const course = useLiveQuery(() => db.courses.get(courseId!), [courseId]);
  const allGroups = useLiveQuery(() => db.groups.where('courseId').equals(courseId!).toArray(), [courseId]) || [];
  const lessons = useLiveQuery(() => db.lessons.where('courseId').equals(courseId!).toArray(), [courseId]) || [];
  const exerciseSets = useLiveQuery(() => db.exerciseSets.where('courseId').equals(courseId!).toArray(), [courseId]) || [];
  const bookmarks = useLiveQuery(() => db.bookmarks.toArray(), []) || [];
  const state = useLiveQuery(() => db.userState.get('local'), []);

  const [expandedIds, setExpandedIds] = useState<string[]>(() => (initialGroup ? [initialGroup] : []));
  const [showOverview, setShowOverview] = useState(false);
  const [query, setQuery] = useState('');

  // Preserve original group ordering from course.groupIds
  const orderedGroups = useMemo(() => {
    if (!course) return allGroups;
    const order = new Map(course.groupIds.map((id, i) => [id, i]));
    return [...allGroups].sort((a, b) => (order.get(a.id) ?? 999) - (order.get(b.id) ?? 999));
  }, [course, allGroups]);

  // Count how many groups reference each lesson (so shared XSTK lessons are clearly indicated)
  const lessonRefCount = useMemo(() => {
    const map = new Map<string, number>();
    for (const g of orderedGroups) {
      for (const lid of g.lessonIds || []) {
        map.set(lid, (map.get(lid) || 0) + 1);
      }
    }
    return map;
  }, [orderedGroups]);

  const lessonMap = useMemo(() => new Map(lessons.map(l => [l.id, l])), [lessons]);
  const completedIds = useMemo(() => new Set(state?.completedLessonIds || []), [state]);
  const bookmarkedLessons = useMemo(
    () => new Set(bookmarks.filter(b => b.targetType === 'lesson').map(b => b.targetId)),
    [bookmarks],
  );

  if (!course) {
    return (
      <div className="ocean-panel">
        <EmptyState
          icon={<BookOpen size={22} />}
          title="Không tìm thấy khóa học"
          desc="Kiểm tra lại đường dẫn hoặc quay về danh sách khóa học."
          action={
            <Link to="/courses" className="rounded-lg bg-sky-400 px-4 py-2 text-xs font-bold text-slate-950">
              Về danh sách khóa học
            </Link>
          }
        />
      </div>
    );
  }

  const courseDone = lessons.filter(l => completedIds.has(l.id)).length;
  const coursePct = lessons.length ? Math.round((courseDone / lessons.length) * 100) : 0;

  function toggleGroup(gid: string) {
    playSfx('click');
    setExpandedIds(prev => (prev.includes(gid) ? prev.filter(x => x !== gid) : [...prev, gid]));
  }

  function expandAll() {
    setExpandedIds(orderedGroups.map(g => g.id));
  }

  function collapseAll() {
    setExpandedIds([]);
  }

  return (
    <div>
      <nav className="mb-4 flex items-center gap-2 text-xs text-slate-400">
        <Link to="/courses" className="text-sky-300 hover:text-cyan-200">
          Khóa học
        </Link>
        <ChevronRight size={13} />
        <span className="truncate text-slate-200">{course.name}</span>
      </nav>

      <PageHeader
        eyebrow={`HỌC PHẦN · ${course.shortName}`}
        title={course.name}
        desc={course.description || 'Cấu trúc học tập: Khóa học › Nhóm kiến thức › Bài học.'}
        action={
          <div className="flex flex-wrap gap-2">
            <Badge tone="ocean">{orderedGroups.length} nhóm kiến thức</Badge>
            <Badge tone="teal">
              {courseDone}/{lessons.length} bài ({coursePct}%)
            </Badge>
          </div>
        }
      />

      {/* Course progress summary */}
      <div className="ocean-panel mb-5 p-4 sm:p-5">
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-300">Tiến độ hoàn thành khóa học</span>
          <span className="font-bold text-cyan-300">
            {courseDone}/{lessons.length} bài học duy nhất
          </span>
        </div>
        <ProgressBar value={coursePct} tone={coursePct === 100 ? 'teal' : 'ocean'} />
      </div>

      {/* Course overview / roadmap if provided */}
      {course.overview && (
        <div className="ocean-panel mb-5 overflow-hidden">
          <button
            onClick={() => setShowOverview(v => !v)}
            className="flex w-full items-center justify-between px-5 py-3.5 text-left hover:bg-sky-500/5"
          >
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.15em] text-sky-300">
                Tổng quan & Cây quyết định
              </div>
              <div className="mt-0.5 text-sm font-bold text-slate-100">
                Lộ trình kiến thức {course.shortName}
              </div>
            </div>
            <ChevronDown
              size={18}
              className={`text-sky-300 transition-transform ${showOverview ? 'rotate-180' : ''}`}
            />
          </button>
          {showOverview && (
            <div className="max-h-[420px] overflow-y-auto border-t border-[var(--line)] px-5 py-4">
              <Markdown>{course.overview}</Markdown>
            </div>
          )}
        </div>
      )}

      {/* Search & Expand/Collapse toolbar */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex h-10 w-full max-w-md items-center gap-2.5 rounded-xl border border-[var(--line)] bg-[#0c1826] px-3 text-slate-400 focus-within:border-sky-400/50">
          <Search size={15} />
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Lọc nhóm kiến thức hoặc bài học..."
            className="w-full bg-transparent text-xs text-slate-100 outline-none placeholder:text-slate-500"
          />
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={expandAll}
            className="rounded-lg border border-[var(--line)] bg-slate-900/60 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-400/40"
          >
            Mở tất cả
          </button>
          <button
            onClick={collapseAll}
            className="rounded-lg border border-[var(--line)] bg-slate-900/60 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-400/40"
          >
            Thu gọn
          </button>
        </div>
      </div>

      {/* Group list (Course > Group > Lessons) */}
      <div className="space-y-3">
        {orderedGroups.map((group, idx) => {
          const groupLessons = (group.lessonIds || [])
            .map(id => lessonMap.get(id))
            .filter((l): l is Lesson => !!l);

          const matchGroup = matchesQuery(group.title, query);
          const visibleLessons = matchGroup
            ? groupLessons
            : groupLessons.filter(l => matchesQuery(`${l.title} ${l.fileName || ''}`, query));

          if (query.trim() && !matchGroup && visibleLessons.length === 0) return null;

          const isOpen = expandedIds.includes(group.id) || Boolean(query.trim());
          const groupDone = groupLessons.filter(l => completedIds.has(l.id)).length;
          const groupSets = exerciseSets.filter(s => s.groupId === group.id);

          return (
            <div key={group.id} className="ocean-panel overflow-hidden">
              <button
                onClick={() => toggleGroup(group.id)}
                className="flex w-full items-center gap-3.5 px-4 py-4 text-left transition hover:bg-sky-500/5 sm:px-5"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-sky-400/20 bg-sky-500/10 font-mono text-xs font-bold text-sky-300">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-bold text-slate-100">{group.title}</div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                    <span>{groupLessons.length} bài liên kết</span>
                    <span>·</span>
                    <span className={groupDone === groupLessons.length && groupLessons.length > 0 ? 'text-emerald-300' : ''}>
                      {groupDone}/{groupLessons.length} hoàn thành
                    </span>
                    {groupSets.length > 0 && (
                      <>
                        <span>·</span>
                        <span className="text-violet-300">{groupSets.length} bộ bài tập</span>
                      </>
                    )}
                  </div>
                </div>
                <ChevronDown
                  size={18}
                  className={`shrink-0 text-sky-300 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {isOpen && (
                <div className="border-t border-[var(--line)] bg-[#0b1725]/70 px-4 pb-4 pt-3 sm:pl-16 sm:pr-5">
                  {group.overviewMarkdown && (
                    <details className="md-details mb-4" open>
                      <summary className="!bg-cyan-500/12 !px-4 !py-3 !text-sm !font-extrabold !text-cyan-200">Công thức trọng tâm của nhóm</summary>
                      <div className="md-details-body max-h-[520px] overflow-y-auto !px-4 !py-4">
                        <Markdown>{group.overviewMarkdown}</Markdown>
                      </div>
                    </details>
                  )}

                  <div className="divide-y divide-[var(--line)]">
                    {visibleLessons.map(lesson => (
                      <LessonListRow
                        key={`${group.id}:${lesson.id}`}
                        lesson={lesson}
                        groupId={group.id}
                        done={completedIds.has(lesson.id)}
                        saved={bookmarkedLessons.has(lesson.id)}
                        sharedCount={lessonRefCount.get(lesson.id) || 1}
                      />
                    ))}
                  </div>

                  {groupSets.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2 border-t border-[var(--line)] pt-3">
                      {groupSets.map(set => (
                        <Link
                          key={set.id}
                          to={`/quiz?set=${set.id}`}
                          className="inline-flex items-center gap-2 rounded-lg border border-violet-400/28 bg-violet-500/12 px-3 py-2 text-xs font-semibold text-violet-200 transition hover:bg-violet-500/22"
                        >
                          <Swords size={14} />
                          <span>{set.title}</span>
                          <span className="rounded bg-violet-400/20 px-1.5 py-0.5 text-[10px]">
                            {set.questionIds.length} câu
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function LessonListRow({
  lesson,
  groupId,
  done,
  saved,
  sharedCount,
}: {
  lesson: Lesson;
  groupId: string;
  done: boolean;
  saved: boolean;
  sharedCount: number;
}) {
  const { notify } = useUI();

  async function onBookmark(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    const isNowSaved = await toggleBookmarkItem('lesson', lesson.id);
    playSfx('bookmark');
    notify(isNowSaved ? 'Đã lưu bài học.' : 'Đã bỏ lưu bài học.');
  }

  return (
    <div className="flex items-center gap-2 py-2.5">
      <Link
        to={`/courses/${lesson.courseId}/lessons/${lesson.id}?group=${groupId}`}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-1.5 transition hover:bg-sky-500/8"
      >
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
            done
              ? 'border-emerald-400/30 bg-emerald-500/15 text-emerald-300'
              : 'border-sky-400/20 bg-sky-500/10 text-sky-300'
          }`}
        >
          {done ? <CheckCircle2 size={16} /> : <FileText size={16} />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate text-xs font-semibold text-slate-100 sm:text-sm">
              {lesson.title}
            </span>
            {sharedCount > 1 && (
              <Badge tone="slate" className="py-0.5 text-[10px]">
                Dùng chung {sharedCount} nhóm
              </Badge>
            )}
          </div>
          <div className="truncate text-[11px] text-slate-400">
            {lesson.fileName || lesson.summary || 'Nội dung bài học'}
          </div>
        </div>
        <ArrowRight size={15} className="shrink-0 text-slate-500" />
      </Link>
      <button
        onClick={onBookmark}
        className={`rounded-lg p-2 transition ${
          saved
            ? 'text-cyan-300 hover:bg-sky-500/15'
            : 'text-slate-500 hover:bg-slate-800 hover:text-slate-200'
        }`}
        title={saved ? 'Bỏ lưu' : 'Lưu bài học'}
      >
        {saved ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}
      </button>
    </div>
  );
}
