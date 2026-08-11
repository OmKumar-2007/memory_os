// POST /api/chat — Ask Your Life (§21)
// Body: { message: string, sessionId?: string }
// Returns: { reply, citations, uncertainty, sessionId }

import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { ok, unauthorized, badRequest } from "@/lib/api";
import { getLLMProvider, trackAiUsage } from "@/lib/ai/provider";
import { hybridRetrieve, classifyQuery, toCitations } from "@/lib/memory/retrieval";
import { resolveEntity } from "@/lib/memory/consolidation";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const body = await req.json().catch(() => ({}));
  const message = (body.message as string | undefined)?.trim();
  if (!message) return badRequest("message is required");

  // ── 1. Get or create chat session
  let sessionId = body.sessionId as string | undefined;
  if (!sessionId) {
    const session = await db.chatSession.create({
      data: { userId: user.id, title: message.slice(0, 60) },
    });
    sessionId = session.id;
  }

  // Persist user message.
  await db.chatMessage.create({
    data: { sessionId, role: "user", content: message },
  });

  // ── 2. Query classification (§20)
  const classification = classifyQuery(message);

  // ── 3. Resolve entity IDs from capitalized names in the query.
  const entityIds: string[] = [];
  if (classification.entityNames) {
    for (const name of classification.entityNames) {
      try {
        const { id } = await resolveEntity(user.id, "person", name); // try person first
        entityIds.push(id);
      } catch {
        try {
          const { id } = await resolveEntity(user.id, "project", name);
          entityIds.push(id);
        } catch {
          // ignore
        }
      }
    }
  }

  // ── 4. Hybrid retrieval
  const results = await hybridRetrieve({
    userId: user.id,
    text: message,
    before: classification.temporal?.before,
    after: classification.temporal?.after,
    sameDay: classification.temporal?.sameDay,
    between: classification.temporal?.between,
    entityIds,
    limit: 12,
  });

  // ── 5. Rerank by importance + recency
  results.sort((a, b) => {
    const aw = a.score + 0.15 * ((a.metadata?.importance as number) ?? 0.5);
    const bw = b.score + 0.15 * ((b.metadata?.importance as number) ?? 0.5);
    return bw - aw;
  });
  const top = results.slice(0, 8);

  // ── 6. LLM reasoning over retrieved evidence — with explicit anti-hallucination prompt (§21)
  const llm = getLLMProvider();
  const started = Date.now();
  let reply = "";
  let uncertainty = "";

  const evidence = top.map((r, i) => {
    const ts = r.startTime ? new Date(r.startTime).toISOString() : "unknown time";
    return `[${i + 1}] (${r.type}) ${ts} — ${r.content}`;
  }).join("\n");

  if (top.length === 0) {
    reply = "I couldn't find any memories or events matching your question. Try asking about something you've recorded, or add a memory first.";
    uncertainty = "no_evidence";
  } else {
    const systemPrompt = `You are MemoryOS, the user's personal life-memory assistant.
Answer the user's question using ONLY the supplied evidence (memories and events retrieved from their personal history).

STRICT RULES:
- Never use outside knowledge about the user's life. If the evidence does not cover the question, say so explicitly.
- Do not invent dialogue, emotions, dates, people, places, or events.
- If multiple memories conflict, mention the conflict rather than picking one silently.
- Cite the evidence indices like [1], [2] inline where the claim comes from.
- Be concise (2-5 sentences unless the user asks for detail).
- Mark anything inferred (not directly stated in evidence) with "(inferred)".
- If you cannot answer, say: "I don't have enough information in your memories to answer that."`;

    const userPrompt = `User question: ${message}

Retrieved evidence:
${evidence}

Answer the question using only this evidence.`;

    try {
      const { content, usage } = await llm.generate({
        systemPrompt,
        messages: [{ role: "user", content: userPrompt }],
        temperature: 0.3,
        role: "strong",
      });
      reply = content;
      await trackAiUsage({
        userId: user.id,
        provider: llm.name,
        model: usage.model,
        requestType: "chat",
        usage,
        latencyMs: Date.now() - started,
      });
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      reply = `I had trouble generating a response (${errorMessage}). Here's what I found in your memories:\n\n${evidence}`;
      uncertainty = "llm_error";
    }
  }

  // ── 7. Citations
  const citations = await toCitations(top);
  const citedMemoryIds = citations.filter((c) => c.type === "memory").map((c) => c.id);
  const citedEventIds = citations.filter((c) => c.type === "event").map((c) => c.id);

  await db.chatMessage.create({
    data: {
      sessionId,
      role: "assistant",
      content: reply,
      citedMemoryIds: JSON.stringify(citedMemoryIds),
      citedEventIds: JSON.stringify(citedEventIds),
      uncertainty: uncertainty || null,
    },
  });

  return ok({
    reply,
    citations,
    uncertainty,
    sessionId,
    basedOnCount: top.length,
  });
}
