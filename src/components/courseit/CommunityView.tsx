import { useMemo } from "react";
import { CopyPlus, Download, Upload, Users } from "lucide-react";
import { getCommunityRoadmaps } from "../../data/communityRoadmaps";
import type { CourseItem } from "../../types/courseit";

interface CommunityViewProps {
  onCloneRoadmap: (course: CourseItem) => void;
  onExportAll: () => void;
  onImportJson: (raw: string) => void;
}

export function CommunityView({
  onCloneRoadmap,
  onExportAll,
  onImportJson,
}: CommunityViewProps) {
  const roadmaps = useMemo(() => getCommunityRoadmaps(), []);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-5 pt-4 pb-28 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#1E2019] dark:text-[#F2F2EC]">
            Community Roadmaps
          </h1>
          <p className="text-xs text-[#626656] dark:text-[#A5AA98]">
            Clone curated study tracks directly into your library or share JSON packs.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onExportAll}
            className="min-h-[42px] px-3.5 rounded-full bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Export
          </button>
          <label className="min-h-[42px] px-3.5 rounded-full bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            Import
            <input
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => {
                  if (typeof reader.result === "string") onImportJson(reader.result);
                };
                reader.readAsText(file);
                e.target.value = "";
              }}
            />
          </label>
        </div>
      </div>

      <div className="space-y-3.5">
        {roadmaps.map((rm) => (
          <article
            key={rm.id}
            className="bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] rounded-3xl overflow-hidden shadow-sm"
          >
            <div className="relative h-36 bg-[#181A14]">
              <img
                src={rm.course.thumbnailUrl}
                alt={rm.title}
                className="w-full h-full object-cover opacity-85"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#141612]/90 via-[#141612]/30 to-transparent" />
              <div className="absolute top-3 left-3 flex items-center gap-1.5">
                <span className="px-2.5 py-0.5 rounded-full bg-[#4E5E2A] text-white text-[10px] font-bold">
                  {rm.category}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-black/60 text-white text-[10px] font-semibold">
                  {rm.level}
                </span>
              </div>
              <div className="absolute bottom-3 left-4 right-4 text-white">
                <h2 className="text-lg font-bold leading-snug">{rm.title}</h2>
              </div>
            </div>

            <div className="p-4 space-y-3">
              <p className="text-sm text-[#626656] dark:text-[#A5AA98] leading-relaxed">
                {rm.summary}
              </p>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3 text-xs font-medium text-[#626656] dark:text-[#A5AA98]">
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-[#4E5E2A] dark:text-[#8FA553]" />
                    {rm.learnerCount}
                  </span>
                  <span>{rm.estimatedDays} day{rm.estimatedDays === 1 ? "" : "s"}</span>
                  <span>{rm.course.lessons.length} lessons</span>
                </div>

                <button
                  type="button"
                  onClick={() => onCloneRoadmap(rm.course)}
                  className="min-h-[44px] px-4 rounded-full bg-[#4E5E2A] hover:bg-[#3F4C22] dark:bg-[#8FA553] text-white dark:text-[#141612] text-xs font-bold inline-flex items-center gap-1.5 transition"
                >
                  <CopyPlus className="w-4 h-4" />
                  Clone to My Courses
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
