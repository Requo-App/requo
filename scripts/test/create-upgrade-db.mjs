#!/usr/bin/env node
// Creates a fresh database for the upgrade smoke test. Connects to the
// maintenance database derived from DATABASE_URL.

import { Client } from "pg";

const name = process.argv[2] ?? "requo_upgrade";
if (!/^[a-z][a-z0-9_]*$/.test(name)) {
  console.error(`create-upgrade-db: invalid database name "${name}".`);
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error("create-upgrade-db: DATABASE_URL is required.");
  process.exit(1);
}

const adminUrl = new URL(process.env.DATABASE_URL);
adminUrl.pathname = "/postgres";
const client = new Client({ connectionString: adminUrl.toString() });
try {
  await client.connect();
  await client.query(`CREATE DATABASE ${name}`);
  console.log(`create-upgrade-db: created ${name}.`);
} catch (error) {
  console.error("create-upgrade-db: failed to create the database.");
  console.error(error);
  process.exitCode = 1;
} finally {
  await client.end();
}
