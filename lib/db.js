export async function sql(text, params = []) {
  // Use process.env directly so the Pages client build can dead-code the server import.
  if (process.env.NEXT_PUBLIC_STATIC_PREVIEW === "1") {
    if (typeof window === "undefined") {
      throw new Error("SafeCircl static preview storage only runs in the browser.");
    }
    const { browserSql } = await import("./db-browser.js");
    return browserSql(text, params);
  }
  const { serverSql } = await import("./db-server.js");
  return serverSql(text, params);
}

export async function closeDb() {
  if (process.env.NEXT_PUBLIC_STATIC_PREVIEW === "1") {
    if (typeof window === "undefined") return;
    const { closeBrowserDb } = await import("./db-browser.js");
    return closeBrowserDb();
  }
  const { closeServerDb } = await import("./db-server.js");
  return closeServerDb();
}
