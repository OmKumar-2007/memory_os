// MemoryOS — event type metadata (icons, colors, labels)

import {
  Briefcase,
  GraduationCap,
  Trophy,
  Users,
  Film,
  Plane,
  ShoppingBag,
  Mail,
  HeartPulse,
  Sparkle,
  Flag,
  Smile,
  Laugh,
  CircleHelp,
} from "lucide-react";
import type { EventType } from "@/lib/types";

interface EventMeta {
  label: string;
  icon: React.ElementType;
  color: string; // tailwind text-color
  bg: string;     // tailwind bg-color (with opacity)
}

export const EVENT_TYPE_META: Record<string, EventMeta> = {
  work: { label: "Work", icon: Briefcase, color: "text-blue-600 dark:text-blue-400", bg: "bg-blue-500/10" },
  learning: { label: "Learning", icon: GraduationCap, color: "text-purple-600 dark:text-purple-400", bg: "bg-purple-500/10" },
  achievement: { label: "Achievement", icon: Trophy, color: "text-amber-600 dark:text-amber-400", bg: "bg-amber-500/10" },
  social: { label: "Social", icon: Users, color: "text-pink-600 dark:text-pink-400", bg: "bg-pink-500/10" },
  entertainment: { label: "Entertainment", icon: Film, color: "text-indigo-600 dark:text-indigo-400", bg: "bg-indigo-500/10" },
  travel: { label: "Travel", icon: Plane, color: "text-teal-600 dark:text-teal-400", bg: "bg-teal-500/10" },
  purchase: { label: "Purchase", icon: ShoppingBag, color: "text-orange-600 dark:text-orange-400", bg: "bg-orange-500/10" },
  communication: { label: "Communication", icon: Mail, color: "text-cyan-600 dark:text-cyan-400", bg: "bg-cyan-500/10" },
  health: { label: "Health", icon: HeartPulse, color: "text-red-600 dark:text-red-400", bg: "bg-red-500/10" },
  personal: { label: "Personal", icon: Sparkle, color: "text-fuchsia-600 dark:text-fuchsia-400", bg: "bg-fuchsia-500/10" },
  milestone: { label: "Milestone", icon: Flag, color: "text-emerald-600 dark:text-emerald-400", bg: "bg-emerald-500/10" },
  embarrassing: { label: "Embarrassing", icon: Smile, color: "text-rose-600 dark:text-rose-400", bg: "bg-rose-500/10" },
  funny: { label: "Funny", icon: Laugh, color: "text-yellow-600 dark:text-yellow-400", bg: "bg-yellow-500/10" },
  career: { label: "Career", icon: Trophy, color: "text-green-600 dark:text-green-400", bg: "bg-green-500/10" },
  other: { label: "Other", icon: CircleHelp, color: "text-muted-foreground", bg: "bg-muted" },
};

export function getEventMeta(type: string): EventMeta {
  return EVENT_TYPE_META[type] ?? EVENT_TYPE_META.other;
}
