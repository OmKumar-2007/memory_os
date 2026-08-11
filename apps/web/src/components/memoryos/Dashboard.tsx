"use client";

import { useEffect, useState, useCallback } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useMemoryOs } from "@/lib/store";
import { apiFetch } from "@/lib/use-api";
import { EventType, EVENT_TYPE_META } from "@/lib/event-meta";
import { QuickAddMemory } from "./QuickAddMemory";
import { EventItem } from "./EventItem";
import { formatTime, formatDay } from "@/lib/format";
import { Plus, Sparkles, MessageSquare, Calendar, Star, Users, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface DashboardData {
  user: { id: string; name: string | null; email: string; timezone: string };
  greeting: string;
  stats: {
    todayEvents: number;
    meaningfulMoments: number;
    achievements: number;
    peopleToday: string[];
    weekEvents: number;
  };
  todayTimeline: Array<{
    id: string;
    title: string;
    description: string | null;
    eventType: string;
    startTime: string;
    endTime: string | null;
    importanceScore: number;
    memoryDecision: string;
    entityLinks: Array<{ entity: { id: string; name: string; entityType: string } }>;
  }>;
  todayMemories: Array<{ id: string; content: string; memoryType: string; createdAt: string }>;
  people: Array<{ id: string; name: string }>;
  projects: Array<{ id: string; name: string; status: string }>;
  recentStories: Array<{ id: string; title: string; storyType: string; periodStart: string }>;
}

export function Dashboard() {
  const { user, setTab, setSelectedDay } = useMemoryOs();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [quickAdd, setQuickAdd] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await apiFetch<DashboardData>("/api/dashboard");
      setData(d);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load dashboard");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!data) return null;

  const todayLabel = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
          {data.greeting}, {user?.name ?? "friend"}.
        </h1>
        <p className="text-muted-foreground text-sm">{todayLabel} · {data.stats.weekEvents} events this week</p>
      </div>

      {/* Quick stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard icon={Calendar} label="Today's events" value={data.stats.todayEvents} tone="default" />
        <StatCard icon={Star} label="Meaningful moments" value={data.stats.meaningfulMoments} tone="primary" />
        <StatCard icon={Sparkles} label="Achievements" value={data.stats.achievements} tone="accent" />
        <StatCard icon={Users} label="People today" value={data.stats.peopleToday.length} tone="default" />
      </div>

      {/* Action bar */}
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => setQuickAdd(true)}>
          <Plus className="h-4 w-4 mr-1" /> Add Memory
        </Button>
        <Button variant="outline" onClick={() => setTab("ask")}>
          <MessageSquare className="h-4 w-4 mr-1" /> Ask Your Life
        </Button>
        <Button variant="outline" onClick={() => { setSelectedDay(new Date().toISOString().slice(0, 10)); setTab("timeline"); }}>
          <Calendar className="h-4 w-4 mr-1" /> Today's Timeline
        </Button>
        <Button variant="outline" onClick={() => setTab("stories")}>
          <Sparkles className="h-4 w-4 mr-1" /> Stories
        </Button>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Today timeline */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-lg">Today</CardTitle>
            <CardDescription>
              {data.todayTimeline.length === 0
                ? "No events recorded yet today. Add a memory or browse normally with the extension."
                : `${data.todayTimeline.length} events · ${data.stats.meaningfulMoments} meaningful`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {data.todayTimeline.length === 0 ? (
              <EmptyState
                title="Today is a blank page"
                desc="Install the browser extension or use 'Add Memory' to start filling it in."
                cta={<Button size="sm" onClick={() => setQuickAdd(true)}><Plus className="h-3 w-3 mr-1" />Add Memory</Button>}
              />
            ) : (
              <div className="space-y-3">
                {data.todayTimeline.map((e) => (
                  <EventItem key={e.id} event={e} onUpdated={load} />
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right rail: people + projects + recent stories */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">People</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              {data.people.length === 0 ? (
                <p className="text-xs text-muted-foreground">No people yet.</p>
              ) : (
                data.people.slice(0, 6).map((p) => (
                  <button
                    key={p.id}
                    onClick={() => setTab("people")}
                    className="w-full text-left text-sm px-2 py-1.5 rounded hover:bg-muted transition-colors truncate"
                  >
                    {p.name}
                  </button>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Projects</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              {data.projects.length === 0 ? (
                <p className="text-xs text-muted-foreground">No projects yet.</p>
              ) : (
                data.projects.slice(0, 6).map((p) => (
                  <button
                    key={p.id}
                    onClick={() => setTab("projects")}
                    className="w-full text-left text-sm px-2 py-1.5 rounded hover:bg-muted transition-colors flex items-center justify-between gap-2"
                  >
                    <span className="truncate">{p.name}</span>
                    <Badge variant={p.status === "active" ? "default" : "secondary"} className="text-[10px]">
                      {p.status}
                    </Badge>
                  </button>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Recent stories</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              {data.recentStories.length === 0 ? (
                <p className="text-xs text-muted-foreground">No stories yet. Generate one in the Stories tab.</p>
              ) : (
                data.recentStories.slice(0, 5).map((s) => (
                  <button
                    key={s.id}
                    onClick={() => setTab("stories")}
                    className="w-full text-left text-sm px-2 py-1.5 rounded hover:bg-muted transition-colors truncate"
                  >
                    <Badge variant="outline" className="text-[10px] mr-1.5">{s.storyType}</Badge>
                    {s.title}
                  </button>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <QuickAddMemory open={quickAdd} onOpenChange={setQuickAdd} onSaved={load} />
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: React.ElementType;
  label: string;
  value: number;
  tone: "default" | "primary" | "accent";
}) {
  return (
    <Card>
      <CardContent className="p-4 flex items-center gap-3">
        <div
          className={
            "h-9 w-9 rounded-lg flex items-center justify-center " +
            (tone === "primary"
              ? "bg-primary/10 text-primary"
              : tone === "accent"
              ? "bg-accent/10 text-accent-foreground"
              : "bg-muted text-muted-foreground")
          }
        >
          <Icon className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <div className="text-xl font-semibold tabular-nums leading-none">{value}</div>
          <div className="text-[11px] text-muted-foreground mt-1 truncate">{label}</div>
        </div>
      </CardContent>
    </Card>
  );
}

function EmptyState({ title, desc, cta }: { title: string; desc: string; cta?: React.ReactNode }) {
  return (
    <div className="text-center py-8 px-4 rounded-lg border border-dashed">
      <p className="font-medium text-sm">{title}</p>
      <p className="text-xs text-muted-foreground mt-1 mb-3">{desc}</p>
      {cta}
    </div>
  );
}
