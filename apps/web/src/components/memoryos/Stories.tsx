"use client";

import { useEffect, useState, useCallback } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/use-api";
import { toast } from "sonner";
import { Sparkles, Loader2, BookOpen, Calendar, FileText } from "lucide-react";
import { formatShort } from "@/lib/format";

interface StoryItem {
  id: string;
  storyType: string;
  periodStart: string;
  periodEnd: string;
  title: string;
  content: string;
  style: string;
  createdAt: string;
}

const STORY_STYLES = [
  { value: "narrative", label: "Narrative" },
  { value: "concise", label: "Concise" },
  { value: "funny", label: "Funny" },
  { value: "reflective", label: "Reflective" },
  { value: "raw_timeline", label: "Raw timeline" },
];

const STORY_TYPES = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly" },
];

export function Stories() {
  const [stories, setStories] = useState<StoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<StoryItem | null>(null);
  const [genType, setGenType] = useState("weekly");
  const [genDate, setGenDate] = useState(new Date().toISOString().slice(0, 10));
  const [genStyle, setGenStyle] = useState("narrative");
  const [generating, setGenerating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await apiFetch<{ stories: StoryItem[] }>("/api/stories");
      setStories(d?.stories ?? []);
      if (!selected && d?.stories?.length) setSelected(d.stories[0]);
    } catch {
      // handled
    } finally {
      setLoading(false);
    }
  }, [selected]);

  useEffect(() => {
    load();
  }, [load]);

  async function generate() {
    setGenerating(true);
    try {
      const d = await apiFetch<{ id: string; content: string }>("/api/stories/generate", {
        method: "POST",
        body: JSON.stringify({
          storyType: genType,
          date: new Date(genDate).toISOString(),
          style: genStyle,
        }),
      });
      if (d?.id) {
        toast.success("Story generated");
        await load();
        const fresh = stories.find((s) => s.id === d.id);
        if (fresh) setSelected(fresh);
      } else if (d?.content) {
        toast.success("Generated (preview only)");
        setSelected({
          id: "preview",
          storyType: genType,
          periodStart: genDate,
          periodEnd: genDate,
          title: "Preview",
          content: d.content,
          style: genStyle,
          createdAt: new Date().toISOString(),
        });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Generation failed");
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Stories</h1>
        <p className="text-muted-foreground text-sm">Coherent narratives generated from your recorded events. Evidence-only — never fabricated.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Generate a story</CardTitle>
          <CardDescription>Pick a period and style. The system uses only your recorded evidence.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-3 items-end">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Period</label>
              <Select value={genType} onValueChange={setGenType}>
                <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STORY_TYPES.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Date</label>
              <Input type="date" value={genDate} onChange={(e) => setGenDate(e.target.value)} className="w-40" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Style</label>
              <Select value={genStyle} onValueChange={setGenStyle}>
                <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STORY_STYLES.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <Button onClick={generate} disabled={generating}>
              {generating ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Sparkles className="h-4 w-4 mr-2" />}
              Generate
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid lg:grid-cols-3 gap-4">
        {/* Story list */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-sm">Saved stories</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 max-h-[600px] overflow-y-auto">
            {loading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : stories.length === 0 ? (
              <p className="text-xs text-muted-foreground py-8 text-center">No stories yet. Generate one above.</p>
            ) : (
              stories.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setSelected(s)}
                  className={`w-full text-left p-2 rounded text-sm transition-colors ${
                    selected?.id === s.id ? "bg-primary/10" : "hover:bg-muted"
                  }`}
                >
                  <div className="flex items-center gap-2 mb-0.5">
                    <Badge variant="outline" className="text-[10px]">{s.storyType}</Badge>
                    <span className="text-[10px] text-muted-foreground">{formatShort(s.periodStart)}</span>
                  </div>
                  <div className="truncate font-medium">{s.title}</div>
                </button>
              ))
            )}
          </CardContent>
        </Card>

        {/* Story content */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-start justify-between gap-2">
              <div>
                <CardTitle className="text-lg">{selected?.title ?? "Select a story"}</CardTitle>
                {selected && (
                  <CardDescription>
                    {formatShort(selected.periodStart)} → {formatShort(selected.periodEnd)} · {selected.style} style
                  </CardDescription>
                )}
              </div>
              {selected && (
                <div className="flex gap-1">
                  <Badge variant="secondary">{selected.storyType}</Badge>
                </div>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {!selected ? (
              <div className="text-center py-12">
                <BookOpen className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                <p className="text-muted-foreground text-sm">Generate or select a story to read.</p>
              </div>
            ) : (
              <div className="prose prose-sm dark:prose-invert max-w-none">
                {selected.content.split("\n").map((line, i) => (
                  <p key={i} className="leading-relaxed mb-3 whitespace-pre-wrap">{line}</p>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
