/**
 * Buy one share of a subject with supply < 5 (lowest supply first).
 *
 * ENV: PRIVATE_KEY_BUYER, API_ENDPOINT, RPC_URL (from .env or env)
 * 1. Check wallet exists as agent (GET /v1/agents/subject/{wallet})
 * 2. GET /v1/share?minSupply=0&maxSupply=4&limit=1
 * 3. GET /v1/share/quote (buy 1 share, with wallet_address for tx)
 * 4. Send transaction
 *
 * Run: yarn buy-share-supply-lower-5  or  node scripts/buy-random-a-share-supply-lower-5.js
 */

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const { Wallet, JsonRpcProvider } = require('ethers');

const PRIVATE_KEY_BUYER = process.env.PRIVATE_KEY_BUYER || '';
const rawApiBase = (process.env.API_ENDPOINT || process.env.API_BASE_URL || '').trim().replace(/\/$/, '');
const API_ENDPOINT = rawApiBase
  ? rawApiBase.startsWith('http://') || rawApiBase.startsWith('https://')
    ? rawApiBase
    : `https://${rawApiBase}`
  : '';
const RPC_URL = (process.env.RPC_URL || '').trim();

async function main() {
  if (!PRIVATE_KEY_BUYER) {
    console.error('Error: PRIVATE_KEY_BUYER is required.');
    process.exit(1);
  }
  if (!API_ENDPOINT) {
    console.error('Error: API_ENDPOINT or API_BASE_URL is required.');
    process.exit(1);
  }
  if (!RPC_URL) {
    console.error('Error: RPC_URL is required.');
    process.exit(1);
  }

  const provider = new JsonRpcProvider(RPC_URL);
  const wallet = new Wallet(PRIVATE_KEY_BUYER, provider);
  const walletAddress = wallet.address;

  const agentUrl = `${API_ENDPOINT}/v1/agents/subject/${walletAddress}`;
  const agentRes = await fetch(agentUrl);
  if (!agentRes.ok) {
    console.error('Agent not found for wallet:', walletAddress, agentRes.status);
    process.exit(1);
  }

  const sharesUrl = `${API_ENDPOINT}/v1/share?minSupply=0&maxSupply=4&limit=1&sortOrder=ASC`;
  const sharesRes = await fetch(sharesUrl);
  const sharesBody = await sharesRes.json().catch(() => ({}));
  if (!sharesRes.ok) {
    console.error('Get shares failed:', sharesRes.status, sharesBody);
    process.exit(1);
  }

  const results = sharesBody.data?.results ?? sharesBody.results ?? [];
  if (results.length === 0) {
    console.error('No share with supply < 5 found.');
    process.exit(1);
  }

  const subjectAddress = results[0].subject;

  const quoteUrl =
    `${API_ENDPOINT}/v1/share/quote?side=buy&shares_subject=${encodeURIComponent(subjectAddress)}` +
    `&amount=1&wallet_address=${encodeURIComponent(walletAddress)}`;
  const quoteRes = await fetch(quoteUrl);
  const quoteBody = await quoteRes.json().catch(() => ({}));
  if (!quoteRes.ok) {
    console.error('Get quote failed:', quoteRes.status, quoteBody);
    process.exit(1);
  }

  const payload = quoteBody.data ?? quoteBody;
  const txParams = payload.transaction;
  if (!txParams?.to || !txParams?.data) {
    console.error('Quote response missing transaction (to, data).', payload);
    process.exit(1);
  }

  const tx = await wallet.sendTransaction({
    to: txParams.to,
    data: txParams.data,
    value: txParams.value ? BigInt(txParams.value) : 0n,
  });
  console.log('Transaction sent:', tx.hash);
  const receipt = await tx.wait();
  console.log('Confirmed in block:', receipt.blockNumber);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
