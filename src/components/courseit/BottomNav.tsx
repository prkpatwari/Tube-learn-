import { BookOpen, Home, NotebookPen, Plus, Users } from "lucide-react";
import type { NavTab } from "../../types/courseit";

interface BottomNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: Exclude<NavTab, "player">) => void;
  onNewCourse: () => void;
}

export function BottomNav({ activeTab, onSelectTab, onNewCourse }: BottomNavProps) {
  const isCoursesActive = activeTab === "courses" || activeTab === "player";

  const itemClass = (active: boolean) =>
    `flex-1 min-h-[52px] flex flex-col items-center justify-center gap-1 transition ${
      active
        ? "text-[#4E5E2A] dark:text-[#8FA553]"
        : "text-[#626656] dark:text-[#A5AA98] hover:text-[#1E2019] dark:hover:text-[#F2F2EC]"
    }`;

  return (
    <nav
      aria-label="Primary navigation"
      className="fixed bottom-0 inset-x-0 z-30 bg-[#F7F6F0]/98 dark:bg-[#141612]/98 backdrop-blur-md border-t border-[#E5E4DC] dark:border-[#2E3328] pb-safe"
    >
      <div className="max-w-lg mx-auto px-2 h-[68px] flex items-center justify-between gap-1 relative">
        <button
          type="button"
          onClick={() => onSelectTab("today")}
          aria-current={activeTab === "today" ? "page" : undefined}
          className={itemClass(activeTab === "today")}
        >
          <span
            className={`px-3.5 py-1 rounded-full flex items-center justify-center transition ${
              activeTab === "today" ? "bg-[#E8EDD9] dark:bg-[#252A20]" : ""
            }`}
          >
            <Home className="w-5 h-5" strokeWidth={activeTab === "today" ? 2.3 : 1.9} />
          </span>
          <span className={`text-[11px] leading-none ${activeTab === "today" ? "font-semibold" : "font-medium"}`}>
            Today
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab("courses")}
          aria-current={isCoursesActive ? "page" : undefined}
          className={itemClass(isCoursesActive)}
        >
          <span
            className={`px-3.5 py-1 rounded-full flex items-center justify-center transition ${
              isCoursesActive ? "bg-[#E8EDD9] dark:bg-[#252A20]" : ""
            }`}
          >
            <BookOpen className="w-5 h-5" strokeWidth={isCoursesActive ? 2.3 : 1.9} />
          </span>
          <span className={`text-[11px] leading-none ${isCoursesActive ? "font-semibold" : "font-medium"}`}>
            Courses
          </span>
        </button>

        <button
          type="button"
          onClick={onNewCourse}
          aria-label="Create new course"
          className="flex flex-col items-center justify-center -mt-6 px-2 shrink-0 group"
        >
          <span className="w-[54px] h-[54px] rounded-[18px] bg-[#4E5E2A] group-hover:bg-[#3F4C22] dark:bg-[#8FA553] dark:group-hover:bg-[#7f9447] text-white dark:text-[#141612] shadow-lg shadow-[#4E5E2A]/25 flex items-center justify-center border-4 border-[#F7F6F0] dark:border-[#141612] transition transform group-active:scale-95">
            <Plus className="w-7 h-7" strokeWidth={2.5} />
          </span>
          <span className="text-[11px] font-semibold text-[#4E5E2A] dark:text-[#8FA553] mt-1 leading-none">
            New
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab("community")}
          aria-current={activeTab === "community" ? "page" : undefined}
          className={itemClass(activeTab === "community")}
        >
          <span
            className={`px-3.5 py-1 rounded-full flex items-center justify-center transition ${
              activeTab === "community" ? "bg-[#E8EDD9] dark:bg-[#252A20]" : ""
            }`}
          >
            <Users className="w-5 h-5" strokeWidth={activeTab === "community" ? 2.3 : 1.9} />
          </span>
          <span className={`text-[11px] leading-none ${activeTab === "community" ? "font-semibold" : "font-medium"}`}>
            Community
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab("notes")}
          aria-current={activeTab === "notes" ? "page" : undefined}
          className={itemClass(activeTab === "notes")}
        >
          <span
            className={`px-3.5 py-1 rounded-full flex items-center justify-center transition ${
              activeTab === "notes" ? "bg-[#E8EDD9] dark:bg-[#252A20]" : ""
            }`}
          >
            <NotebookPen className="w-5 h-5" strokeWidth={activeTab === "notes" ? 2.3 : 1.9} />
          </span>
          <span className={`text-[11px] leading-none ${activeTab === "notes" ? "font-semibold" : "font-medium"}`}>
            Notes
          </span>
        </button>
      </div>
    </nav>
  );
}
