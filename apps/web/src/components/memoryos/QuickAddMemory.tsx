"use client";

import { useState, useRef } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Mic, Image as ImageIcon, Loader2, Send, Type } from "lucide-react";
import { apiFetch } from "@/lib/use-api";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onOpenChange: (b: boolean) => void;
  onSaved?: () => void;
}

type Mode = "text" | "voice" | "image";

export function QuickAddMemory({ open, onOpenChange, onSaved }: Props) {
  const [mode, setMode] = useState<Mode>("text");
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [recording, setRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  function reset() {
    setText("");
    setImageFile(null);
    setImagePreview(null);
    setAudioBlob(null);
    setMode("text");
  }

  async function save() {
    setSaving(true);
    try {
      if (mode === "text") {
        if (!text.trim()) {
          toast.error("Please enter some text");
          return;
        }
        await apiFetch("/api/memories/manual", {
          method: "POST",
          body: JSON.stringify({ text }),
        });
      } else if (mode === "voice") {
        if (!audioBlob) {
          toast.error("Please record audio first");
          return;
        }
        const fd = new FormData();
        fd.append("file", audioBlob, "voice.webm");
        await fetch("/api/memories/voice", { method: "POST", body: fd }).then((r) => r.json());
      } else if (mode === "image") {
        if (!imageFile) {
          toast.error("Please pick an image");
          return;
        }
        const fd = new FormData();
        fd.append("file", imageFile);
        await fetch("/api/memories/image", { method: "POST", body: fd }).then((r) => r.json());
      }
      toast.success("Memory saved");
      onSaved?.();
      onOpenChange(false);
      reset();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function startRecording() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (e) => chunksRef.current.push(e.data);
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        setAudioBlob(blob);
        stream.getTracks().forEach((t) => t.stop());
      };
      mr.start();
      mediaRecorderRef.current = mr;
      setRecording(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Microphone access denied");
    }
  }

  function stopRecording() {
    mediaRecorderRef.current?.stop();
    setRecording(false);
  }

  function onPickImage(file: File | null) {
    if (!file) return;
    setImageFile(file);
    const reader = new FileReader();
    reader.onload = () => setImagePreview(reader.result as string);
    reader.readAsDataURL(file);
  }

  return (
    <Dialog open={open} onOpenChange={(b) => { onOpenChange(b); if (!b) reset(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Remember this</DialogTitle>
          <DialogDescription>Capture a memory in under 10 seconds.</DialogDescription>
        </DialogHeader>

        <div className="flex gap-2 py-2">
          <ModeBtn active={mode === "text"} onClick={() => setMode("text")} icon={Type} label="Text" />
          <ModeBtn active={mode === "voice"} onClick={() => setMode("voice")} icon={Mic} label="Voice" />
          <ModeBtn active={mode === "image"} onClick={() => setMode("image")} icon={ImageIcon} label="Photo" />
        </div>

        {mode === "text" && (
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="What happened? E.g., 'Met Rahul for dinner at Bombay Brasserie.'"
            rows={4}
            autoFocus
          />
        )}

        {mode === "voice" && (
          <div className="space-y-3 py-2">
            {audioBlob ? (
              <audio src={URL.createObjectURL(audioBlob)} controls className="w-full" />
            ) : (
              <div className="text-center py-4">
                <p className="text-xs text-muted-foreground mb-3">
                  {recording ? "Recording…" : "Tap to start recording"}
                </p>
                <Button
                  variant={recording ? "destructive" : "default"}
                  onClick={recording ? stopRecording : startRecording}
                >
                  <Mic className="h-4 w-4 mr-2" />
                  {recording ? "Stop" : "Record"}
                </Button>
              </div>
            )}
            {audioBlob && (
              <Button variant="ghost" size="sm" onClick={() => setAudioBlob(null)}>
                Re-record
              </Button>
            )}
          </div>
        )}

        {mode === "image" && (
          <div className="space-y-3 py-2">
            <label className="block">
              <div className="border-2 border-dashed rounded-lg p-4 text-center hover:bg-muted/50 transition-colors cursor-pointer">
                {imagePreview ? (
                  <img src={imagePreview} alt="" className="max-h-48 mx-auto rounded" />
                ) : (
                  <>
                    <ImageIcon className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                    <p className="text-xs text-muted-foreground">Click to upload an image</p>
                  </>
                )}
              </div>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => onPickImage(e.target.files?.[0] ?? null)}
              />
            </label>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={save} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Send className="h-4 w-4 mr-2" />}
            Save Memory
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ModeBtn({ active, onClick, icon: Icon, label }: {
  active: boolean;
  onClick: () => void;
  icon: React.ElementType;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex-1 flex flex-col items-center gap-1 py-2 rounded-md border text-xs transition-colors ${
        active ? "bg-primary text-primary-foreground border-primary" : "hover:bg-muted"
      }`}
    >
      <Icon className="h-4 w-4" />
      {label}
    </button>
  );
}
