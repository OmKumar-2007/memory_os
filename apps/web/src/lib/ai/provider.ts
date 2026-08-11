// MemoryOS — AI Provider abstraction
// Implements LLMProvider & EmbeddingProvider interfaces (§32) and delegates to the
// configured backend. The default backend in this MVP is `z-ai-web-dev-sdk` (Gemini-compatible).
// Production: swap to OpenAIProvider / AnthropicProvider without changing callers.

import ZAI from "z-ai-web-dev-sdk";
import { db } from "@/lib/db";

export type LLMModelRole = "fast" | "strong" | "vision";

export interface LLMGenerateOptions {
  systemPrompt?: string;
  messages: { role: "system" | "user" | "assistant"; content: string }[];
  temperature?: number;
  maxTokens?: number;
  role?: LLMModelRole;
}

export interface LLMStructuredOptions<T> extends LLMGenerateOptions {
  // The schema is for documentation / instruction shaping — actual validation is done by the caller with Zod.
  schemaDescription?: string;
  parse: (raw: string) => T;
}

export interface VisionAnalyzeOptions {
  imageBase64: string;
  mimeType?: string;
  prompt: string;
}

export interface AsrOptions {
  audioBase64: string;
  mimeType?: string;
}

export interface LLMProvider {
  name: string;
  generate(opts: LLMGenerateOptions): Promise<{ content: string; usage: TokenUsage }>;
  generateStructured<T>(opts: LLMStructuredOptions<T>): Promise<{ data: T; raw: string; usage: TokenUsage }>;
  analyzeImage(opts: VisionAnalyzeOptions): Promise<{ content: string; usage: TokenUsage }>;
  transcribeAudio(opts: AsrOptions): Promise<{ text: string; usage: TokenUsage }>;
}

export interface EmbeddingProvider {
  name: string;
  embed(text: string): Promise<number[]>;
  embedBatch(texts: string[]): Promise<number[][]>;
}

export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
  model: string;
}

// ─── ZAI (default) provider ──────────────────────────────────────────────────

class ZAiProvider implements LLMProvider {
  name = "zai-gemini";
  private clientPromise: Promise<InstanceType<typeof ZAI>> | null = null;

  private async client() {
    if (!this.clientPromise) {
      this.clientPromise = ZAI.create() as unknown as Promise<InstanceType<typeof ZAI>>;
    }
    return this.clientPromise;
  }

  async generate(opts: LLMGenerateOptions): Promise<{ content: string; usage: TokenUsage }> {
    const zai = await this.client();
    const messages = opts.systemPrompt
      ? [{ role: "system" as const, content: opts.systemPrompt }, ...opts.messages]
      : opts.messages;

    const started = Date.now();
    try {
      const res = await zai.chat.completions.create({
        messages,
        temperature: opts.temperature ?? 0.7,
        ...(opts.maxTokens ? { max_tokens: opts.maxTokens } : {}),
      });
      const content: string = res?.choices?.[0]?.message?.content ?? "";
      const usage: TokenUsage = {
        inputTokens: res?.usage?.prompt_tokens ?? 0,
        outputTokens: res?.usage?.completion_tokens ?? 0,
        model: res?.model ?? "gemini-default",
      };
      return { content, usage };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      throw new Error(`LLM generate failed: ${errorMessage}`);
    } finally {
      const latencyMs = Date.now() - started;
      void latencyMs;
    }
  }

  async generateStructured<T>(opts: LLMStructuredOptions<T>): Promise<{ data: T; raw: string; usage: TokenUsage }> {
    const sys = opts.systemPrompt ?? "You are a strict structured-data extraction engine. Always reply with a single valid JSON object and nothing else.";
    const enriched: LLMGenerateOptions = {
      ...opts,
      systemPrompt: opts.schemaDescription
        ? `${sys}\n\nReturn JSON matching this shape:\n${opts.schemaDescription}`
        : sys,
      temperature: opts.temperature ?? 0.2,
    };
    const { content, usage } = await this.generate(enriched);
    return { data: opts.parse(content), raw: content, usage };
  }

