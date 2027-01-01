#!/usr/bin/env node
/**
 * Seed Supabase `providers` from ivs_news/providers.json (upsert on name).
 *
 * Env (from ivs_news/.env or shell):
 *   SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY
 *
 * Optional `renames` run before the upsert. Each entry updates the row whose
 * `name` is `from` to the new name and fields, so a renamed provider does not
 * remain beside a newly inserted row. The step is idempotent:
 *   - only the old name exists: update that row
 *   - only the new name exists: refresh that row
 *   - both exist: refresh the new row, then delete the old row
 *   - neither exists: insert the new row
 *
 * Usage:
 *   node scripts/seed-providers.mjs
 *   node scripts/seed-providers.mjs /path/to/providers.json
 */

import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const defaultInput = join(__dirname, "../../ivs_news/providers.json");

function normalizeCategory(raw) {
  const value = raw.trim();
  if (!value) return null;
  if (/^ai video intelligence$/i.test(value)) return "AI Video Intelligence";
  if (/vms|video management/i.test(value)) return "VMS";
  if (/facial/i.test(value)) return "Facial Recognition";
  if (/lpr|ocr/i.test(value)) return "LPR/OCR";
  if (/edge ai/i.test(value)) return "Edge AI Hardware";
  // Keep in sync with normalizeDirectoryCategory in lib/directory.ts.
  if (/\blidar\b|3d sensing|lidar\s*\/\s*3d/i.test(value)) {
    return "3D / LiDAR Sensing";
  }
  if (
    /object recognition|video analytics|behavior analytics|anomaly detection/i.test(
      value
    )
  ) {
    return "Object Recognition";
  }
  return value;
}

function parseCategories(raw) {
  if (!raw || typeof raw !== "string") return [];
  return [...new Set(raw.split(",").map(normalizeCategory).filter(Boolean))];
}

function loadEnvFile(path) {
  try {
    const text = readFileSync(path, "utf8");
    for (const line of text.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      let value = trimmed.slice(eq + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (process.env[key] === undefined) {
        process.env[key] = value;
      }
    }
  } catch {
    // optional .env
  }
}

loadEnvFile(join(__dirname, "../../ivs_news/.env"));
loadEnvFile(join(__dirname, "../.env.local"));
loadEnvFile(join(__dirname, "../.env"));

const supabaseUrl = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  console.error(
    "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Set them in the environment or ivs_news/.env."
  );
  process.exit(1);
}

const inputPath = resolve(process.argv[2] ?? defaultInput);
const payload = JSON.parse(readFileSync(inputPath, "utf8"));
const sourceProviders = payload.providers ?? payload;

if (!Array.isArray(sourceProviders)) {
  console.error("Expected providers array in JSON.");
  process.exit(1);
}

function providerRow(provider) {
  const categorySource = Array.isArray(provider.category)
    ? provider.category.join(", ")
    : Array.isArray(provider.categories)
      ? provider.categories.join(", ")
      : provider.category;
  return {
    name: provider.name,
    category: parseCategories(categorySource),
    description: provider.description ?? null,
    website: provider.website ?? null,
    logo_url: provider.logo_url ?? provider.logoUrl ?? null,
    thumbnail_url: provider.thumbnail_url ?? provider.thumbnailUrl ?? null,
    status: provider.status ?? "active",
  };
}

const rows = sourceProviders.map(providerRow);

const supabase = createClient(supabaseUrl, serviceRoleKey);

async function applyRenames(renames) {
  if (!Array.isArray(renames) || renames.length === 0) return;

  for (const rename of renames) {
    const from = typeof rename.from === "string" ? rename.from.trim() : "";
    const row = providerRow(rename);
    const to = row.name?.trim();
    if (!from || !to || from === to) {
      console.error("Each rename needs a from name and a different name.");
      process.exit(1);
    }

    const { data: matches, error: readError } = await supabase
      .from("providers")
      .select("id,name")
      .in("name", [from, to]);

    if (readError) {
      console.error("Rename lookup failed:", readError.message);
      process.exit(1);
    }

    const oldRow = (matches ?? []).find((match) => match.name === from);
    const newRow = (matches ?? []).find((match) => match.name === to);

    if (oldRow && !newRow) {
      const { error } = await supabase
        .from("providers")
        .update(row)
        .eq("id", oldRow.id);
      if (error) {
        console.error(`Rename ${from} -> ${to} failed:`, error.message);
        process.exit(1);
      }
      console.log(`Renamed ${from} -> ${to}`);
      continue;
    }

    if (!oldRow && newRow) {
      const { error } = await supabase
        .from("providers")
        .update(row)
        .eq("id", newRow.id);
      if (error) {
        console.error(`Update ${to} failed:`, error.message);
        process.exit(1);
      }
      console.log(`Updated ${to} (already renamed)`);
      continue;
    }

    if (oldRow && newRow) {
      const { error: updateError } = await supabase
        .from("providers")
        .update(row)
        .eq("id", newRow.id);
      if (updateError) {
        console.error(`Update ${to} failed:`, updateError.message);
        process.exit(1);
      }
      const { error: deleteError } = await supabase
        .from("providers")
        .delete()
        .eq("id", oldRow.id);
      if (deleteError) {
        console.error(`Could not remove stale ${from} row:`, deleteError.message);
        process.exit(1);
      }
      console.log(`Removed stale ${from}; kept ${to}`);
      continue;
    }

    const { error } = await supabase.from("providers").insert(row);
    if (error) {
      console.error(`Insert ${to} failed:`, error.message);
      process.exit(1);
    }
    console.log(`Inserted ${to}; no ${from} row to rename`);
  }
}

await applyRenames(payload.renames);

const { data, error } = await supabase
  .from("providers")
  .upsert(rows, { onConflict: "name" })
  .select("id,name");

if (error) {
  console.error("Upsert failed:", error.message);
  process.exit(1);
}

console.log(`Upserted ${data?.length ?? rows.length} providers from ${inputPath}`);
