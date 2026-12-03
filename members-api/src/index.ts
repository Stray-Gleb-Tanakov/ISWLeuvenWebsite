import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { secureHeaders } from "hono/secure-headers";
import { db, dbEnabled, migrate } from "./db.ts";
import { members } from "./members.ts";

const app = new Hono().basePath("/api");

// JSON only: nothing here may be framed, sniffed or run as a page. HSTS is left to the TLS proxy in front
// (its default includeSubDomains would force every *.iswleuven.be site onto HTTPS).
app.use(
  secureHeaders({
    strictTransportSecurity: false,
    contentSecurityPolicy: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
    xFrameOptions: "DENY",
  }),
);

app.onError((err, c) => {
  console.error(err);
  return c.json({ error: "Internal server error" }, 500);
});

app.get("/livez", (c) => c.text("ok"));
app.get("/health", async (c) => {
  if (db) await db.query("SELECT 1");
  return c.text("ok");
});

app.route("/members", members);

await migrate();
const port = Number(process.env.PORT ?? 3000);
serve({ fetch: app.fetch, port }, () =>
  console.log(`members-api listening on :${port} (db ${dbEnabled ? "on" : "off: email only"})`),
);
