#!/usr/bin/env node
// Captures core rows created by the previous release before an upgrade and
// verifies they survive the new image's migrations and startup unchanged.

import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { Client } from "pg";

const TABLES = {
  users: {
    table: '"user"',
    columns: ["id", "name", "email", "email_verified", "role"],
  },
  businesses: {
    table: "businesses",
    columns: ["id", "slug", "name"],
  },
  members: {
    table: "business_members",
    columns: ["id", "business_id", "user_id", "role"],
  },
  inquiries: {
    table: "inquiries",
    columns: [
      "id",
      "business_id",
      "customer_name",
      "customer_email",
      "details",
      "status",
    ],
  },
  quotes: {
    table: "quotes",
    columns: [
      "id",
      "business_id",
      "inquiry_id",
      "quote_number",
      "status",
      "total_in_cents",
      "customer_name",
      "customer_email",
    ],
  },
  quoteItems: {
    table: "quote_items",
    columns: [
      "id",
      "business_id",
      "quote_id",
      "description",
      "quantity",
      "unit_price_in_cents",
      "line_total_in_cents",
    ],
  },
};

export async function readSnapshot(client) {
  const tables = {};
  for (const [key, definition] of Object.entries(TABLES)) {
    const columns = definition.columns.join(", ");
    const result = await client.query(
      `SELECT ${columns} FROM ${definition.table} ORDER BY id`,
    );
    tables[key] = result.rows;
  }
  return { version: 1, tables };
}

export function validateCapturedSnapshot(snapshot) {
  for (const key of Object.keys(TABLES)) {
    if (!Array.isArray(snapshot.tables[key]) || snapshot.tables[key].length === 0) {
      throw new Error(`Expected the previous release smoke to create ${key} rows.`);
    }
  }
  if (!snapshot.tables.quotes.some((quote) => quote.status === "sent")) {
    throw new Error("Expected the previous release smoke to create a sent quote.");
  }
}

export function compareSnapshots(expected, actual) {
  const errors = [];
  for (const key of Object.keys(TABLES)) {
    const expectedRows = expected.tables[key] ?? [];
    const actualRows = actual.tables[key] ?? [];
    if (actualRows.length < expectedRows.length) {
      errors.push(
        `${key}: expected at least ${expectedRows.length} rows, found ${actualRows.length}`,
      );
    }
    const byId = new Map(actualRows.map((row) => [row.id, row]));
    for (const row of expectedRows) {
      const current = byId.get(row.id);
      if (!current) {
        errors.push(`${key}: row ${row.id} is missing`);
        continue;
      }
      for (const [column, value] of Object.entries(row)) {
        if (JSON.stringify(current[column]) !== JSON.stringify(value)) {
          errors.push(
            `${key} row ${row.id} column ${column}: expected ${JSON.stringify(value)}, got ${JSON.stringify(current[column])}`,
          );
        }
      }
    }
  }
  return errors;
}

async function main() {
  const [command, file] = process.argv.slice(2);
  if (!["capture", "verify"].includes(command) || !file) {
    console.error("Usage: upgrade-data.mjs capture|verify <snapshot.json>");
    process.exit(1);
  }
  if (!process.env.DATABASE_URL) {
    console.error("upgrade-data: DATABASE_URL is required.");
    process.exit(1);
  }
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  try {
    await client.connect();
    if (command === "capture") {
      const snapshot = await readSnapshot(client);
      validateCapturedSnapshot(snapshot);
      writeFileSync(file, `${JSON.stringify(snapshot, null, 2)}\n`, "utf8");
      console.log(
        `upgrade-data: captured ${Object.keys(TABLES)
          .map((key) => `${snapshot.tables[key].length} ${key}`)
          .join(", ")}.`,
      );
      return;
    }
    const expected = JSON.parse(readFileSync(file, "utf8"));
    const actual = await readSnapshot(client);
    const errors = compareSnapshots(expected, actual);
    if (errors.length > 0) {
      console.error("upgrade-data: previous release data did not survive the upgrade:");
      for (const error of errors.slice(0, 20)) console.error(`  - ${error}`);
      process.exitCode = 1;
      return;
    }
    console.log("upgrade-data: previous release data survived the upgrade unchanged.");
  } catch (error) {
    console.error("upgrade-data: failed.");
    console.error(error);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  main();
}
