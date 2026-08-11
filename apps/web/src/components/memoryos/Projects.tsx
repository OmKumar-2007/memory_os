"use client";

import { useEffect, useState, useCallback } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { apiFetch } from "@/lib/use-api";
import { Loader2, FolderKanban } from "lucide-react";
import { formatShort } from "@/lib/format";

interface ProjectItem {
  id: string;
  name: string;
  description: string | null;
  status: string;
  startedAt: string | null;
  eventCount: number;
  entityId: string;
}

const STATUS_COLORS: Record<string, string> = {
  active: "default",
  paused: "secondary",
  completed: "outline",
  abandoned: "outline",
};

export function Projects() {
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await apiFetch<{ projects: ProjectItem[] }>("/api/projects");
      setProjects(d?.projects ?? []);
    } catch {
      // handled
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Projects</h1>
        <p className="text-muted-foreground text-sm">Projects you've worked on, inferred from your activity.</p>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : projects.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <FolderKanban className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
            <p className="text-muted-foreground">No projects recorded yet.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 gap-3">
          {projects.map((p) => (
            <Card key={p.id}>
              <CardContent className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-medium">{p.name}</div>
                  <Badge variant={(STATUS_COLORS[p.status] as "default" | "secondary" | "outline") ?? "outline"} className="text-[10px]">
                    {p.status}
                  </Badge>
                </div>
                {p.description && <p className="text-sm text-muted-foreground line-clamp-2">{p.description}</p>}
                <div className="flex items-center gap-3 text-[11px] text-muted-foreground pt-1 border-t">
                  {p.startedAt && <span>Started {formatShort(p.startedAt)}</span>}
                  {p.eventCount > 0 && <span>{p.eventCount} events</span>}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
