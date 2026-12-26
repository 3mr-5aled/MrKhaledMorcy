"use client";

import {
  type LiveSession,
  statusClass,
  statusLabel,
} from "@/hooks/useSessions";
import { Clock } from "lucide-react";

interface SessionStatusBadgeProps {
  status: LiveSession["status"];
  size?: "sm" | "md";
}

export default function SessionStatusBadge({
  status,
  size = "sm",
}: SessionStatusBadgeProps) {
  const sizing =
    size === "md"
      ? "gap-1.5 px-3 py-1 text-xs"
      : "gap-1 px-2.5 py-0.5 text-[11px]";

  return (
    <span
      className={`inline-flex items-center rounded-full font-extrabold ${sizing} ${statusClass(status)}`}
    >
      {status === "Live" && (
        <span className="w-2 h-2 rounded-full bg-[#06D6A0] animate-pulse" />
      )}
      {status === "Upcoming" && (
        <Clock className={size === "md" ? "w-3.5 h-3.5" : "w-3 h-3"} />
      )}
      {statusLabel(status)}
    </span>
  );
}
