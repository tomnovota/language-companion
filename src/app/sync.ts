// Keeps the user's data in the database (Supabase) and a copy in the browser.
//
// The screens change the data in React state as before. After every change, page.tsx hands the
// previous and the new data to `CloudSync.track`, which compares them and notes what changed in
// an outbox: the profile, and which encounters and cards were added, changed or deleted. The
// outbox is kept in the browser, and `flush` writes the noted rows to the database shortly after,
// so nothing is lost when the connection drops or the app is closed: it is sent next time.
//
// On start the browser copy is shown at once, then replaced by the database copy, with the
// changes still waiting in the outbox applied on top.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { CardStatus, Encounter } from "./contract";
import { forToday, initialProfile, parseStoredData, stringifyData, upgradeEncounter, type AppData } from "./state";
import { photoBucket } from "./supabaseClient";
import { translateNow } from "./preferences";

export type SyncStatus = "saved" | "saving" | "offline";

type Upsert = { kind: "upsert" };
type Delete = { kind: "delete"; at: number; photos?: string[] };
type Op = Upsert | Delete;
type Outbox = { profile?: Upsert; encounters: Record<string, Op>; cards: Record<string, Op> };

// A deletion is sent only after the Undo of its toast has expired, so the photos of a deleted
// encounter can still be restored with it.
const deleteDelay = 8000;
// Changes are collected for a moment and sent together.
const flushDelay = 800;
const retryDelay = 15000;
// Rows per database request, so a large history is not sent in one huge request.
const batchSize = 20;

/** Storage paths of the photos of an encounter (pages and follow-up questions). */
export function photoPathsOf(encounter: Encounter) {
  return [...encounter.pages.map((page) => page.photo), ...encounter.messages.map((message) => message.photo)].filter((path): path is string => Boolean(path));
}

function chunks<T>(items: T[]) {
  const result: T[][] = [];
  for (let index = 0; index < items.length; index += batchSize) result.push(items.slice(index, index + batchSize));
  return result;
}

function cardIdOrder(id: string) {
  const [time, index] = id.split("-");
  return (Number(time) || 0) * 1000 + (Number(index) || 0);
}

export class CloudSync {
  private outbox: Outbox;
  private latest: AppData | null = null;
  private timer: number | undefined;
  private flushing = false;
  private stopped = false;

  constructor(private supabase: SupabaseClient, private userId: string, private onStatus: (status: SyncStatus) => void) {
    this.outbox = this.readOutbox();
    window.addEventListener("online", this.flushSoon);
    document.addEventListener("visibilitychange", this.flushWhenHidden);
  }

  stop() {
    this.stopped = true;
    window.clearTimeout(this.timer);
    window.removeEventListener("online", this.flushSoon);
    document.removeEventListener("visibilitychange", this.flushWhenHidden);
  }

  // ------------------------------------------------------------ browser copy

  private get cacheKey() { return `lingo-state:${this.userId}`; }
  private get outboxKey() { return `lingo-outbox:${this.userId}`; }

  readCache(): AppData | null {
    try {
      return parseStoredData(localStorage.getItem(this.cacheKey));
    } catch {
      return null;
    }
  }

  writeCache(data: AppData) {
    this.latest = data;
    try {
      localStorage.setItem(this.cacheKey, stringifyData(data));
    } catch (reason: unknown) {
      // The browser's storage is full: the database still has everything.
      console.warn("Could not keep a copy in the browser:", reason);
    }
  }

  /** Removes the browser copy, e.g. when signing out on a shared phone. */
  clearCache() {
    try {
      localStorage.removeItem(this.cacheKey);
      localStorage.removeItem(this.outboxKey);
    } catch {
      // nothing to remove
    }
  }

  private readOutbox(): Outbox {
    try {
      const saved = JSON.parse(localStorage.getItem(this.outboxKey) ?? "null") as Outbox | null;
      if (saved && typeof saved === "object") return { profile: saved.profile, encounters: saved.encounters ?? {}, cards: saved.cards ?? {} };
    } catch {
      // start empty
    }
    return { encounters: {}, cards: {} };
  }

  private writeOutbox() {
    try {
      localStorage.setItem(this.outboxKey, JSON.stringify(this.outbox));
    } catch {
      // kept in memory until sent
    }
  }

  get hasPendingChanges() {
    return Boolean(this.outbox.profile) || Object.keys(this.outbox.encounters).length > 0 || Object.keys(this.outbox.cards).length > 0;
  }

  // ------------------------------------------------------------ database → app

