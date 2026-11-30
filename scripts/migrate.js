#!/usr/bin/env node
const fs = require('fs');
const { Client } = require('pg');
const url = process.env.DATABASE_URL;
if (!url) { console.error('DATABASE_URL missing'); process.exit(1); }
const sql = fs.readFileSync('migrations/20260623172511_flowstate-init.sql','utf8');
const client = new Client({ connectionString: url });
client.connect().then(()=>client.query(sql)).then(()=>{ console.log('Migrations applied'); client.end(); }).catch(e=>{ console.error(e); process.exit(1); });