import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Award,
  BarChart3,
  BookOpen,
  Bookmark,
  CalendarDays,
  ClipboardList,
  Compass,
  Download,
  FileText,
  Focus,
  GraduationCap,
  LayoutDashboard,
  Map,
  Menu,
  NotebookPen,
  Pause,
  Play,
  RotateCcw,
  Search,
  Settings,
  Swords,
  Trophy,
  Upload,
  Waves,
  X,
} from 'lucide-react';
import { db, exportFullBackup, mergeImport, recordActivity, ensureUserState } from '../database/db';
import { useUI } from '../stores/ui';
import { downloadJson, formatTimer, getLevelInfo, matchesQuery } from '../services/format';
import { playSfx } from '../services/sfx';

const WORKSPACE_NAV = [
  { to: '/', label: 'Tổng quan', Icon: LayoutDashboard, end: true },
  { to: '/courses', label: 'Khóa học', Icon: BookOpen },
  { to: '/study', label: 'Phòng học', Icon: GraduationCap },
  { to: '/exercises', label: 'Kho bài tập', Icon: ClipboardList },
  { to: '/bookmarks', label: 'Đã lưu', Icon: Bookmark },
  { to: '/notes', label: 'Ghi chú', Icon: NotebookPen },
  { to: '/calendar', label: 'Lịch học', Icon: CalendarDays },
  { to: '/analytics', label: 'Thống kê', Icon: BarChart3 },
] as const;

const ARENA_NAV = [
  { to: '/quests', label: 'Bản đồ nhiệm vụ', Icon: Map },
  { to: '/quiz', label: 'Đấu trường Quiz', Icon: Swords },
  { to: '/results', label: 'Kết quả', Icon: Trophy },
  { to: '/achievements', label: 'Thành tựu', Icon: Award },
] as const;

const ROUTE_TITLES: Record<string, string> = {
  '': 'Tổng quan',
  courses: 'Khóa học',
  study: 'Phòng học',
  exercises: 'Kho bài tập',
  bookmarks: 'Đã lưu',
  notes: 'Ghi chú',
  calendar: 'Lịch học',
  analytics: 'Thống kê',
  quests: 'Bản đồ nhiệm vụ',
  quiz: 'Đấu trường Quiz',
  results: 'Kết quả luyện tập',
  achievements: 'Thành tựu',
  settings: 'Cài đặt',
};

