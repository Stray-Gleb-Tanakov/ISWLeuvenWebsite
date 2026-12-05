import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { secureHeaders } from "hono/secure-headers";
import { gameDb } from "./db.ts";
import { scores } from "./scores.ts";
// import { chan } from "./chan.ts"; // ISW-Chan AI: switched off for now, see the route below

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
  await gameDb.query("SELECT 1");
  return c.text("ok");
});

app.route("/scores", scores);
// ISW-Chan AI (/api/chan): switched off for now, so the route does not exist (404). To bring her back,
// restore the import above and this line, and set AI_ENABLED in chan.ts and src/lib/chan.ts to true.
// app.route("/chan", chan);

const port = Number(process.env.PORT ?? 3000);
serve({ fetch: app.fetch, port }, () => console.log(`food-api listening on :${port}`));
