const DB_NAME = "gardez-offline";
const STORE = "outbox";

export type QueuedFile = { name: string; type: string; buffer: ArrayBuffer };
export type QueuedField = { name: string; text?: string; file?: QueuedFile };
export type QueuedRequest = { id: string; url: string; fields: QueuedField[]; createdAt: string };

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function listQueued(): Promise<QueuedRequest[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE).objectStore(STORE).getAll();
    request.onsuccess = () => resolve((request.result as QueuedRequest[]).sort((a, b) => a.createdAt.localeCompare(b.createdAt)));
    request.onerror = () => reject(request.error);
  });
}

export async function enqueueForm(url: string, body: FormData): Promise<void> {
  const fields: QueuedField[] = [];
  for (const [name, value] of body.entries()) {
    if (value instanceof File) {
      fields.push({ name, file: { name: value.name, type: value.type || "application/octet-stream", buffer: await value.arrayBuffer() } });
    } else {
      fields.push({ name, text: value });
    }
  }
  const item: QueuedRequest = { id: crypto.randomUUID(), url, fields, createdAt: new Date().toISOString() };
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const request = db.transaction(STORE, "readwrite").objectStore(STORE).put(item);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

async function remove(id: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const request = db.transaction(STORE, "readwrite").objectStore(STORE).delete(id);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

export async function syncQueued(): Promise<number> {
  if (!navigator.onLine) return (await listQueued()).length;
  const items = await listQueued();
  for (const item of items) {
    const body = new FormData();
    for (const field of item.fields) {
      if (field.file) body.append(field.name, new File([field.file.buffer], field.file.name, { type: field.file.type }));
      else body.append(field.name, field.text ?? "");
    }
    try {
      const response = await fetch(item.url, { method: "POST", body, credentials: "include" });
      if (response.ok || response.redirected) await remove(item.id);
    } catch {
      break;
    }
  }
  return (await listQueued()).length;
}
