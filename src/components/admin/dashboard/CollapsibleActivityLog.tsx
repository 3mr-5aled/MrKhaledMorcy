"use client";

import { ChevronDown, Clock, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

export interface DashboardActivityItem {
  id: string;
  action: string;
  userName: string;
  message: string;
  createdAt: string;
}

function ActivityActionIcon({ action }: { action: string }) {
  if (action === "CREATE") {
    return (
      <span className="w-8 h-8 rounded-xl bg-[#06D6A0]/15 text-[#06D6A0] flex items-center justify-center flex-shrink-0">
        <Plus className="w-4 h-4" />
      </span>
    );
  }
  if (action === "DELETE") {
    return (
      <span className="w-8 h-8 rounded-xl bg-[#EF476F]/15 text-[#EF476F] flex items-center justify-center flex-shrink-0">
        <Trash2 className="w-4 h-4" />
      </span>
    );
  }
  return (
    <span className="w-8 h-8 rounded-xl bg-[#1B9AAA]/15 text-[#1B9AAA] flex items-center justify-center flex-shrink-0">
      <Pencil className="w-4 h-4" />
    </span>
  );
}

export default function CollapsibleActivityLog({
  activities,
}: {
  activities: DashboardActivityItem[];
}) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <section className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-controls="admin-recent-activities"
        className="w-full px-5 py-4 flex items-center justify-between hover:bg-gray-50/70 transition-colors"
      >
        <span className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-xl bg-gray-100 text-gray-600 flex items-center justify-center">
            <Clock className="w-5 h-5" />
          </span>
          <span className="font-extrabold text-[#1A1A1A]">
            النشاط الأخير على الموقع
          </span>
          <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 text-xs font-bold">
            {activities.length}
          </span>
        </span>
        <ChevronDown
          className={`w-5 h-5 text-gray-400 transition-transform duration-200 ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {isOpen && (
        <div
          id="admin-recent-activities"
          className="px-5 pb-5 pt-3 border-t border-gray-100 space-y-2.5"
        >
          {activities.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-4">
              لا توجد أنشطة حديثة لعرضها
            </p>
          ) : (
            activities.map((activity) => (
              <div
                key={activity.id}
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-3 rounded-2xl bg-gray-50"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <ActivityActionIcon action={activity.action} />
                  <p className="text-sm text-[#1A1A1A] truncate">
                    <span className="font-bold">{activity.userName}</span>{" "}
                    <span className="text-gray-600">{activity.message}</span>
                  </p>
                </div>
                <span className="text-xs font-semibold text-gray-400 flex-shrink-0 mr-11 sm:mr-0">
                  {activity.createdAt}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </section>
  );
}
