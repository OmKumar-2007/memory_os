"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { getEventMeta } from "@/lib/event-meta";
import { formatTime } from "@/lib/format";
import { apiFetch } from "@/lib/use-api";
import { toast } from "sonner";
import {
  MoreVertical,
  Star,
  Pencil,
  Trash2,
  ShieldCheck,
  Eye,
  Clock,
} from "lucide-react";

interface EntityLink {
  entity: { id: string; name: string; entityType: string };
  role: string;
}

interface EventItemData {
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
  provenance?: string;
  userMarkedImportant?: boolean;
  entityLinks?: EntityLink[];
  media?: Array<{ id: string; type: string; storageKey: string; mimeType: string }>;
}

export function EventItem({ event, onUpdated, compact }: { event: EventItemData; onUpdated?: () => void; compact?: boolean }) {
  const meta = getEventMeta(event.eventType);
  const Icon = meta.icon;
  const [editOpen, setEditOpen] = useState(false);
  const [provenanceOpen, setProvenanceOpen] = useState(false);

  async function patch(patch: Record<string, unknown>, msg: string) {
    try {
      await apiFetch(`/api/events/${event.id}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      toast.success(msg);
      onUpdated?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    }
  }

  async function del() {
    if (!confirm("Delete this event? This cannot be undone.")) return;
    try {
      await apiFetch(`/api/events/${event.id}`, { method: "DELETE" });
      toast.success("Event deleted");
      onUpdated?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    }
  }

  return (
    <div className="flex gap-3 group">
      <div className="flex flex-col items-center pt-1">
        <div className={`h-8 w-8 rounded-full flex items-center justify-center ${meta.bg}`}>
          <Icon className={`h-4 w-4 ${meta.color}`} />
        </div>
        {!compact && <div className="w-px flex-1 bg-border mt-1" />}
      </div>
      <div className="flex-1 min-w-0 pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs text-muted-foreground font-mono tabular-nums">{formatTime(event.startTime)}</span>
              <Badge variant="outline" className={`text-[10px] ${meta.color} border-current/20`}>{meta.label}</Badge>
              {event.userMarkedImportant && <Star className="h-3 w-3 text-amber-500 fill-amber-500" />}
              {event.memoryDecision === "important" && (
                <Badge variant="default" className="text-[10px]">important</Badge>
              )}
            </div>
            <div className="font-medium text-sm mt-0.5">{event.title}</div>
            {event.description && (
              <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{event.description}</p>
            )}
            {event.entityLinks && event.entityLinks.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-1.5">
                {event.entityLinks.slice(0, 5).map((el) => (
                  <span
                    key={el.entity.id}
                    className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground"
                  >
                    {el.entity.name}
                  </span>
                ))}
              </div>
            )}
            {event.media && event.media.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {event.media.filter((m) => m.type === "image").slice(0, 3).map((m) => (
                  <img
                    key={m.id}
                    src={`/api/media/${m.storageKey.replace(/\//g, "__")}`}
                    alt=""
                    className="h-14 w-14 object-cover rounded"
                  />
                ))}
              </div>
            )}
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => patch({ userMarkedImportant: !event.userMarkedImportant }, event.userMarkedImportant ? "Unstarred" : "Marked important")}>
                <Star className="h-3.5 w-3.5 mr-2" />
                {event.userMarkedImportant ? "Unmark important" : "Mark important"}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setEditOpen(true)}>
                <Pencil className="h-3.5 w-3.5 mr-2" />
                Edit
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setProvenanceOpen(true)}>
                <ShieldCheck className="h-3.5 w-3.5 mr-2" />
                View provenance
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={del} className="text-destructive focus:text-destructive">
                <Trash2 className="h-3.5 w-3.5 mr-2" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <EditEventDialog event={event} open={editOpen} onOpenChange={setEditOpen} onSaved={onUpdated} />
      <ProvenanceDialog event={event} open={provenanceOpen} onOpenChange={setProvenanceOpen} />
    </div>
  );
}

function EditEventDialog({ event, open, onOpenChange, onSaved }: {
  event: EventItemData;
  open: boolean;
  onOpenChange: (b: boolean) => void;
  onSaved?: () => void;
}) {
  const [title, setTitle] = useState(event.title);
  const [description, setDescription] = useState(event.description ?? "");
  const [eventType, setEventType] = useState(event.eventType);
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    try {
      await apiFetch(`/api/events/${event.id}`, {
        method: "PATCH",
        body: JSON.stringify({ title, description, eventType }),
      });
      toast.success("Event updated");
      onOpenChange(false);
      onSaved?.();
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
          <DialogTitle>Edit event</DialogTitle>
          <DialogDescription>Corrections are tracked in the audit log.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div className="space-y-1">
            <Label htmlFor="title">Title</Label>
            <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="desc">Description</Label>
            <Textarea id="desc" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
          </div>
          <div className="space-y-1">
            <Label>Type</Label>
            <Select value={eventType} onValueChange={setEventType}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(EVENT_TYPE_LIST).map(([k, v]) => (
                  <SelectItem key={k} value={k}>{v}</SelectItem>
                ))}
              </SelectContent>
            </Select>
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

const EVENT_TYPE_LIST: Record<string, string> = {
  work: "Work",
  learning: "Learning",
  achievement: "Achievement",
  social: "Social",
  entertainment: "Entertainment",
  travel: "Travel",
  purchase: "Purchase",
  communication: "Communication",
  health: "Health",
  personal: "Personal",
  milestone: "Milestone",
  embarrassing: "Embarrassing",
  funny: "Funny",
  career: "Career",
  other: "Other",
};

function ProvenanceDialog({ event, open, onOpenChange }: { event: EventItemData; open: boolean; onOpenChange: (b: boolean) => void }) {
  let prov: Record<string, unknown> = {};
  try {
    prov = event.provenance ? JSON.parse(event.provenance) : {};
  } catch { /* ignore */ }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Provenance</DialogTitle>
          <DialogDescription>Why does the system think this happened?</DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2 text-sm">
          <div className="flex items-center gap-2">
            <Eye className="h-4 w-4 text-muted-foreground" />
            <span className="text-muted-foreground">Source type:</span>
            <Badge variant="outline">{event.sourceType}</Badge>
          </div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-muted-foreground" />
            <span className="text-muted-foreground">Confidence:</span>
            <span className="font-mono">{(event.confidenceScore * 100).toFixed(0)}%</span>
          </div>
          <div className="flex items-center gap-2">
            <Star className="h-4 w-4 text-muted-foreground" />
            <span className="text-muted-foreground">Importance:</span>
            <span className="font-mono">{(event.importanceScore * 100).toFixed(0)}%</span>
          </div>
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-muted-foreground" />
            <span className="text-muted-foreground">Decision:</span>
            <Badge variant="secondary">{event.memoryDecision}</Badge>
          </div>
          {Object.keys(prov).length > 0 && (
            <div>
              <div className="text-xs text-muted-foreground mb-1">Full provenance JSON:</div>
              <pre className="text-[11px] font-mono bg-muted p-2 rounded overflow-auto max-h-40">
                {JSON.stringify(prov, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
