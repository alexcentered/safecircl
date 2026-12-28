import { PGlite } from "@electric-sql/pglite";
import { MIGRATIONS } from "./migrations-data.js";

const cache = globalThis;

async function startBrowserDb() {
  const db = new PGlite("idb://safecircl-preview");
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

export async function browserSql(text, params = []) {
  cache.dbBrowser ??= startBrowserDb().catch((error) => {
    cache.dbBrowser = undefined;
    throw error;
  });
  return (await (await cache.dbBrowser).query(text, params)).rows;
}

export async function closeBrowserDb() {
  if (cache.dbBrowser) {
    const db = await cache.dbBrowser;
    await db.close();
    cache.dbBrowser = undefined;
  }
}
