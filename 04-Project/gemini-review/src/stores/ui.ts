import { create } from 'zustand';

export type ToastType = 'info' | 'success' | 'warning' | 'error';

type UIState = {
  focus: boolean;
  setFocus: (v: boolean) => void;
  focusLabel: string;
  setFocusLabel: (s: string) => void;

  mobileMenuOpen: boolean;
  setMobileMenuOpen: (v: boolean) => void;

  toast: { message: string; type: ToastType } | null;
  notify: (message: string, type?: ToastType) => void;
  clearToast: () => void;

  searchOpen: boolean;
  setSearchOpen: (v: boolean) => void;

  // Global Pomodoro / study timer (persists across routes)
  timerRunning: boolean;
  timerRemaining: number; // seconds
  timerTotal: number; // seconds
  setTimerState: (patch: Partial<Pick<UIState, 'timerRunning' | 'timerRemaining' | 'timerTotal'>>) => void;
  resetTimer: (minutes?: number) => void;
};

export const useUI = create<UIState>((set, get) => ({
  focus: false,
  setFocus: focus => set({ focus }),
  focusLabel: 'Phiên học tập trung',
  setFocusLabel: focusLabel => set({ focusLabel }),

  mobileMenuOpen: false,
  setMobileMenuOpen: mobileMenuOpen => set({ mobileMenuOpen }),

  toast: null,
  notify: (message, type = 'info') => set({ toast: { message, type } }),
  clearToast: () => set({ toast: null }),

  searchOpen: false,
  setSearchOpen: searchOpen => set({ searchOpen }),

  timerRunning: false,
  timerRemaining: 25 * 60,
  timerTotal: 25 * 60,
  setTimerState: patch => set(patch),
  resetTimer: (minutes) => {
    const mins = minutes ?? Math.max(1, Math.round(get().timerTotal / 60));
    set({ timerRunning: false, timerRemaining: mins * 60, timerTotal: mins * 60 });
  },
}));
