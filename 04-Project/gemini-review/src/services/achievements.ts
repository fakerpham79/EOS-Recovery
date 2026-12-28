export type AchievementStats = {
  completedLessons: number;
  totalLessons: number;
  coursesStarted: number;
  totalCourses: number;
  quizAttempts: number;
  masteredQuestions: number;
  totalQuestions: number;
  xp: number;
  level: number;
  streak: number;
  longestStreak: number;
  notesCount: number;
  bookmarksCount: number;
  eventsCount: number;
  focusSessions: number;
  perfectQuizCount: number;
};

export type AchievementItem = {
  id: string;
  title: string;
  description: string;
  category: 'study' | 'quiz' | 'habit' | 'mastery';
  rarity: 'common' | 'rare' | 'epic';
  icon: string;
  xpReward: number;
  progress: number;
  target: number;
  earned: boolean;
};

export function computeAchievements(s: AchievementStats): AchievementItem[] {
  const mk = (
    id: string,
    title: string,
    description: string,
    category: AchievementItem['category'],
    rarity: AchievementItem['rarity'],
    icon: string,
    xpReward: number,
    progress: number,
    target: number,
  ): AchievementItem => ({
    id,
    title,
    description,
    category,
    rarity,
    icon,
    xpReward,
    progress: Math.min(progress, target),
    target,
    earned: target > 0 && progress >= target,
  });

  return [
    mk('first-lesson', 'Bước chân đầu tiên', 'Hoàn thành bài học đầu tiên trong bất kỳ học phần nào.', 'study', 'common', 'book', 10, s.completedLessons, 1),
    mk('five-lessons', 'Đà học tập', 'Hoàn thành 5 bài học.', 'study', 'common', 'layers', 25, s.completedLessons, 5),
    mk('ten-lessons', 'Chuyên gia nền tảng', 'Hoàn thành 10 bài học.', 'study', 'rare', 'compass', 50, s.completedLessons, 10),
    mk('all-lessons', 'Chinh phục thư viện', 'Hoàn thành toàn bộ bài học hiện có.', 'mastery', 'epic', 'trophy', 200, s.completedLessons, Math.max(1, s.totalLessons)),
    mk('multi-course', 'Đa lĩnh vực', 'Học qua ít nhất 2 học phần khác nhau.', 'study', 'rare', 'sparkles', 40, s.coursesStarted, Math.min(2, Math.max(1, s.totalCourses))),
    mk('first-quiz', 'Khởi đầu đấu trường', 'Hoàn thành lượt luyện tập đầu tiên trong Quiz Arena.', 'quiz', 'common', 'swords', 15, s.quizAttempts, 1),
    mk('five-quizzes', 'Chiến binh tri thức', 'Hoàn thành 5 lượt luyện tập quiz.', 'quiz', 'rare', 'shield', 50, s.quizAttempts, 5),
    mk('perfect-quiz', 'Hoàn hảo 100%', 'Đạt điểm tuyệt đối 100% trong một lượt quiz.', 'quiz', 'rare', 'crown', 60, s.perfectQuizCount, 1),
    mk('master-questions', 'Nắm vững câu hỏi', 'Tự đánh giá thành thạo ít nhất 5 câu hỏi.', 'mastery', 'rare', 'target', 75, s.masteredQuestions, Math.min(5, Math.max(1, s.totalQuestions))),
    mk('master-all-questions', 'Bậc thầy bài tập', 'Nắm vững toàn bộ câu hỏi trong kho bài tập.', 'mastery', 'epic', 'award', 150, s.masteredQuestions, Math.max(1, s.totalQuestions)),
    mk('streak-3', 'Nhịp học 3 ngày', 'Duy trì chuỗi học tập 3 ngày liên tiếp.', 'habit', 'common', 'flame', 30, Math.max(s.streak, s.longestStreak), 3),
    mk('streak-7', 'Kỷ luật tuần lễ', 'Duy trì chuỗi học tập 7 ngày liên tiếp.', 'habit', 'rare', 'flame', 80, Math.max(s.streak, s.longestStreak), 7),
    mk('note-taker', 'Người ghi chép', 'Tạo ít nhất 3 ghi chú cá nhân.', 'habit', 'common', 'note', 20, s.notesCount, 3),
    mk('bookmarker', 'Nhà sưu tầm', 'Lưu ít nhất 3 mục vào Bookmarks.', 'habit', 'common', 'bookmark', 15, s.bookmarksCount, 3),
    mk('planner', 'Người lập kế hoạch', 'Tạo ít nhất 2 sự kiện trong Lịch học.', 'habit', 'common', 'calendar', 20, s.eventsCount, 2),
    mk('focus-master', 'Tập trung sâu', 'Hoàn thành ít nhất 1 phiên học Focus/Pomodoro.', 'habit', 'common', 'timer', 20, s.focusSessions, 1),
    mk('xp-100', 'Chạm mốc 100 XP', 'Tích lũy tổng cộng 100 XP.', 'mastery', 'common', 'star', 0, s.xp, 100),
    mk('xp-300', 'Học giả đại dương', 'Tích lũy tổng cộng 300 XP.', 'mastery', 'epic', 'gem', 0, s.xp, 300),
  ];
}
