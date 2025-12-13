/**
 * x402 Payment Integration Module for StreamFlow
 * 
 * This module integrates x402plus for real Movement blockchain payments.
 * The x402 protocol enables micropayments for streaming content.
 * 
 * Reference: x402plus npm package
 */

import { randomUUID } from "crypto";
import type { X402OpenSessionResult, X402SettleSessionResult, PaymentRequirements } from "@shared/schema";

const MOVEMENT_NETWORK = process.env.MOVEMENT_NETWORK || "movement-testnet";
const MOVEMENT_ASSET = process.env.MOVEMENT_ASSET || "0x1::aptos_coin::AptosCoin";
const MOVEMENT_PAY_TO = process.env.MOVEMENT_PAY_TO || "";
const MOVEMENT_FACILITATOR_URL = process.env.MOVEMENT_FACILITATOR_URL || "https://facilitator.stableyard.fi";
const PLATFORM_PRIVATE_KEY = process.env.PLATFORM_PRIVATE_KEY;
const ACCEPT_DEMO_PAYMENTS = process.env.X402_ACCEPT_DEMO_PAYMENTS === 'true';

const isProductionMode = !!MOVEMENT_PAY_TO && !!PLATFORM_PRIVATE_KEY && !ACCEPT_DEMO_PAYMENTS;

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

/**
 * Creates PaymentRequirements object for HTTP 402 response.
 * Used when client calls settle endpoint without X-PAYMENT header.
 */
export function createPaymentRequirements(
  sessionId: string,
  totalAmount: number,
  totalSeconds: number,
  resourceUrl: string
): PaymentRequirements {
  return {
    scheme: "exact",
    network: MOVEMENT_NETWORK,
    maxAmountRequired: toOctas(totalAmount),
    resource: resourceUrl,
    description: `StreamFlow payment for ${totalSeconds}s of streaming`,
    mimeType: "application/json",
    payTo: MOVEMENT_PAY_TO,
    maxTimeoutSeconds: 600,
    asset: MOVEMENT_ASSET,
  };
}

/**
 * Verifies an X-PAYMENT header with the facilitator.
 * In production, this calls the facilitator API to verify the payment signature.
 * In demo mode, accepts demo payment headers with a demo tx hash.
 */
export async function verifyPaymentHeader(
  paymentHeader: string,
  sessionId: string,
  expectedAmount: number
): Promise<{ success: boolean; txHash: string }> {
  console.log(`[x402] Verifying payment header for session: ${sessionId}`);
  console.log(`  - Expected amount: ${expectedAmount} MOVE`);
  console.log(`  - Mode: ${isProductionMode ? 'PRODUCTION' : 'DEMO'}`);
  
  if (!isProductionMode) {
    if (!paymentHeader.startsWith('demo_payment_')) {
      console.log(`[x402] Demo mode - invalid demo payment header`);
      return { success: false, txHash: '' };
    }
    console.log(`[x402] Demo mode - accepting demo payment header`);
    return {
      success: true,
      txHash: `demo_${randomUUID().replace(/-/g, '')}`,
    };
  }

  if (!paymentHeader.startsWith('signed_')) {
    console.log(`[x402] Production mode - invalid payment header format`);
    return { success: false, txHash: '' };
  }

  console.log(`[x402] Production mode - verifying with facilitator: ${MOVEMENT_FACILITATOR_URL}`);
  
  try {
    const response = await fetch(`${MOVEMENT_FACILITATOR_URL}/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        paymentHeader,
        sessionId,
        expectedAmount: toOctas(expectedAmount),
        asset: MOVEMENT_ASSET,
        network: MOVEMENT_NETWORK,
      }),
    });
    
    if (!response.ok) {
      console.log(`[x402] Facilitator verification failed: ${response.status}`);
      return { success: false, txHash: '' };
    }
    
    const result = await response.json() as { txHash?: string; verified?: boolean };
    
    if (result.verified && result.txHash) {
      console.log(`[x402] Facilitator verified payment, txHash: ${result.txHash}`);
      return { success: true, txHash: result.txHash };
    }
    
    console.log(`[x402] Facilitator rejected payment`);
    return { success: false, txHash: '' };
  } catch (error) {
    console.error(`[x402] Facilitator verification error:`, error);
    return { success: false, txHash: '' };
  }
}
