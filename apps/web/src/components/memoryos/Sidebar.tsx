"use client";

import { useMemoryOs, type TabId } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  CalendarRange,
  Brain,
  BookOpen,
  MessageSquare,
  Users,
  FolderKanban,
  Settings,
  Shield,
  Menu,
  X,
} from "lucide-react";

const NAV: { id: TabId; label: string; icon: React.ElementType; hint?: string }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "timeline", label: "Timeline", icon: CalendarRange },
  { id: "memories", label: "Memories", icon: Brain },
  { id: "stories", label: "Stories", icon: BookOpen },
  { id: "ask", label: "Ask Your Life", icon: MessageSquare },
  { id: "people", label: "People", icon: Users },
  { id: "projects", label: "Projects", icon: FolderKanban },
  { id: "settings", label: "Settings", icon: Settings, hint: "Privacy & data sources" },
  { id: "audit", label: "Audit Log", icon: Shield },
];

export function Sidebar() {
  const { activeTab, setTab, user, sidebarOpen, setSidebarOpen } = useMemoryOs();

  return (
    <>
      {/* Mobile top bar */}
      <div className="md:hidden sticky top-0 z-40 flex items-center justify-between border-b bg-background/80 backdrop-blur px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="h-7 w-7 rounded-md bg-gradient-to-br from-primary to-primary/60 flex items-center justify-center text-primary-foreground font-bold text-sm">M</div>
          <span className="font-semibold tracking-tight">MemoryOS</span>
        </div>
        <Button variant="ghost" size="icon" onClick={() => setSidebarOpen(!sidebarOpen)} aria-label="Toggle menu">
          {sidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </Button>
      </div>

      {/* Backdrop on mobile */}
      {sidebarOpen && (
        <div
          className="md:hidden fixed inset-0 z-30 bg-black/40"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={cn(
          "z-40 md:sticky md:top-0 md:h-screen shrink-0 w-64 border-r bg-background/95 backdrop-blur",
          "flex flex-col",
          "fixed md:relative inset-y-0 left-0 transition-transform",
          sidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0",
        )}
      >
        <div className="hidden md:flex items-center gap-2 px-5 h-16 border-b">
          <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-primary to-primary/60 flex items-center justify-center text-primary-foreground font-bold">M</div>
          <div>
            <div className="font-semibold tracking-tight leading-none">MemoryOS</div>
            <div className="text-[10px] text-muted-foreground mt-0.5">Personal Life Memory</div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors",
                  active
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
                aria-current={active ? "page" : undefined}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="flex-1 text-left">{item.label}</span>
                {item.hint && (
                  <span className={cn("text-[10px] hidden lg:inline", active ? "text-primary-foreground/70" : "text-muted-foreground/60")}>
                    {item.hint}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t p-4 text-xs">
          <div className="font-medium truncate">{user?.name ?? "User"}</div>
          <div className="text-muted-foreground truncate">{user?.email}</div>
        </div>
      </aside>
    </>
  );
}
