import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Waves } from 'lucide-react';
import { Shell } from './components/Shell';
import { Dashboard } from './features/Dashboard';
import { Courses, CourseDetail } from './features/Courses';
import { StudyRoom, LessonPage } from './features/StudyRoom';
import { ExerciseLibrary } from './features/ExerciseLibrary';
import { Bookmarks } from './features/Bookmarks';
import { Notes } from './features/Notes';
import { CalendarPage } from './features/CalendarPage';
import { Analytics } from './features/Analytics';
import { QuizArena, QuestMap } from './features/QuizArena';
import { Results } from './features/Results';
import { Achievements } from './features/Achievements';
import { SettingsPage } from './features/SettingsPage';
import { seedDatabase } from './database/db';
import { useUI } from './stores/ui';
import './styles.css';
import 'katex/dist/katex.min.css';

function App() {
  const [ready, setReady] = React.useState(false);
  const [bootError, setBootError] = React.useState<string | null>(null);
  const { toast, clearToast } = useUI();

  React.useEffect(() => {
    seedDatabase()
      .then(() => setReady(true))
      .catch(e => {
        console.error(e);
        setBootError(e instanceof Error ? e.message : 'Không thể khởi tạo cơ sở dữ liệu.');
        setReady(true);
      });
  }, []);

  React.useEffect(() => {
    if (!toast) return;
    const t = setTimeout(clearToast, 3600);
    return () => clearTimeout(t);
  }, [toast, clearToast]);

  if (!ready) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 text-slate-100">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-400/30 bg-sky-500/15 text-cyan-300">
          <Waves size={26} />
        </div>
        <b className="text-sm font-extrabold tracking-widest">LEARNING HUB</b>
        <p className="text-xs text-slate-400">Đang chuẩn bị không gian học tập cục bộ...</p>
      </div>
    );
  }

  return (
    <>
      {bootError && (
        <div className="fixed left-1/2 top-4 z-[160] -translate-x-1/2 rounded-xl border border-rose-400/40 bg-rose-950/95 px-4 py-2 text-xs text-rose-100 shadow-xl">
          Lỗi khởi tạo dữ liệu: {bootError}
        </div>
      )}
      <Routes>
        <Route element={<Shell />}>
          <Route index element={<Dashboard />} />
          <Route path="courses" element={<Courses />} />
          <Route path="courses/:courseId" element={<CourseDetail />} />
          <Route path="study" element={<StudyRoom />} />
          <Route path="courses/:courseId/lessons/:lessonId" element={<LessonPage />} />
          <Route path="exercises" element={<ExerciseLibrary />} />
          <Route path="bookmarks" element={<Bookmarks />} />
          <Route path="notes" element={<Notes />} />
          <Route path="calendar" element={<CalendarPage />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="quests" element={<QuestMap />} />
          <Route path="quiz" element={<QuizArena />} />
          <Route path="results" element={<Results />} />
          <Route path="achievements" element={<Achievements />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<Dashboard />} />
        </Route>
      </Routes>
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-[150] max-w-[min(440px,calc(100%-40px))] rounded-xl border px-4 py-3 text-xs font-medium shadow-2xl ${
            toast.type === 'error'
              ? 'border-rose-400/40 bg-rose-950/95 text-rose-100'
              : toast.type === 'warning'
                ? 'border-amber-400/40 bg-amber-950/95 text-amber-100'
                : toast.type === 'success'
                  ? 'border-emerald-400/35 bg-[#0c2724] text-emerald-100'
                  : 'border-sky-400/35 bg-[#10253a] text-sky-100'
          }`}
        >
          {toast.message}
        </div>
      )}
    </>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
);
