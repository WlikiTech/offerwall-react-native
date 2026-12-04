#!/usr/bin/env node
// Demo only: signs a user link the way YOUR server must, and writes it to rewardrail.link.json (never committed).
// The secret stays in this shell and never enters the app bundle. A link is good for 15 minutes: run it again then.
//
//   REWARDRAIL_SECRET=… node scripts/sign-link.js pk_your_placement_key [userId] [endpoint]
//   endpoint: empty for Rewardrail's server; http://10.0.2.2:8200 (Android emulator) or http://127.0.0.1:8200
//   (iOS simulator) for a local one.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const [placementKey, userId = 'demo-user-1', endpoint = ''] = process.argv.slice(2);
const secret = process.env.REWARDRAIL_SECRET;
if (!placementKey || !secret) {
  console.error('Usage: REWARDRAIL_SECRET=… node scripts/sign-link.js pk_… [userId] [endpoint]');
  process.exit(1);
}

const timestamp = Math.floor(Date.now() / 1000);
const signature = crypto.createHmac('sha256', secret).update(`${placementKey}|${userId}|${timestamp}`).digest('hex');
const file = path.join(__dirname, '..', 'rewardrail.link.json');
fs.writeFileSync(file, JSON.stringify({ endpoint, placementKey, userId, timestamp, signature }, null, 2) + '\n');
console.log(`Wrote ${path.basename(file)} for ${userId}; good until ${new Date((timestamp + 900) * 1000).toLocaleTimeString()}.`);
