"use client";

import { useEffect, useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useMemoryOs } from "@/lib/store";
import { apiFetch } from "@/lib/use-api";
import { EventItem } from "./EventItem";
import { QuickAddMemory } from "./QuickAddMemory";
import { formatDay } from "@/lib/format";
import { Plus, ChevronLeft, ChevronRight, Calendar as CalendarIcon, Star, Users, Loader2 } from "lucide-react";

interface TimelineData {
  period: { start: string; end: string };
  events: Array<{
    id: string;
    title: string;
    description: string | null;
    eventType: string;
    startTime: string;
    endTime: string | null;
    importanceScore: number;
    confidenceScore: number;
    memoryDecision: string;
    sourceType: string;
    provenance: string;
    userMarkedImportant: boolean;
    entityLinks: Array<{ entity: { id: string; name: string; entityType: string } }>;
    media: Array<{ id: string; type: string; storageKey: string; mimeType: string }>;
  }>;
  stats: { total: number; meaningful: number; achievements: number; people: string[] };
}

export function Timeline() {
  const { selectedDay, setSelectedDay } = useMemoryOs();
  const [data, setData] = useState<TimelineData | null>(null);
  const [loading, setLoading] = useState(true);
  const [quickAdd, setQuickAdd] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await apiFetch<TimelineData>(`/api/timeline?day=${selectedDay}`);
      setData(d);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [selectedDay]);

  useEffect(() => {
    load();
  }, [load]);

  function shiftDay(delta: number) {
    const d = new Date(selectedDay);
    d.setDate(d.getDate() + delta);
    setSelectedDay(d.toISOString().slice(0, 10));
  }

  function goToday() {
    setSelectedDay(new Date().toISOString().slice(0, 10));
  }

  const dayDate = new Date(selectedDay + "T00:00:00");
  const isToday = selectedDay === new Date().toISOString().slice(0, 10);

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Timeline</h1>
          <p className="text-muted-foreground text-sm">{formatDay(dayDate)}{isToday && " (today)"}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => shiftDay(-1)} aria-label="Previous day">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Input
            type="date"
            value={selectedDay}
            onChange={(e) => setSelectedDay(e.target.value)}
            className="w-40"
          />
          <Button variant="outline" size="icon" onClick={() => shiftDay(1)} aria-label="Next day">
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button variant="outline" onClick={goToday}>
            <CalendarIcon className="h-4 w-4 mr-1" /> Today
          </Button>
          <Button onClick={() => setQuickAdd(true)}>
            <Plus className="h-4 w-4 mr-1" /> Add
          </Button>
        </div>
      </div>

      {data && data.stats.total > 0 && (
        <div className="flex flex-wrap gap-2 text-xs">
          <Badge variant="secondary">{data.stats.total} events</Badge>
          <Badge variant="default"><Star className="h-3 w-3 mr-1" />{data.stats.meaningful} meaningful</Badge>
          {data.stats.achievements > 0 && (
            <Badge variant="outline">{data.stats.achievements} achievement{data.stats.achievements > 1 ? "s" : ""}</Badge>
          )}
          {data.stats.people.length > 0 && (
            <Badge variant="outline"><Users className="h-3 w-3 mr-1" />{data.stats.people.length} {data.stats.people.length === 1 ? "person" : "people"}</Badge>
          )}
        </div>
      )}

      {/* Timeline body */}
      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : !data || data.events.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground mb-3">No events recorded for this day.</p>
            <Button onClick={() => setQuickAdd(true)}><Plus className="h-4 w-4 mr-1" />Add Memory</Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">{formatDay(dayDate)}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-0">
              {data.events.map((e) => (
                <EventItem key={e.id} event={e} onUpdated={load} />
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <QuickAddMemory open={quickAdd} onOpenChange={setQuickAdd} onSaved={load} />
    </div>
  );
}
