#!/usr/bin/env node
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL missing");
  process.exit(1);
}

// Hosted Postgres providers such as Render require TLS. node-postgres does not
// negotiate SSL unless sslmode is present, so add it for remote connections.
let connectionString = url;
const isLocal = /(^|@)(localhost|127\.0\.0\.1)(:|\/|$)/.test(url);
if (!isLocal && !/[?&]sslmode=/.test(url)) {
  connectionString += (url.includes("?") ? "&" : "?") + "sslmode=require";
}

const sqlPath = path.join(__dirname, "..", "migrations", "20260623172511_flowstate-init.sql");
const sql = fs.readFileSync(sqlPath, "utf8");
const client = new Client({ connectionString });

client
  .connect()
  .then(() => client.query(sql))
  .then(() => {
    console.log("Migrations applied");
  })
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => client.end());
