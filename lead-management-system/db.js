import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const { Pool } = pg;
const here = path.dirname(fileURLToPath(import.meta.url));
const dataFile = path.join(here, "data", "leads.json");
const usePostgres = Boolean(process.env.DATABASE_URL);
const pool = usePostgres
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.NODE_ENV === "production" ? { rejectUnauthorized: false } : false,
    })
  : null;

async function readLocal() {
  try {
    return JSON.parse(await fs.readFile(dataFile, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    await fs.mkdir(path.dirname(dataFile), { recursive: true });
    await fs.writeFile(dataFile, "[]");
    return [];
  }
}

async function writeLocal(leads) {
  await fs.mkdir(path.dirname(dataFile), { recursive: true });
  await fs.writeFile(dataFile, JSON.stringify(leads, null, 2));
}

export async function initDatabase() {
  if (!pool) {
    await readLocal();
    return;
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS leads (
      id UUID PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      company TEXT,
      interest TEXT NOT NULL,
      message TEXT,
      status TEXT NOT NULL DEFAULT 'New',
      email_status TEXT NOT NULL DEFAULT 'Pending',
      tracking_token UUID NOT NULL UNIQUE,
      opens INTEGER NOT NULL DEFAULT 0,
      clicks INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      last_opened_at TIMESTAMPTZ,
      last_clicked_at TIMESTAMPTZ
    )
  `);
}

export async function createLead(lead) {
  if (pool) {
    const { rows } = await pool.query(
      `INSERT INTO leads
       (id, name, email, company, interest, message, tracking_token, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [lead.id, lead.name, lead.email, lead.company, lead.interest, lead.message, lead.tracking_token, lead.created_at],
    );
    return rows[0];
  }

  const leads = await readLocal();
  leads.push(lead);
  await writeLocal(leads);
  return lead;
}

export async function listLeads() {
  if (pool) {
    const { rows } = await pool.query("SELECT * FROM leads ORDER BY created_at DESC");
    return rows;
  }
  return (await readLocal()).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
}

export async function updateEmailStatus(id, status) {
  if (pool) {
    await pool.query("UPDATE leads SET email_status = $1 WHERE id = $2", [status, id]);
    return;
  }
  const leads = await readLocal();
  const lead = leads.find((item) => item.id === id);
  if (lead) lead.email_status = status;
  await writeLocal(leads);
}

export async function updateLeadStatus(id, status) {
  if (pool) {
    const { rows } = await pool.query(
      "UPDATE leads SET status = $1 WHERE id = $2 RETURNING *",
      [status, id],
    );
    return rows[0];
  }
  const leads = await readLocal();
  const lead = leads.find((item) => item.id === id);
  if (!lead) return null;
  lead.status = status;
  await writeLocal(leads);
  return lead;
}

export async function recordEngagement(token, type) {
  const isOpen = type === "open";
  if (pool) {
    const field = isOpen ? "opens" : "clicks";
    const timestamp = isOpen ? "last_opened_at" : "last_clicked_at";
    await pool.query(
      `UPDATE leads SET ${field} = ${field} + 1, ${timestamp} = NOW() WHERE tracking_token = $1`,
      [token],
    );
    return;
  }
  const leads = await readLocal();
  const lead = leads.find((item) => item.tracking_token === token);
  if (lead) {
    const now = new Date().toISOString();
    if (isOpen) {
      lead.opens = (lead.opens || 0) + 1;
      lead.last_opened_at = now;
    } else {
      lead.clicks = (lead.clicks || 0) + 1;
      lead.last_clicked_at = now;
    }
    await writeLocal(leads);
  }
}

export async function getMetrics() {
  const leads = await listLeads();
  const totalOpens = leads.reduce((sum, lead) => sum + Number(lead.opens || 0), 0);
  const totalClicks = leads.reduce((sum, lead) => sum + Number(lead.clicks || 0), 0);
  const emailed = leads.filter((lead) => ["Sent", "Demo sent"].includes(lead.email_status)).length;
  return {
    total: leads.length,
    emailed,
    opened: leads.filter((lead) => Number(lead.opens) > 0).length,
    clicked: leads.filter((lead) => Number(lead.clicks) > 0).length,
    totalOpens,
    totalClicks,
    conversionRate: leads.length
      ? Math.round((leads.filter((lead) => lead.status === "Converted").length / leads.length) * 100)
      : 0,
  };
}

