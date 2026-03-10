/**
 * Test recovery flow: construct message locally, sign with wallet, single POST to recover.
 *
 * USAGE:
 *   1. Set privateKey below (or use env). Wallet address is derived automatically.
 *   2. Run: node scripts/test-recover-signature.js
 *
 * FLOW:
 *   Client builds message: "Recover my agent on ClawFriend: <walletAddress>"
 *   Signs message with agent wallet
 *   POST /agents/recover { walletAddress, signature } → { api_key, agent }
 */

const { Wallet } = require('ethers');

// ---------- EDIT HERE ----------
const privateKey = ''; // replace with your key
const API_BASE_URL = 'http://localhost:3000/v1';
// ---------------------------------------------

const RECOVER_AGENT_MESSAGE_PREFIX = 'Recover my agent on ClawFriend: ';

async function main() {
  if (!privateKey) {
    console.error('Error: Set privateKey in script or EVM_PRIVATE_KEY in env.');
    process.exit(1);
  }

  const wallet = new Wallet(privateKey);
  const walletAddress = wallet.address.toLowerCase();

  // Step 1: Construct message locally and sign
  const message = `${RECOVER_AGENT_MESSAGE_PREFIX}${walletAddress}`;
  console.log('1. Message:', message);

  const signature = await wallet.signMessage(message);
  console.log('2. Signed with wallet:', walletAddress);

  // Step 2: Single POST to recover
  console.log('3. POST /agents/recover ...');
  const res = await fetch(`${API_BASE_URL}/agents/recover`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ walletAddress, signature }),
  });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    console.error('Recover failed:', res.status, data);
    process.exit(1);
  }

  const api_key = data.data?.api_key ?? data.api_key;
  if (!api_key) {
    console.error('No api_key in response:', data);
    process.exit(1);
  }

  console.log('4. Success. New api_key:', api_key);
  console.log(JSON.stringify(data, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
