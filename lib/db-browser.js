import { PGlite } from "@electric-sql/pglite";
import { MIGRATIONS } from "./migrations-data.js";

const cache = globalThis;
const IDB_NAME = "safecircl-preview";

export class BrowserStorageError extends Error {
  constructor(message, { retryable = true, cause } = {}) {
    super(message);
    this.name = "BrowserStorageError";
    this.retryable = retryable;
    if (cause) this.cause = cause;
  }
}

function friendlyStorageMessage(error) {
  const text = String(error?.message || error || "");
  if (/quota| QuotaExceeded/i.test(text)) {
    return "This browser is out of storage space for SafeCircl. Free some space, leave private browsing if you are in it, and try again.";
  }
  if (/insecure|SecurityError|The operation is insecure|IndexedDB/i.test(text)) {
    return "This browser blocked local storage for SafeCircl. Turn off private browsing or Lockdown Mode for this site, allow website data, and try again.";
  }
  if (/Failed to fetch|NetworkError|Load failed|wasm|WebAssembly/i.test(text)) {
    return "SafeCircl could not download the preview database files. Check your connection and try again.";
  }
  return "SafeCircl could not start the browser preview database. Try again, or use another browser if this keeps happening.";
}

async function probeIndexedDb() {
  if (typeof indexedDB === "undefined") {
    throw new BrowserStorageError("IndexedDB is not available in this browser.", { retryable: false });
  }
  await new Promise((resolve, reject) => {
    let settled = false;
    const request = indexedDB.open(`safecircl-probe-${Date.now()}`);
    const fail = (error) => {
      if (settled) return;
      settled = true;
      reject(error || new Error("IndexedDB open failed."));
    };
    request.onerror = () => fail(request.error || new Error("IndexedDB open failed."));
    request.onblocked = () => fail(new Error("IndexedDB open blocked."));
    request.onsuccess = () => {
      const db = request.result;
      const name = db.name;
      db.close();
      const del = indexedDB.deleteDatabase(name);
      del.onsuccess = () => {
        if (!settled) {
          settled = true;
          resolve();
        }
      };
      del.onerror = () => {
        if (!settled) {
          settled = true;
          resolve();
        }
      };
      del.onblocked = () => {
        if (!settled) {
          settled = true;
          resolve();
        }
      };
    };
  });
}

async function migrate(db) {
  await db.exec("create table if not exists schema_migrations (name text primary key)");
  const done = new Set((await db.query("select name from schema_migrations")).rows.map((r) => r.name));
  for (const migration of MIGRATIONS.filter((row) => !done.has(row.name))) {
    await db.transaction(async (tx) => {
      await tx.exec(migration.sql);
      await tx.query("insert into schema_migrations (name) values ($1)", [migration.name]);
    });
  }
  return db;
}

async function startBrowserDb() {
  let idbError;
  try {
    await probeIndexedDb();
    const db = new PGlite(`idb://${IDB_NAME}`);
    await migrate(db);
    cache.dbBrowserEphemeral = false;
    return db;
  } catch (error) {
    idbError = error;
  }

  try {
    const memory = new PGlite();
    await migrate(memory);
    cache.dbBrowserEphemeral = true;
    return memory;
  } catch (error) {
    throw new BrowserStorageError(friendlyStorageMessage(idbError || error), {
      retryable: true,
      cause: error,
    });
  }
}

export function isBrowserDbEphemeral() {
  return Boolean(cache.dbBrowserEphemeral);
}

export async function ensureBrowserDb() {
  cache.dbBrowser ??= startBrowserDb().catch((error) => {
    cache.dbBrowser = undefined;
    throw error instanceof BrowserStorageError
      ? error
      : new BrowserStorageError(friendlyStorageMessage(error), { cause: error });
  });
  return cache.dbBrowser;
}

export async function browserSql(text, params = []) {
  const db = await ensureBrowserDb();
  return (await db.query(text, params)).rows;
}

export async function closeBrowserDb() {
  if (cache.dbBrowser) {
    const db = await cache.dbBrowser.catch(() => null);
    if (db) await db.close().catch(() => undefined);
    cache.dbBrowser = undefined;
    cache.dbBrowserEphemeral = false;
  }
}

export async function resetBrowserDb() {
  await closeBrowserDb();
  if (typeof indexedDB !== "undefined") {
    await new Promise((resolve) => {
      const del = indexedDB.deleteDatabase(`/pglite/${IDB_NAME}`);
      const done = () => resolve();
      del.onsuccess = done;
      del.onerror = done;
      del.onblocked = done;
    });
  }
}
