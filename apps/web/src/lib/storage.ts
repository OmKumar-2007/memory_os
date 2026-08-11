// MemoryOS — File storage abstraction (S3-compatible, local fallback)
// §3: "Use an S3-compatible abstraction. Development can use local storage."

import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";

export interface StoredFile {
  storageKey: string;  // relative path or S3 key
  size: number;
  mimeType: string;
}

export interface FileStorage {
  put(data: Buffer, mimeType: string, ext: string): Promise<StoredFile>;
  get(storageKey: string): Promise<Buffer>;
  getUrl(storageKey: string): string; // local path or signed URL
  delete(storageKey: string): Promise<void>;
}

// ─── Local file storage (used in MVP) ───────────────────────────────────────

class LocalFileStorage implements FileStorage {
  private rootDir: string;

  constructor(rootDir: string) {
    this.rootDir = rootDir;
  }

  async put(data: Buffer, mimeType: string, ext: string): Promise<StoredFile> {
    const id = randomUUID();
    const subdir = id.slice(0, 2);
    const dir = path.join(this.rootDir, subdir);
    await fs.mkdir(dir, { recursive: true });
    const filename = `${id}.${ext}`;
    const fullPath = path.join(dir, filename);
    await fs.writeFile(fullPath, data);
    const storageKey = `${subdir}/${filename}`;
    return { storageKey, size: data.length, mimeType };
  }

  async get(storageKey: string): Promise<Buffer> {
    const fullPath = path.join(this.rootDir, storageKey);
    return fs.readFile(fullPath);
  }

  getUrl(storageKey: string): string {
    return `/api/media/${storageKey.replace(/\//g, "__")}`;
  }

  async delete(storageKey: string): Promise<void> {
    const fullPath = path.join(this.rootDir, storageKey);
    try {
      await fs.unlink(fullPath);
    } catch {
      // best effort
    }
  }
}

// ─── Factory ────────────────────────────────────────────────────────────────

let _storage: FileStorage | null = null;

export function getFileStorage(): FileStorage {
  if (!_storage) {
    // In production this factory would inspect env (S3_ENDPOINT, R2_ACCOUNT_ID, etc.)
    // and return an S3Client-backed implementation. MVP uses local disk.
    const root = process.env.STORAGE_ROOT ?? "/home/z/my-project/uploads/media";
    _storage = new LocalFileStorage(root);
  }
  return _storage;
}

export function extFromMime(mime: string): string {
  const map: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
    "audio/webm": "weba",
    "audio/mp4": "m4a",
    "audio/mpeg": "mp3",
    "audio/wav": "wav",
    "video/mp4": "mp4",
    "application/pdf": "pdf",
    "text/plain": "txt",
  };
  return map[mime] ?? "bin";
}
