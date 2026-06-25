import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import {
  createLead,
  getMetrics,
  initDatabase,
  listLeads,
  recordEngagement,
  updateEmailStatus,
  updateLeadStatus,
} from "./db.js";
import { sendWelcomeEmail } from "./mailer.js";

const app = express();
const port = process.env.PORT || 3000;
const here = path.dirname(fileURLToPath(import.meta.url));
const allowedStatuses = new Set(["New", "Contacted", "Qualified", "Converted", "Lost"]);
const pixel = Buffer.from("R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==", "base64");

app.set("trust proxy", 1);
app.use(express.json({ limit: "100kb" }));
app.use(express.static(path.join(here, "public")));

app.get("/api/health", (_req, res) => res.json({ ok: true, service: "leadflow" }));

app.post("/api/leads", async (req, res, next) => {
  try {
    const { name, email, company = "", interest, message = "" } = req.body;
    if (!name?.trim() || !email?.trim() || !interest?.trim()) {
      return res.status(400).json({ error: "Name, email and interest are required." });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: "Please enter a valid email address." });
    }

    const lead = await createLead({
      id: crypto.randomUUID(),
      name: name.trim().slice(0, 100),
      email: email.trim().toLowerCase().slice(0, 180),
      company: company.trim().slice(0, 120),
      interest: interest.trim().slice(0, 120),
      message: message.trim().slice(0, 1500),
      status: "New",
      email_status: "Pending",
      tracking_token: crypto.randomUUID(),
      opens: 0,
      clicks: 0,
      created_at: new Date().toISOString(),
      last_opened_at: null,
      last_clicked_at: null,
    });

    const appUrl = process.env.APP_URL || `${req.protocol}://${req.get("host")}`;
    sendWelcomeEmail(lead, appUrl)
      .then(({ status }) => updateEmailStatus(lead.id, status))
      .catch(async (error) => {
        console.error("Email error:", error.message);
        await updateEmailStatus(lead.id, "Failed");
      });

    res.status(201).json({ message: "Thanks! Your details are safely recorded.", id: lead.id });
  } catch (error) {
    next(error);
  }
});

app.get("/api/leads", async (_req, res, next) => {
  try {
    res.json(await listLeads());
  } catch (error) {
    next(error);
  }
});

app.get("/api/metrics", async (_req, res, next) => {
  try {
    res.json(await getMetrics());
  } catch (error) {
    next(error);
  }
});

app.patch("/api/leads/:id/status", async (req, res, next) => {
  try {
    if (!allowedStatuses.has(req.body.status)) {
      return res.status(400).json({ error: "Invalid lead status." });
    }
    const lead = await updateLeadStatus(req.params.id, req.body.status);
    if (!lead) return res.status(404).json({ error: "Lead not found." });
    res.json(lead);
  } catch (error) {
    next(error);
  }
});

app.get("/t/open/:token.gif", async (req, res) => {
  await recordEngagement(req.params.token, "open").catch(console.error);
  res.set({ "Content-Type": "image/gif", "Cache-Control": "no-store, max-age=0" }).send(pixel);
});

app.get("/t/click/:token", async (req, res) => {
  await recordEngagement(req.params.token, "click").catch(console.error);
  const fallback = process.env.APP_URL || `${req.protocol}://${req.get("host")}`;
  let destination = fallback;
  try {
    const candidate = new URL(req.query.url || fallback);
    const trusted = new URL(fallback);
    if (candidate.host === trusted.host) destination = candidate.toString();
  } catch {}
  res.redirect(destination);
});

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ error: "Something went wrong. Please try again." });
});

await initDatabase();
app.listen(port, () => console.log(`LeadFlow running on http://localhost:${port}`));

