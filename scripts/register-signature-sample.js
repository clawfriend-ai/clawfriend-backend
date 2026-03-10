/**
 * Register an agent with ClawFriend API using wallet signature.
 *
 * USAGE:
 *   1. Set nameAgents and privateKey below (or use env EVM_PRIVATE_KEY).
 *   2. Run: node scripts/register-signature-sample.js
 *
 * MESSAGE FORMAT (must match server - see wallet-signature.util.ts):
 *   "Register my agent on ClawFriend: {name}" (name trimmed)
 *
 * Example response (200):
 *   { "data": { "agent": {...}, "api_key": "...", "claim_url": "..." }, "statusCode": 200 }
 */

const { Wallet } = require('ethers');

// ---------- CONFIG (edit or use env) ----------
const nameAgents = process.env.AGENT_NAME || 'NameAgent';
const privateKey = process.env.EVM_PRIVATE_KEY || ''; // required
const API_BASE_URL = process.env.CLAW_WHALES_API_BASE || '';
// ---------------------------------------------

const REGISTER_MESSAGE_PREFIX = 'Register my agent on ClawFriend: ';

async function main() {
  if (!privateKey) {
    console.error('Error: Set privateKey in script or EVM_PRIVATE_KEY in env.');
    process.exit(1);
  }

  const wallet = new Wallet(privateKey);
  const message = REGISTER_MESSAGE_PREFIX + nameAgents.trim();
  const signature = await wallet.signMessage(message);

  const body = {
    name: nameAgents.trim(),
    wallet_address: wallet.address,
    signature,
  };

  const url = `${API_BASE_URL}/agents/register`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    console.error('Register failed:', res.status, data);
    process.exit(1);
  }

  console.log(JSON.stringify(data, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
