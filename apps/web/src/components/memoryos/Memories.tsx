"use client";

import { useEffect, useState, useCallback } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiFetch } from "@/lib/use-api";
import { Plus, Search, Trash2, AlertTriangle, Brain, Loader2, Star } from "lucide-react";
import { toast } from "sonner";
import { relativeTime } from "@/lib/format";

interface MemoryItem {
  id: string;
  memoryType: string;
  content: string;
  importance: number;
  confidence: number;
  source: string;
  hasConflict: boolean;
  conflictNote: string | null;
  createdAt: string;
  lastActivityAt: string;
  entityLinks?: Array<{ entity: { id: string; name: string; entityType: string } }>;
  event?: { id: string; title: string; startTime: string } | null;
}

const MEMORY_TYPE_LABELS: Record<string, string> = {
  episodic: "Episodic",
  semantic: "Semantic",
  relationship: "Relationship",
  preference: "Preference",
  milestone: "Milestone",
  fact: "Fact",
};

export function Memories() {
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<MemoryItem | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await apiFetch<{ memories: MemoryItem[] }>("/api/memories?limit=200");
      setMemories(d?.memories ?? []);
    } catch {
      // handled by apiFetch toast
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function search() {
    setLoading(true);
    try {
      if (!query.trim()) {
        await load();
        return;
      }
      const d = await apiFetch<{ results: Array<{ type: string; id: string; content: string; score: number }> }>(
        "/api/search",
        { method: "POST", body: JSON.stringify({ query, limit: 50 }) },
      );
      const resultIds = (d?.results ?? []).filter((r) => r.type === "memory").map((r) => r.id);
      const all = await apiFetch<{ memories: MemoryItem[] }>("/api/memories?limit=200");
      setMemories((all?.memories ?? []).filter((m) => resultIds.includes(m.id)));
    } catch {
      // toast handled
    } finally {
      setLoading(false);
    }
  }

  const filtered = memories.filter((m) => filterType === "all" || m.memoryType === filterType);

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Memories</h1>
          <p className="text-muted-foreground text-sm">Long-term, durable representations of your life.</p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4 mr-1" /> New Memory
        </Button>
      </div>

      <div className="flex gap-2">
        <Input
          placeholder="Search your memories…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && search()}
        />
        <Select value={filterType} onValueChange={setFilterType}>
          <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            {Object.entries(MEMORY_TYPE_LABELS).map(([k, v]) => (
              <SelectItem key={k} value={k}>{v}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button variant="outline" onClick={search}>
          <Search className="h-4 w-4" />
        </Button>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Brain className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
            <p className="text-muted-foreground">No memories found. Add your first memory above.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 gap-3">
          {filtered.map((m) => (
            <Card key={m.id} className="hover:shadow-md transition-shadow cursor-pointer" onClick={() => setSelected(m)}>
              <CardContent className="p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="outline" className="text-[10px]">{MEMORY_TYPE_LABELS[m.memoryType] ?? m.memoryType}</Badge>
                  <div className="flex items-center gap-1">
                    {m.hasConflict && (
                      <Badge variant="destructive" className="text-[10px]">
                        <AlertTriangle className="h-3 w-3 mr-0.5" /> Conflict
                      </Badge>
                    )}
                    {m.importance >= 0.7 && (
                      <Star className="h-3 w-3 text-amber-500 fill-amber-500" />
                    )}
                  </div>
                </div>
                <p className="text-sm line-clamp-3">{m.content}</p>
                <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                  <Badge variant="secondary" className="text-[10px]">{m.source}</Badge>
                  <span>{relativeTime(m.lastActivityAt)}</span>
                  {m.event && <span className="truncate">· {m.event.title}</span>}
                </div>
                {m.entityLinks && m.entityLinks.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {m.entityLinks.slice(0, 4).map((el) => (
                      <span key={el.entity.id} className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                        {el.entity.name}
                      </span>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <CreateMemoryDialog open={createOpen} onOpenChange={setCreateOpen} onSaved={load} />
      <MemoryDetailDialog memory={selected} onClose={() => setSelected(null)} onSaved={load} />
    </div>
  );
}

function CreateMemoryDialog({ open, onOpenChange, onSaved }: { open: boolean; onOpenChange: (b: boolean) => void; onSaved: () => void }) {
  const [content, setContent] = useState("");
  const [memoryType, setMemoryType] = useState("episodic");
  const [importance, setImportance] = useState(0.7);
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!content.trim()) {
      toast.error("Content is required");
      return;
    }
    setSaving(true);
    try {
      await apiFetch("/api/memories", {
        method: "POST",
        body: JSON.stringify({ content, memoryType, importance }),
      });
      toast.success("Memory created");
      onOpenChange(false);
      setContent("");
      onSaved();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New memory</DialogTitle>
          <DialogDescription>Add anything you want to remember. The system will detect conflicts with existing memories.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <Textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="What do you want to remember?"
            rows={4}
            autoFocus
          />
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Type</label>
              <Select value={memoryType} onValueChange={setMemoryType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(MEMORY_TYPE_LABELS).map(([k, v]) => (
                    <SelectItem key={k} value={k}>{v}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Importance: {(importance * 100).toFixed(0)}%</label>
              <input
                type="range"
                min={0}
                max={1}
                step={0.1}
                value={importance}
                onChange={(e) => setImportance(parseFloat(e.target.value))}
                className="w-full"
              />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={save} disabled={saving}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function MemoryDetailDialog({ memory, onClose, onSaved }: {
  memory: MemoryItem | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setContent(memory?.content ?? "");
  }, [memory]);

  if (!memory) return null;

  async function save() {
    if (!memory) return;
    setSaving(true);
    try {
      await apiFetch(`/api/memories/${memory.id}`, {
        method: "PATCH",
        body: JSON.stringify({ content }),
      });
      toast.success("Memory updated");
      onClose();
      onSaved();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function del() {
    if (!memory) return;
    if (!confirm("Delete this memory?")) return;
    try {
      await apiFetch(`/api/memories/${memory.id}`, { method: "DELETE" });
      toast.success("Memory deleted");
      onClose();
      onSaved();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    }
  }

  return (
    <Dialog open={!!memory} onOpenChange={(b) => !b && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Memory</DialogTitle>
          <DialogDescription>
            {MEMORY_TYPE_LABELS[memory.memoryType]} · {memory.source} · {relativeTime(memory.lastActivityAt)}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <Textarea value={content} onChange={(e) => setContent(e.target.value)} rows={6} />
          {memory.hasConflict && (
            <div className="flex items-start gap-2 p-2 rounded border border-destructive/30 bg-destructive/5 text-xs">
              <AlertTriangle className="h-4 w-4 text-destructive mt-0.5 shrink-0" />
              <div>
                <div className="font-medium text-destructive">This memory conflicts with another</div>
                <div className="text-muted-foreground">{memory.conflictNote ?? "Resolve by editing this memory or the conflicting one."}</div>
              </div>
            </div>
          )}
          {memory.entityLinks && memory.entityLinks.length > 0 && (
            <div>
              <div className="text-xs text-muted-foreground mb-1">Linked entities:</div>
              <div className="flex flex-wrap gap-1">
                {memory.entityLinks.map((el) => (
                  <Badge key={el.entity.id} variant="secondary" className="text-[10px]">
                    {el.entity.name} ({el.entity.entityType})
                  </Badge>
                ))}
              </div>
            </div>
          )}
          {memory.event && (
            <div className="text-xs">
              <span className="text-muted-foreground">Linked event: </span>
              <span className="font-medium">{memory.event.title}</span>
            </div>
          )}
        </div>
        <DialogFooter className="flex !justify-between">
          <Button variant="destructive" size="sm" onClick={del}>
            <Trash2 className="h-3.5 w-3.5 mr-1" /> Delete
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>Close</Button>
            <Button onClick={save} disabled={saving}>Save</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