  async analyzeImage(opts: VisionAnalyzeOptions): Promise<{ content: string; usage: TokenUsage }> {
    const zai = await this.client();
    const dataUrl = opts.mimeType
      ? `data:${opts.mimeType};base64,${opts.imageBase64}`
      : `data:image/jpeg;base64,${opts.imageBase64}`;

    const res = await zai.chat.completions.createVision({
      model: "gemini-2.0-flash-vision",
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: opts.prompt },
            { type: "image_url", image_url: { url: dataUrl } },
          ],
        },
      ],
    });
    const content: string = res?.choices?.[0]?.message?.content ?? "";
    return {
      content,
      usage: {
        inputTokens: res?.usage?.prompt_tokens ?? 0,
        outputTokens: res?.usage?.completion_tokens ?? 0,
        model: res?.model ?? "gemini-vision",
      },
    };
  }

  async transcribeAudio(opts: AsrOptions): Promise<{ text: string; usage: TokenUsage }> {
    const zai = await this.client();
    const res = await zai.audio.asr.create({
      file_base64: opts.audioBase64,
    });
    const text: string = (res?.text ?? res?.transcript ?? "") as string;
    return {
      text,
      usage: {
        inputTokens: 0,
        outputTokens: 0,
        model: "gemini-asr",
      },
    };
  }
}

// ─── Lightweight embedding provider ──────────────────────────────────────────
// Deterministic hashing-based pseudo-embeddings so we have a real vector store
// (cosine similarity, temporal+entity+keyword retrieval) without paying for an
// external embedding API in the MVP. In production swap with
// `text-embedding-3-small` / `text-embedding-004` / `voyage-3` via the same interface.

class HashEmbeddingProvider implements EmbeddingProvider {
  name = "hash-embedding-v1";
  readonly dim = 256;

  embed(text: string): number[] {
    const vec = new Array(this.dim).fill(0);
    const tokens = this.tokenize(text);
    for (const t of tokens) {
      const h = this.hash(t);
      vec[h % this.dim] += 1;
      vec[(h >> 8) % this.dim] += 0.5;
    }
    let norm = 0;
    for (const v of vec) norm += v * v;
    norm = Math.sqrt(norm) || 1;
    return vec.map((v) => v / norm);
  }

  embedBatch(texts: string[]): number[][] {
    return texts.map((t) => this.embed(t));
  }

  private tokenize(text: string): string[] {
    return text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((t) => t.length > 2);
  }

  private hash(s: string): number {
    let h = 5381;
    for (let i = 0; i < s.length; i++) {
      h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    }
    return Math.abs(h);
  }
}

// ─── Singleton factory ───────────────────────────────────────────────────────

let _llm: LLMProvider | null = null;
let _embed: EmbeddingProvider | null = null;

export function getLLMProvider(): LLMProvider {
  if (!_llm) {
    const provider = process.env.AI_PROVIDER ?? "gemini";
    switch (provider) {
      case "gemini":
      case "zai":
      default:
        _llm = new ZAiProvider();
        break;
      // case "openai": _llm = new OpenAIProvider(); break;
      // case "anthropic": _llm = new AnthropicProvider(); break;
    }
  }
  return _llm;
}

export function getEmbeddingProvider(): EmbeddingProvider {
  if (!_embed) {
    _embed = new HashEmbeddingProvider();
  }
  return _embed;
}

// ─── Cost tracking helper ────────────────────────────────────────────────────

export async function trackAiUsage(params: {
  userId?: string;
  provider: string;
  model: string;
  requestType: "chat" | "vision" | "asr" | "embedding";
  usage: TokenUsage;
  latencyMs: number;
  success?: boolean;
  errorMessage?: string;
}) {
  try {
    await db.aiUsageLog.create({
      data: {
        userId: params.userId ?? null,
        provider: params.provider,
        model: params.model,
        requestType: params.requestType,
        inputTokens: params.usage.inputTokens,
        outputTokens: params.usage.outputTokens,
        latencyMs: params.latencyMs,
        costUsd: estimateCostUsd(params.requestType, params.usage),
        success: params.success ?? true,
        errorMessage: params.errorMessage ?? null,
      },
    });
  } catch {
    // Observability must never break the request.
  }
}

function estimateCostUsd(type: string, usage: TokenUsage): number {
  const per1k: Record<string, { in: number; out: number }> = {
    chat: { in: 0.00015, out: 0.0006 },
    vision: { in: 0.0003, out: 0.0009 },
    asr: { in: 0, out: 0 },
    embedding: { in: 0.00002, out: 0 },
  };
  const p = per1k[type] ?? per1k.chat;
  return (usage.inputTokens / 1000) * p.in + (usage.outputTokens / 1000) * p.out;
}

// ─── Cosine similarity ──────────────────────────────────────────────────────

export function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}