  /** The user's data from the database; null for a new account that has nothing saved yet. */
  async loadRemote(): Promise<AppData | null> {
    const [profileResult, encounterResult, cardResult] = await Promise.all([
      this.supabase.from("profiles").select("profile, categories, reviewed, reviewed_date").eq("user_id", this.userId).maybeSingle(),
      this.supabase.from("encounters").select("data").eq("user_id", this.userId).order("created_at", { ascending: false }),
      this.supabase.from("cards").select("id, target, meaning, pronunciation, context, status, marked_at").eq("user_id", this.userId)
    ]);
    const failed = profileResult.error ?? encounterResult.error ?? cardResult.error;
    if (failed) throw new Error(failed.message);
    if (!profileResult.data) return null;

    const cardRows = [...(cardResult.data ?? [])].sort((a, b) => cardIdOrder(a.id) - cardIdOrder(b.id));
    const cardStatus: Record<string, CardStatus> = {};
    const cardMarkedAt: Record<string, number> = {};
    for (const row of cardRows) {
      if (row.status) cardStatus[row.id] = row.status as CardStatus;
      if (row.marked_at) cardMarkedAt[row.id] = Number(row.marked_at);
    }
    return forToday({
      profile: { ...initialProfile, ...(profileResult.data.profile as object) },
      categories: profileResult.data.categories ?? [],
      encounters: (encounterResult.data ?? []).map((row) => upgradeEncounter(row.data as Encounter)),
      cards: cardRows.map(({ id, target, meaning, pronunciation, context }) => ({ id, target, meaning, pronunciation, context })),
      cardStatus,
      cardMarkedAt,
      reviewed: profileResult.data.reviewed ?? 0,
      reviewedDate: profileResult.data.reviewed_date ?? ""
    });
  }

  /** The database copy with the changes not sent yet (made offline or just now) applied on top. */
  withPendingChanges(remote: AppData, local: AppData | null): AppData {
    if (!local) return remote;
    const result: AppData = { ...remote };
    if (this.outbox.profile) {
      Object.assign(result, { profile: local.profile, categories: local.categories, reviewed: local.reviewed, reviewedDate: local.reviewedDate });
    }
    const encounters = new Map(remote.encounters.map((item) => [item.id, item]));
    for (const [id, op] of Object.entries(this.outbox.encounters)) {
      const mine = local.encounters.find((item) => item.id === id);
      if (op.kind === "delete") encounters.delete(id);
      else if (mine) encounters.set(id, mine);
    }
    result.encounters = Array.from(encounters.values()).sort((a, b) => b.createdAt - a.createdAt);

    const cards = new Map(remote.cards.map((card) => [card.id, card]));
    result.cardStatus = { ...remote.cardStatus };
    result.cardMarkedAt = { ...remote.cardMarkedAt };
    for (const [id, op] of Object.entries(this.outbox.cards)) {
      const mine = local.cards.find((card) => card.id === id);
      delete result.cardStatus[id];
      delete result.cardMarkedAt[id];
      if (op.kind === "delete" || !mine) {
        cards.delete(id);
        continue;
      }
      cards.set(id, mine);
      if (local.cardStatus[id]) result.cardStatus[id] = local.cardStatus[id];
      if (local.cardMarkedAt[id]) result.cardMarkedAt[id] = local.cardMarkedAt[id];
    }
    result.cards = Array.from(cards.values()).sort((a, b) => cardIdOrder(a.id) - cardIdOrder(b.id));
    return forToday(result);
  }

  // ------------------------------------------------------------ app → database

  /** Notes everything as changed: a new account uploads all it starts with. */
  trackAll(data: AppData) {
    this.outbox.profile = { kind: "upsert" };
    for (const item of data.encounters) this.outbox.encounters[item.id] = { kind: "upsert" };
    for (const card of data.cards) this.outbox.cards[card.id] = { kind: "upsert" };
    this.writeOutbox();
    this.flushSoon();
  }

  /** Notes what changed between two versions of the data. The screens never mutate objects, so a changed item is a new object. */
  track(previous: AppData, next: AppData) {
    let changed = false;
    if (previous.profile !== next.profile || previous.categories !== next.categories || previous.reviewed !== next.reviewed || previous.reviewedDate !== next.reviewedDate) {
      this.outbox.profile = { kind: "upsert" };
      changed = true;
    }

    const before = new Map(previous.encounters.map((item) => [item.id, item]));
    const now = new Set<string>();
    for (const item of next.encounters) {
      now.add(item.id);
      if (before.get(item.id) !== item) {
        this.outbox.encounters[item.id] = { kind: "upsert" };
        changed = true;
      }
    }
    for (const [id, item] of Array.from(before)) {
      if (!now.has(id)) {
        this.outbox.encounters[id] = { kind: "delete", at: Date.now(), photos: photoPathsOf(item) };
        changed = true;
      }
    }

    const cardsBefore = new Map(previous.cards.map((card) => [card.id, card]));
    const cardsNow = new Set<string>();
    for (const card of next.cards) {
      cardsNow.add(card.id);
      if (cardsBefore.get(card.id) !== card || previous.cardStatus[card.id] !== next.cardStatus[card.id] || previous.cardMarkedAt[card.id] !== next.cardMarkedAt[card.id]) {
        this.outbox.cards[card.id] = { kind: "upsert" };
        changed = true;
      }
    }
    for (const id of Array.from(cardsBefore.keys())) {
      if (!cardsNow.has(id)) {
        this.outbox.cards[id] = { kind: "delete", at: Date.now() };
        changed = true;
      }
    }

    if (changed) {
      this.writeOutbox();
      this.flushSoon();
    }
  }