export function Shell() {
  const {
    focus,
    setFocus,
    focusLabel,
    mobileMenuOpen,
    setMobileMenuOpen,
    notify,
    searchOpen,
    setSearchOpen,
    timerRunning,
    timerRemaining,
    timerTotal,
    setTimerState,
    resetTimer,
  } = useUI();

  const loc = useLocation();
  const nav = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const state = useLiveQuery(() => db.userState.get('local'), []);
  const courses = useLiveQuery(() => db.courses.toArray(), []) || [];
  const groups = useLiveQuery(() => db.groups.toArray(), []) || [];
  const lessons = useLiveQuery(() => db.lessons.toArray(), []) || [];
  const exerciseSets = useLiveQuery(() => db.exerciseSets.toArray(), []) || [];
  const questions = useLiveQuery(() => db.questions.toArray(), []) || [];

  const levelInfo = getLevelInfo(state?.xp || 0);

  // Sync reduced motion class on root element
  useEffect(() => {
    document.documentElement.classList.toggle('reduced-motion', !!state?.reducedMotion);
  }, [state?.reducedMotion]);

  // Global Pomodoro / Focus timer tick
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      const current = useUI.getState().timerRemaining;
      if (current <= 1) {
        const totalMins = Math.max(1, Math.round(useUI.getState().timerTotal / 60));
        useUI.getState().setTimerState({ timerRunning: false, timerRemaining: 0 });
        playSfx('timerDone');
        (async () => {
          const us = await ensureUserState();
          await db.userState.put({ ...us, focusSessions: (us.focusSessions || 0) + 1 });
          const res = await recordActivity({ type: 'focus', minutes: totalMins, xpDelta: 15 });
          notify(
            res.leveledUp
              ? `Hoàn thành phiên tập trung ${totalMins} phút! +15 XP · Lên cấp Lv.${res.level}`
              : `Hoàn thành phiên tập trung ${totalMins} phút · +15 XP`,
            'success',
          );
        })();
      } else {
        useUI.getState().setTimerState({ timerRemaining: current - 1 });
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, notify]);

  // Close mobile drawer on navigation
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [loc.pathname, setMobileMenuOpen]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFocus(false);
        setSearchOpen(false);
        setMobileMenuOpen(false);
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(!searchOpen);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setFocus, setSearchOpen, searchOpen, setMobileMenuOpen]);

  async function handleQuickBackup() {
    try {
      const backup = await exportFullBackup();
      downloadJson(backup, `learning-hub-backup-${new Date().toISOString().slice(0, 10)}.json`);
      playSfx('click');
      notify('Đã xuất bản sao lưu đầy đủ (JSON).', 'success');
    } catch {
      notify('Không thể xuất bản sao lưu.', 'error');
    }
  }

  async function handleQuickImport(f?: File) {
    if (!f) return;
    try {
      const parsed = JSON.parse(await f.text());
      const res = await mergeImport(parsed);
      playSfx('complete');
      notify(
        `Đã hợp nhất ${res.courses} môn học, ${res.groups} nhóm, ${res.lessons} bài học. Dữ liệu khác được giữ nguyên.`,
        'success',
      );
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Không thể nhập file.', 'error');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  const searchResults = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) {
      return {
        courses: courses.slice(0, 3),
        groups: [],
        lessons: lessons.slice(0, 5),
        questions: [],
      };
    }
    return {
      courses: courses.filter(c => matchesQuery(`${c.name} ${c.shortName} ${c.description}`, q)).slice(0, 4),
      groups: groups.filter(g => matchesQuery(g.title, q)).slice(0, 5),
      lessons: lessons.filter(l => matchesQuery(`${l.title} ${l.summary || ''} ${l.fileName || ''}`, q)).slice(0, 8),
      questions: questions.filter(qn => matchesQuery(qn.prompt, q)).slice(0, 5),
    };
  }, [searchQuery, courses, groups, lessons, questions]);

  const seg = loc.pathname.split('/')[1] || '';
  const pageTitle = ROUTE_TITLES[seg] || 'Learning Hub';
  const isArenaRoute = ['/quiz', '/quests', '/results', '/achievements'].some(p =>
    loc.pathname.startsWith(p),
  );

  const sidebarContent = (
    <>
      <div className="flex h-[74px] items-center justify-between border-b border-[var(--line)] px-5">
        <NavLink to="/" className="flex items-center gap-3 no-underline">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-400/25 bg-gradient-to-br from-sky-500/25 to-cyan-700/20 text-cyan-300 shadow-inner">
            <Waves size={20} />
          </div>
          <div>
            <div className="text-sm font-extrabold tracking-wider text-slate-50">LEARNING HUB</div>
            <div className="text-[9px] font-semibold uppercase tracking-[0.16em] text-sky-300/75">
              Không gian Đại dương
            </div>
          </div>
        </NavLink>
        <button
          onClick={() => setMobileMenuOpen(false)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          aria-label="Đóng menu"
        >
          <X size={18} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-5">
        <div className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">
          Không gian học
        </div>
        <nav className="space-y-0.5">
          {WORKSPACE_NAV.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              end={'end' in item ? item.end : false}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition ${
                  isActive
                    ? 'bg-gradient-to-r from-sky-500/18 to-cyan-500/5 text-cyan-100 shadow-[inset_2px_0_0_#38bdf8]'
                    : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
                }`
              }
            >
              <item.Icon size={17} className="shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="mb-2 mt-6 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-violet-300/70">
          Luyện tập RPG
        </div>
        <nav className="space-y-0.5">
          {ARENA_NAV.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition ${
                  isActive
                    ? 'bg-gradient-to-r from-violet-500/22 to-indigo-500/8 text-violet-100 shadow-[inset_2px_0_0_#8b5cf6]'
                    : 'text-slate-400 hover:bg-violet-950/40 hover:text-violet-100'
                }`
              }
            >
              <item.Icon size={17} className="shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="border-t border-[var(--line)] p-3">
        <NavLink
          to="/settings"
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition ${
              isActive
                ? 'bg-sky-500/15 text-cyan-100 shadow-[inset_2px_0_0_#38bdf8]'
                : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
            }`
          }
        >
          <Settings size={17} />
          <span>Cài đặt</span>
        </NavLink>

        <div className="mt-2 rounded-xl border border-slate-700/40 bg-slate-900/50 p-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-sky-400/30 bg-sky-500/15 text-xs font-extrabold text-sky-200">
              L{levelInfo.level}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-bold text-slate-100">{levelInfo.rank}</div>
              <div className="text-[10px] text-slate-400">
                {levelInfo.totalXp} XP · {state?.streak || 0} ngày liên tiếp
              </div>
            </div>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-400 to-violet-400 transition-all"
              style={{ width: `${levelInfo.progress}%` }}
            />
          </div>
        </div>
      </div>
    </>
  );

  return (
    <div className="min-h-screen">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[256px] flex-col border-r border-[var(--line)] bg-[#0a1522]/96 lg:flex">
        {sidebarContent}
      </aside>

      {/* Mobile sidebar drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/65 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="flex h-full w-[264px] max-w-[85vw] flex-col border-r border-[var(--line)] bg-[#0a1522]"
            onClick={e => e.stopPropagation()}
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main content area */}
      <div className="min-h-screen lg:ml-[256px]">
        <header
          className={`sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b px-4 backdrop-blur-md sm:px-6 lg:px-8 ${
            isArenaRoute
              ? 'border-violet-400/18 bg-[#0b1020]/88'
              : 'border-[var(--line)] bg-[#07101b]/88'
          }`}
        >
          <div className="flex min-w-0 items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700/60 bg-slate-900/60 text-slate-300 hover:text-white lg:hidden"
              aria-label="Mở menu điều hướng"
            >
              <Menu size={18} />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-slate-500 sm:inline">Learning Hub</span>
              <span className="hidden text-slate-600 sm:inline">/</span>
              <span className="truncate font-bold text-slate-100">{pageTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Compact live timer indicator when running */}
            {timerRunning && (
              <button
                onClick={() => setFocus(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/35 bg-cyan-500/12 px-2.5 py-1.5 text-xs font-mono font-bold text-cyan-200 hover:bg-cyan-500/20"
                title="Đang chạy đồng hồ tập trung"
              >
                <span className="h-2 w-2 rounded-full bg-cyan-300" />
                {formatTimer(timerRemaining)}
              </button>
            )}

            <button
              onClick={() => setSearchOpen(true)}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-[var(--line)] bg-slate-900/65 px-2.5 text-xs text-slate-300 transition hover:border-sky-400/40 hover:text-white"
              title="Tìm kiếm nhanh (Ctrl+K)"
            >
              <Search size={15} />
              <span className="hidden md:inline">Tìm kiếm</span>
              <kbd className="hidden rounded border border-slate-600/60 px-1.5 py-0.5 font-mono text-[10px] text-slate-400 md:inline">
                Ctrl+K
              </kbd>
            </button>

            <button
              onClick={() => setFocus(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--line)] bg-slate-900/65 text-slate-300 transition hover:border-sky-400/40 hover:text-white"
              title="Chế độ tập trung (Focus Mode)"
              aria-label="Chế độ tập trung"
            >
              <Focus size={16} />
            </button>

            <button
              onClick={handleQuickBackup}
              className="hidden h-9 items-center gap-1.5 rounded-lg border border-[var(--line)] bg-slate-900/65 px-3 text-xs font-semibold text-slate-200 transition hover:border-sky-400/40 hover:text-white sm:inline-flex"
              title="Xuất sao lưu đầy đủ JSON"
            >
              <Download size={14} />
              <span>Sao lưu</span>
            </button>

            <button
              onClick={() => fileRef.current?.click()}
              className="hidden h-9 items-center gap-1.5 rounded-lg border border-[var(--line)] bg-slate-900/65 px-3 text-xs font-semibold text-slate-200 transition hover:border-sky-400/40 hover:text-white sm:inline-flex"
              title="Nhập hợp nhất dữ liệu học tập (schema v1)"
            >
              <Upload size={14} />
              <span>Nhập</span>
            </button>
            <input
              ref={fileRef}
              hidden
              type="file"
              accept="application/json,.json"
              onChange={e => handleQuickImport(e.target.files?.[0])}
            />
          </div>
        </header>

        <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          <Outlet />
        </main>
      </div>

      {/* Focus Mode overlay with integrated Pomodoro timer */}
      {focus && (
        <div className="fixed inset-0 z-50 flex flex-col bg-[radial-gradient(ellipse_at_50%_35%,#102a42,#050c14_72%)] p-6 sm:p-10">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-sky-200">
              <Focus size={18} />
              <span>Chế độ Tập trung sâu</span>
            </div>
            <button
              onClick={() => setFocus(false)}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-sky-300"
            >
              <span>Thoát Focus</span>
              <kbd className="rounded border border-slate-900/30 bg-slate-900/10 px-1.5 py-0.5 font-mono text-[10px]">
                Esc
              </kbd>
            </button>
          </div>

          <div className="m-auto flex max-w-lg flex-col items-center text-center">
            <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-cyan-300">
              {focusLabel}
            </div>
            <div className="mt-6 font-mono text-6xl font-extrabold tracking-tight text-slate-50 sm:text-7xl">
              {formatTimer(timerRemaining)}
            </div>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {[15, 25, 45].map(mins => (
                <button
                  key={mins}
                  onClick={() => resetTimer(mins)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                    Math.round(timerTotal / 60) === mins
                      ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-100'
                      : 'border-slate-700 bg-slate-900/60 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  {mins} phút
                </button>
              ))}
            </div>
            <div className="mt-8 flex items-center gap-3">
              <button
                onClick={() => setTimerState({ timerRunning: !timerRunning })}
                className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-6 py-3 text-sm font-bold text-slate-950 hover:bg-cyan-300"
              >
                {timerRunning ? <Pause size={17} /> : <Play size={17} />}
                <span>{timerRunning ? 'Tạm dừng' : 'Bắt đầu đếm'}</span>
              </button>
              <button
                onClick={() => resetTimer()}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-600/60 bg-slate-900/60 px-4 py-3 text-sm font-semibold text-slate-200 hover:border-sky-400/40"
              >
                <RotateCcw size={16} />
                <span>Đặt lại</span>
              </button>
            </div>
            <p className="mt-6 text-xs text-slate-400">
              Hoàn thành phiên tập trung sẽ tự động ghi nhận hoạt động và cộng +15 XP.
            </p>
          </div>
        </div>
      )}

      {/* Global Search modal */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 px-4 pt-[12vh] backdrop-blur-xs"
          onClick={() => setSearchOpen(false)}
        >
          <div
            className="ocean-panel w-full max-w-2xl overflow-hidden shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b border-[var(--line)] px-4 py-3.5">
              <Search size={18} className="text-sky-300" />
              <input
                autoFocus
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Tìm môn học, nhóm kiến thức, bài học hoặc câu hỏi..."
                className="w-full bg-transparent text-sm text-slate-100 outline-none placeholder:text-slate-500"
              />
              <button
                onClick={() => setSearchOpen(false)}
                className="rounded border border-slate-700 px-1.5 py-0.5 font-mono text-[10px] text-slate-400 hover:text-white"
              >
                ESC
              </button>
            </div>

            <div className="max-h-[60vh] space-y-4 overflow-y-auto p-4">
              {searchResults.courses.length > 0 && (
                <div>
                  <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Khóa học
                  </div>
                  <div className="space-y-1">
                    {searchResults.courses.map(c => (
                      <button
                        key={c.id}
                        onClick={() => {
                          nav(`/courses/${c.id}`);
                          setSearchOpen(false);
                        }}
                        className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-sky-500/12"
                      >
                        <BookOpen size={15} className="shrink-0 text-sky-300" />
                        <span className="truncate font-semibold text-slate-100">{c.name}</span>
                        <span className="ml-auto text-[11px] text-slate-400">{c.shortName}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {searchResults.groups.length > 0 && (
                <div>
                  <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Nhóm kiến thức
                  </div>
                  <div className="space-y-1">
                    {searchResults.groups.map(g => (
                      <button
                        key={g.id}
                        onClick={() => {
                          nav(`/courses/${g.courseId}?group=${g.id}`);
                          setSearchOpen(false);
                        }}
                        className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-sky-500/12"
                      >
                        <Compass size={15} className="shrink-0 text-cyan-300" />
                        <span className="truncate text-slate-200">{g.title}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {searchResults.lessons.length > 0 && (
                <div>
                  <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Bài học
                  </div>
                  <div className="space-y-1">
                    {searchResults.lessons.map(l => (
                      <button
                        key={l.id}
                        onClick={() => {
                          nav(`/courses/${l.courseId}/lessons/${l.id}`);
                          setSearchOpen(false);
                        }}
                        className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-sky-500/12"
                      >
                        <FileText size={15} className="shrink-0 text-sky-400" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-medium text-slate-100">{l.title}</div>
                          <div className="truncate text-[11px] text-slate-400">
                            {courses.find(c => c.id === l.courseId)?.name}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {searchResults.questions.length > 0 && (
                <div>
                  <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-violet-300/80">
                    Câu hỏi luyện tập
                  </div>
                  <div className="space-y-1">
                    {searchResults.questions.map(q => {
                      const set = exerciseSets.find(s => s.questionIds.includes(q.id));
                      return (
                        <button
                          key={q.id}
                          onClick={() => {
                            nav(set ? `/quiz?set=${set.id}` : '/exercises');
                            setSearchOpen(false);
                          }}
                          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-violet-500/12"
                        >
                          <Swords size={15} className="shrink-0 text-violet-300" />
                          <span className="truncate text-slate-200">{q.prompt}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {searchResults.courses.length === 0 &&
                searchResults.groups.length === 0 &&
                searchResults.lessons.length === 0 &&
                searchResults.questions.length === 0 && (
                  <div className="py-8 text-center text-xs text-slate-400">
                    Không tìm thấy kết quả phù hợp với “{searchQuery}”.
                  </div>
                )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
