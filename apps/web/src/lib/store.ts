"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export type TabId =
  | "dashboard"
  | "timeline"
  | "memories"
  | "stories"
  | "ask"
  | "people"
  | "projects"
  | "settings"
  | "audit";

interface MemoryOsState {
  // Auth
  user: { id: string; email: string; name: string | null; timezone: string } | null;
  setUser: (u: MemoryOsState["user"]) => void;

  // Navigation
  activeTab: TabId;
  setTab: (t: TabId) => void;

  // Selected day on the timeline
  selectedDay: string; // YYYY-MM-DD
  setSelectedDay: (d: string) => void;

  // Sidebar open on mobile
  sidebarOpen: boolean;
  setSidebarOpen: (b: boolean) => void;
}

export const useMemoryOs = create<MemoryOsState>()(
  persist(
    (set) => ({
      user: null,
      setUser: (u) => set({ user: u }),
      activeTab: "dashboard",
      setTab: (t) => set({ activeTab: t, sidebarOpen: false }),
      selectedDay: new Date().toISOString().slice(0, 10),
      setSelectedDay: (d) => set({ selectedDay: d }),
      sidebarOpen: false,
      setSidebarOpen: (b) => set({ sidebarOpen: b }),
    }),
    {
      name: "memoryos-ui",
      partialize: (s) => ({ selectedDay: s.selectedDay, activeTab: s.activeTab }),
    },
  ),
);
