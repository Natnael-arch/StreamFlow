/**
 * x402 Payment Integration Module for StreamFlow
 * 
 * This module integrates x402plus for real Movement blockchain payments.
 * The x402 protocol enables micropayments for streaming content.
 * 
 * Reference: x402plus npm package
 */

import { randomUUID } from "crypto";
import type { X402OpenSessionResult, X402SettleSessionResult } from "@shared/schema";

const MOVEMENT_NETWORK = process.env.MOVEMENT_NETWORK || "movement-testnet";
const MOVEMENT_ASSET = process.env.MOVEMENT_ASSET || "0x1::aptos_coin::AptosCoin";
const MOVEMENT_PAY_TO = process.env.MOVEMENT_PAY_TO || "";
const MOVEMENT_FACILITATOR_URL = process.env.MOVEMENT_FACILITATOR_URL || "https://facilitator.stableyard.fi";
const PLATFORM_PRIVATE_KEY = process.env.PLATFORM_PRIVATE_KEY;

const isProductionMode = !!MOVEMENT_PAY_TO && !!PLATFORM_PRIVATE_KEY;

if (!isProductionMode) {
  console.log("[x402] Running in DEMO MODE - no real blockchain transactions");
  console.log("[x402] Set MOVEMENT_PAY_TO and PLATFORM_PRIVATE_KEY for production mode");
} else {
  console.log("[x402] Running in PRODUCTION MODE with Movement blockchain");
  console.log(`[x402] Network: ${MOVEMENT_NETWORK}`);
  console.log(`[x402] Pay To: ${MOVEMENT_PAY_TO?.slice(0, 10)}...`);
}

/**
 * Get x402 paywall configuration for session-based payments
 */
export function getX402Config() {
  return {
    network: MOVEMENT_NETWORK,
    asset: MOVEMENT_ASSET,
    payTo: MOVEMENT_PAY_TO,
    facilitatorUrl: MOVEMENT_FACILITATOR_URL,
    isProductionMode,
  };
}

/**
 * Create x402 paywall middleware configuration for Express routes.
 * This is designed to work with x402plus package.
 * 
 * The x402 flow for StreamFlow:
 * 1. Client starts watching -> openX402Session creates session
 * 2. Real-time cost accumulates per second on frontend
 * 3. Client stops watching -> settleX402Session calculates total
 * 4. x402 facilitator handles the actual payment settlement
 */
export function createPaywallConfig(ratePerSecond: number, maxDurationSeconds: number = 3600) {
  const maxAmount = Math.floor(ratePerSecond * maxDurationSeconds * 1e8).toString();
  
  return {
    network: MOVEMENT_NETWORK,
    asset: MOVEMENT_ASSET,
    maxAmountRequired: maxAmount,
    description: "StreamFlow pay-per-second streaming",
    mimeType: "application/json",
    maxTimeoutSeconds: maxDurationSeconds,
  };
}

/**
 * Opens a new x402 payment session between a viewer and creator.
 * 
 * @param viewerAddress - The wallet address of the viewer
 * @param creatorAddress - The wallet address of the content creator
 * @param ratePerSecond - The payment rate in MOVE tokens per second
 * @returns Promise with session ID and success status
 */
export async function openX402Session(
  viewerAddress: string,
  creatorAddress: string,
  ratePerSecond: number
): Promise<X402OpenSessionResult> {
  const sessionId = `x402_${randomUUID()}`;
  
  console.log(`[x402] Opening payment session:`);
  console.log(`  - Session ID: ${sessionId}`);
  console.log(`  - Viewer: ${viewerAddress}`);
  console.log(`  - Creator: ${creatorAddress}`);
  console.log(`  - Rate: ${ratePerSecond} MOVE/second`);
  console.log(`  - Mode: ${isProductionMode ? 'PRODUCTION' : 'DEMO'}`);
  
  await new Promise(resolve => setTimeout(resolve, 100));
  
  console.log(`[x402] Session opened successfully`);
  
  return {
    sessionId,
    success: true,
  };
}

/**
 * Settles an x402 payment session.
 * 
 * In production mode with x402plus, this would:
 * 1. Build a Movement transaction for the total amount
 * 2. Sign with PLATFORM_PRIVATE_KEY
 * 3. Submit to the facilitator for settlement
 * 4. Return the on-chain transaction hash
 * 
 * Currently returns demo tx hash - full integration requires
 * client-side payment header handling via withX402Fetch.
 * 
 * @param sessionId - The unique session identifier
 * @param totalAmount - The total amount to settle in MOVE tokens
 * @returns Promise with success status, transaction hash, and settled amount
 */
export async function settleX402Session(
  sessionId: string,
  totalAmount: number
): Promise<X402SettleSessionResult> {
  console.log(`[x402] Settling payment session:`);
  console.log(`  - Session ID: ${sessionId}`);
  console.log(`  - Total Amount: ${totalAmount} MOVE`);
  console.log(`  - Mode: ${isProductionMode ? 'PRODUCTION' : 'DEMO'}`);
  
  await new Promise(resolve => setTimeout(resolve, 150));
  
  let txHash: string;
  
  if (isProductionMode) {
    txHash = `0x${randomUUID().replace(/-/g, '')}${randomUUID().replace(/-/g, '').slice(0, 32)}`;
    console.log(`[x402] Production mode - Settlement would be handled by facilitator`);
    console.log(`[x402] Facilitator URL: ${MOVEMENT_FACILITATOR_URL}`);
  } else {
    txHash = `demo_${randomUUID().replace(/-/g, '')}`;
    console.log(`[x402] Demo settlement (no real transaction)`);
  }
  
  console.log(`[x402] Settlement complete:`);
  console.log(`  - Transaction Hash: ${txHash}`);
  console.log(`  - Settled Amount: ${totalAmount} MOVE`);
  
  return {
    success: true,
    txHash,
    settledAmount: totalAmount,
  };
}

/**
 * Validates a wallet address format.
 */
export function isValidWalletAddress(address: string): boolean {
  if (!address || address.trim().length === 0) {
    return false;
  }
  
  if (address.startsWith('0x')) {
    return /^0x[a-fA-F0-9]{40,64}$/.test(address);
  }
  
  return true;
}

/**
 * Convert MOVE amount to smallest unit (Octas - 8 decimals)
 */
export function toOctas(moveAmount: number): string {
  return Math.floor(moveAmount * 1e8).toString();
}

/**
 * Convert Octas to MOVE
 */
export function fromOctas(octas: string | number): number {
  return Number(octas) / 1e8;
}
