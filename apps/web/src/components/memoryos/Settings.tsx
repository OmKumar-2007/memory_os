"use client";

import { useEffect, useState, useCallback } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { apiFetch } from "@/lib/use-api";
import { toast } from "sonner";
import { useMemoryOs } from "@/lib/store";
import {
  Shield,
  Pause,
  Play,
  Download,
  Trash2,
  Globe,
  Brain,
  Mic,
  Image as ImageIcon,
  Mail,
  Calendar,
  Github,
  Youtube,
  Loader2,
  AlertTriangle,
} from "lucide-react";

interface SourceItem {
  type: string;
  displayName: string;
  description: string;
  enabled: boolean;
  config: string;
  lastSyncAt: string | null;
}

const SOURCE_ICONS: Record<string, React.ElementType> = {
  browser: Globe,
  manual: Brain,
  voice: Mic,
  images: ImageIcon,
  email: Mail,
  calendar: Calendar,
  github: Github,
  youtube: Youtube,
};

export function Settings() {
  const { setUser } = useMemoryOs();
  const [sources, setSources] = useState<SourceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [excludedDomains, setExcludedDomains] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await apiFetch<{ sources: SourceItem[] }>("/api/sources");
      setSources(d?.sources ?? []);
      const browser = d?.sources?.find((s) => s.type === "browser");
      if (browser?.config) {
        try {
          const cfg = JSON.parse(browser.config) as { excludedDomains?: string[] };
          if (Array.isArray(cfg.excludedDomains)) setExcludedDomains(cfg.excludedDomains.join("\n"));
        } catch { /* ignore */ }
      }
    } catch {
      // handled
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function toggleSource(type: string, enabled: boolean) {
    setSources((prev) => prev.map((s) => (s.type === type ? { ...s, enabled } : s)));
    try {
      await apiFetch("/api/sources", {
        method: "PATCH",
        body: JSON.stringify({ sourceType: type, enabled }),
      });
      toast.success(`${enabled ? "Enabled" : "Disabled"} ${type}`);
    } catch {
      // rollback
      setSources((prev) => prev.map((s) => (s.type === type ? { ...s, enabled: !enabled } : s)));
    }
  }

  async function saveExclusions() {
    setSaving(true);
    try {
      const list = excludedDomains.split("\n").map((s) => s.trim()).filter(Boolean);
      await apiFetch("/api/sources", {
        method: "PATCH",
        body: JSON.stringify({
          sourceType: "browser",
          config: { excludedDomains: list },
        }),
      });
      toast.success("Exclusion list saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function pauseAll() {
    try {
      await apiFetch("/api/account/pause", {
        method: "POST",
        body: JSON.stringify({ action: "pause" }),
      });
      toast.success("All collection paused");
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    }
  }

  async function resumeAll() {
    try {
      await apiFetch("/api/account/pause", {
        method: "POST",
        body: JSON.stringify({ action: "resume" }),
      });
      toast.success("Collection resumed");
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    }
  }

  async function deleteToday() {
    try {
      const d = await apiFetch<{ eventsSoftDeleted: number; memoriesSoftDeleted: number; browserEventsDeleted: number }>(
        "/api/account/today",
        { method: "DELETE" },
      );
      toast.success(`Deleted ${d?.eventsSoftDeleted ?? 0} events, ${d?.memoriesSoftDeleted ?? 0} memories, ${d?.browserEventsDeleted ?? 0} raw browser events`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    }
  }

  async function exportData() {
    try {
      const res = await fetch("/api/export");
      const json = await res.json();
      const blob = new Blob([JSON.stringify(json.data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `memoryos-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Export downloaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Export failed");
    }
  }

  async function deleteAccount() {
    try {
      await apiFetch("/api/account", { method: "DELETE" });
      toast.success("Account deleted");
      setUser(null);
      setTimeout(() => window.location.reload(), 1500);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2">
          <Shield className="h-6 w-6 text-primary" />
          Settings
        </h1>
        <p className="text-muted-foreground text-sm">Control what MemoryOS collects and how your data is used.</p>
      </div>

      {/* Data sources */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Data Sources</CardTitle>
          <CardDescription>Toggle which sources MemoryOS can collect from. Disabled sources stop all collection immediately.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {sources.map((s) => {
            const Icon = SOURCE_ICONS[s.type] ?? Globe;
            return (
              <div key={s.type} className="flex items-start gap-3 p-3 rounded-lg border">
                <Icon className="h-5 w-5 mt-0.5 text-muted-foreground shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm">{s.displayName}</span>
                    {s.lastSyncAt && (
                      <Badge variant="outline" className="text-[10px]">
                        Last sync {new Date(s.lastSyncAt).toLocaleDateString()}
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">{s.description}</p>
                </div>
                <Switch checked={s.enabled} onCheckedChange={(v) => toggleSource(s.type, v)} />
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Browser exclusions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Browser exclusions</CardTitle>
          <CardDescription>Domains where MemoryOS will never collect any data. One per line.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Textarea
            value={excludedDomains}
            onChange={(e) => setExcludedDomains(e.target.value)}
            rows={6}
            placeholder={"bank.com\npassword-manager.com\npaypal.com"}
            className="font-mono text-xs"
          />
          <Button onClick={saveExclusions} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
            Save exclusions
          </Button>
        </CardContent>
      </Card>

      {/* Collection control */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Collection control</CardTitle>
          <CardDescription>Pause or resume all collection at once.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={pauseAll}>
            <Pause className="h-4 w-4 mr-2" /> Pause all collection
          </Button>
          <Button variant="outline" onClick={resumeAll}>
            <Play className="h-4 w-4 mr-2" /> Resume collection
          </Button>
        </CardContent>
      </Card>

      {/* Data actions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Your data</CardTitle>
          <CardDescription>Export or delete your data at any time. Deletions are irreversible.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={exportData}>
            <Download className="h-4 w-4 mr-2" /> Export all data (JSON)
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline">
                <Trash2 className="h-4 w-4 mr-2" /> Delete today's data
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete today's data?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will soft-delete today's events and memories, and permanently delete today's raw browser events. This cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={deleteToday} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                  Delete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardContent>
      </Card>

      {/* Danger zone */}
      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle className="text-lg text-destructive flex items-center gap-2">
            <AlertTriangle className="h-5 w-5" />
            Danger zone
          </CardTitle>
          <CardDescription>Permanently delete your account and all associated data.</CardDescription>
        </CardHeader>
        <CardContent>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive">
                <Trash2 className="h-4 w-4 mr-2" /> Delete my account
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete account permanently?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will permanently delete your user account, all events, all memories, all entities, all media, and all stories.
                  An audit log entry will be retained (without your user reference) for security purposes.
                  This action is irreversible.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={deleteAccount} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                  Yes, delete my account
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardContent>
      </Card>
    </div>
  );
}
