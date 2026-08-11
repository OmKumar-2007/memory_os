"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { apiFetch } from "@/lib/use-api";
import { toast } from "sonner";
import { MessageSquare, Send, Loader2, Sparkles, ChevronDown, ShieldCheck, Brain } from "lucide-react";
import { formatDateTime } from "@/lib/format";

interface ChatCitation {
  type: "memory" | "event";
  id: string;
  title: string;
  snippet: string;
  startTime?: string;
  sourceType?: string;
  confidence?: number;
}

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  citations?: ChatCitation[];
  uncertainty?: string;
  basedOnCount?: number;
  createdAt?: string;
}

const SUGGESTED = [
  "What did I do last weekend?",
  "When did I first meet Rahul?",
  "What projects was I working on this week?",
  "What were the funniest moments of my week?",
  "What achievements happened this month?",
  "Tell me the story of my week.",
];

export function Ask() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const send = useCallback(async (text?: string) => {
    const content = (text ?? input).trim();
    if (!content || loading) return;
    setInput("");
    const newMsgs: ChatMessage[] = [...messages, { role: "user", content }];
    setMessages(newMsgs);
    setLoading(true);
    try {
      const d = await apiFetch<{
        reply: string;
        citations: ChatCitation[];
        uncertainty?: string;
        basedOnCount: number;
      }>("/api/chat", {
        method: "POST",
        body: JSON.stringify({ message: content }),
      });
      setMessages([
        ...newMsgs,
        {
          role: "assistant",
          content: d?.reply ?? "(no reply)",
          citations: d?.citations ?? [],
          uncertainty: d?.uncertainty,
          basedOnCount: d?.basedOnCount ?? 0,
          createdAt: new Date().toISOString(),
        },
      ]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Chat failed");
    } finally {
      setLoading(false);
    }
  }, [input, loading, messages]);

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto h-[calc(100vh-3.5rem)] md:h-screen flex flex-col">
      <div className="mb-4">
        <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2">
          <MessageSquare className="h-6 w-6 text-primary" />
          Ask Your Life
        </h1>
        <p className="text-muted-foreground text-sm">Answers come only from your stored evidence. Nothing is invented.</p>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto space-y-4 mb-4 pr-1">
        {messages.length === 0 && (
          <Card>
            <CardContent className="py-8">
              <div className="text-center mb-6">
                <Sparkles className="h-8 w-8 mx-auto text-primary mb-2" />
                <p className="font-medium">Ask me anything about your life.</p>
                <p className="text-xs text-muted-foreground mt-1">Try one of these:</p>
              </div>
              <div className="grid sm:grid-cols-2 gap-2 max-w-2xl mx-auto">
                {SUGGESTED.map((q) => (
                  <button
                    key={q}
                    onClick={() => send(q)}
                    className="text-left text-sm p-3 rounded-lg border hover:bg-muted/50 transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {messages.map((m, i) => (
          <MessageBubble key={i} msg={m} />
        ))}

        {loading && (
          <div className="flex gap-2 items-center text-muted-foreground text-sm">
            <Loader2 className="h-4 w-4 animate-spin" />
            Searching your memories…
          </div>
        )}
      </div>

      {/* Input */}
      <div className="border-t pt-3 sticky bottom-0 bg-background">
        <div className="flex gap-2 items-end">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about your memories, your week, your projects, your friends…"
            rows={1}
            className="min-h-[44px] max-h-32 resize-none"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
          />
          <Button onClick={() => send()} disabled={loading || !input.trim()} size="icon" className="h-11 w-11 shrink-0">
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

function MessageBubble({ msg }: { msg: ChatMessage }) {
  const isUser = msg.role === "user";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div className={`max-w-[85%] ${isUser ? "bg-primary text-primary-foreground" : "bg-muted"} rounded-2xl px-4 py-2.5`}>
        {isUser ? (
          <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
        ) : (
          <div className="space-y-2">
            <div className="text-sm whitespace-pre-wrap leading-relaxed">{msg.content}</div>
            {msg.basedOnCount !== undefined && msg.basedOnCount > 0 && (
              <div className="flex items-center gap-2 text-[10px] opacity-80">
                <Brain className="h-3 w-3" />
                Based on {msg.basedOnCount} {msg.basedOnCount === 1 ? "memory" : "memories"}
              </div>
            )}
            {msg.uncertainty && msg.uncertainty !== "llm_error" && (
              <div className="flex items-center gap-1 text-[10px] opacity-70">
                <ShieldCheck className="h-3 w-3" />
                Uncertainty: {msg.uncertainty}
              </div>
            )}
            {msg.citations && msg.citations.length > 0 && (
              <Collapsible>
                <CollapsibleTrigger className="flex items-center gap-1 text-[10px] opacity-70 hover:opacity-100 transition-opacity">
                  <ChevronDown className="h-3 w-3" />
                  Show evidence ({msg.citations.length})
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <div className="mt-2 space-y-1.5">
                    {msg.citations.map((c, idx) => (
                      <div key={c.id + idx} className="text-[11px] p-2 rounded bg-background/60 border">
                        <div className="flex items-center gap-2 mb-0.5">
                          <Badge variant="outline" className="text-[9px]">{c.type}</Badge>
                          {c.sourceType && <Badge variant="secondary" className="text-[9px]">{c.sourceType}</Badge>}
                          {c.confidence !== undefined && (
                            <span className="text-muted-foreground">{(c.confidence * 100).toFixed(0)}% conf.</span>
                          )}
                          {c.startTime && (
                            <span className="text-muted-foreground">{formatDateTime(c.startTime)}</span>
                          )}
                        </div>
                        <div className="font-medium">{c.title}</div>
                        <div className="text-muted-foreground line-clamp-2">{c.snippet}</div>
                      </div>
                    ))}
                  </div>
                </CollapsibleContent>
              </Collapsible>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