  private flushSoon = () => this.schedule(flushDelay);
  private flushWhenHidden = () => {
    if (document.visibilityState === "hidden") void this.flush();
  };

  private schedule(delay: number) {
    if (this.stopped) return;
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void this.flush(), delay);
  }

  /** Sends the noted changes to the database. Safe to call at any time. */
  async flush() {
    const data = this.latest;
    if (this.flushing || this.stopped || !data) return;
    if (!this.hasPendingChanges) {
      this.onStatus("saved");
      return;
    }
    this.flushing = true;
    this.onStatus("saving");
    const sent: Array<() => void> = []; // removes each sent op, unless it was replaced meanwhile
    let nextDelete = Infinity;
    try {
      const { profile } = this.outbox;
      if (profile) {
        const { error } = await this.supabase.from("profiles").upsert({
          user_id: this.userId,
          profile: data.profile,
          categories: data.categories,
          reviewed: data.reviewed,
          reviewed_date: data.reviewedDate,
          updated_at: new Date().toISOString()
        });
        if (error) throw new Error(error.message);
        sent.push(() => { if (this.outbox.profile === profile) delete this.outbox.profile; });
      }

      nextDelete = Math.min(nextDelete, await this.flushTable("encounters", data, sent));
      nextDelete = Math.min(nextDelete, await this.flushTable("cards", data, sent));

      sent.forEach((remove) => remove());
      this.writeOutbox();
      this.flushing = false;
      if (this.hasPendingChanges) {
        // Changed meanwhile, or deletions still waiting for their Undo to expire.
        const waiting = Number.isFinite(nextDelete) ? Math.max(flushDelay, nextDelete - Date.now()) : flushDelay;
        this.onStatus("saving");
        this.schedule(waiting);
      } else {
        this.onStatus("saved");
      }
    } catch (reason: unknown) {
      sent.forEach((remove) => remove());
      this.writeOutbox();
      this.flushing = false;
      console.warn("Could not save to the database, trying again later:", reason);
      this.onStatus("offline");
      this.schedule(retryDelay);
    }
  }

  // Sends the upserts and the due deletions of one table; returns when the next deletion is due.
  private async flushTable(table: "encounters" | "cards", data: AppData, sent: Array<() => void>) {
    const ops = this.outbox[table];
    const upserts: Array<[string, Op]> = [];
    const deletes: Array<[string, Delete]> = [];
    let nextDue = Infinity;
    for (const [id, op] of Object.entries(ops)) {
      if (op.kind === "upsert") upserts.push([id, op]);
      else if (Date.now() - op.at >= deleteDelay) deletes.push([id, op]);
      else nextDue = Math.min(nextDue, op.at + deleteDelay);
    }
    const forget = (id: string, op: Op) => sent.push(() => { if (ops[id] === op) delete ops[id]; });

    const now = new Date().toISOString();
    const rows = upserts.flatMap(([id, op]): Record<string, unknown>[] => {
      if (table === "encounters") {
        const item = data.encounters.find((encounter) => encounter.id === id);
        if (!item) { forget(id, op); return []; } // already gone again
        return [{ user_id: this.userId, id, created_at: item.createdAt, data: item, updated_at: now }];
      }
      const card = data.cards.find((item) => item.id === id);
      if (!card) { forget(id, op); return []; }
      return [{ user_id: this.userId, id, target: card.target, meaning: card.meaning, pronunciation: card.pronunciation, context: card.context, status: data.cardStatus[id] ?? null, marked_at: data.cardMarkedAt[id] ?? null, updated_at: now }];
    });
    for (const batch of chunks(rows)) {
      const { error } = await this.supabase.from(table).upsert(batch);
      if (error) throw new Error(error.message);
    }
    for (const [id, op] of upserts) forget(id, op);

    for (const batch of chunks(deletes)) {
      const { error } = await this.supabase.from(table).delete().eq("user_id", this.userId).in("id", batch.map(([id]) => id));
      if (error) throw new Error(error.message);
      const photos = batch.flatMap(([, op]) => op.photos ?? []);
      // A photo that cannot be removed only takes up space; the encounter is gone either way.
      if (photos.length > 0) await this.supabase.storage.from(photoBucket).remove(photos);
      for (const [id, op] of batch) forget(id, op);
    }
    return nextDue;
  }
}

/** Uploads a photo (JPEG data URL) to the user's folder and returns its storage path. */
export async function uploadPhoto(supabase: SupabaseClient, userId: string, dataUrl: string) {
  const blob = await (await fetch(dataUrl)).blob();
  const path = `${userId}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from(photoBucket).upload(path, blob, { contentType: "image/jpeg" });
  if (error) throw new Error(translateNow("errors.photoUpload"));
  return path;
}

/** Removes photos that are no longer needed (e.g. after a failed translation). */
export async function deletePhotos(supabase: SupabaseClient, paths: string[]) {
  if (paths.length > 0) await supabase.storage.from(photoBucket).remove(paths);
}

