import { useState, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useWallet } from './use-wallet';
import type { PaymentRequirements, SettleSessionResponse } from '@shared/schema';

interface X402Config {
  network: string;
  asset: string;
  isProductionMode: boolean;
  facilitatorUrl: string;
}

interface UseX402Return {
  isReady: boolean;
  isProductionMode: boolean;
  isProcessingPayment: boolean;
  settleSession: (sessionId: string) => Promise<SettleSessionResponse>;
  config: X402Config | null;
}

export function useX402(): UseX402Return {
  const wallet = useWallet();
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  
  const useMockWallet = import.meta.env.VITE_USE_MOCK_WALLET === 'true';

  const { data: config, isLoading: configLoading } = useQuery<X402Config>({
    queryKey: ['/api/x402/config'],
    staleTime: 60000,
  });

  const settleSession = useCallback(async (sessionId: string): Promise<SettleSessionResponse> => {
    setIsProcessingPayment(true);
    
    try {
      const settleUrl = `/api/session/${sessionId}/settle`;
      
      const initialResponse = await fetch(settleUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      
      if (initialResponse.status !== 402) {
        const data = await initialResponse.json();
        if (!initialResponse.ok) {
          throw new Error(data.error || 'Settlement failed');
        }
        return data as SettleSessionResponse;
      }

      const paymentRequirements = await initialResponse.json() as PaymentRequirements;
      console.log('[x402] Received PaymentRequirements:', paymentRequirements);
      
      let paymentHeader: string;
      
      const useDemo = !config?.isProductionMode || useMockWallet;
      
      if (useDemo) {
        console.log('[x402] Demo mode - generating mock payment header');
        paymentHeader = `demo_payment_${Date.now()}_${sessionId}`;
      } else {
        console.log('[x402] Production mode - signing payment');
        if (!wallet.connected || !wallet.address) {
          throw new Error('Wallet not connected');
        }
        paymentHeader = await signPayment(paymentRequirements, wallet.address);
      }
      
      console.log('[x402] Retrying with X-PAYMENT header');
      const paymentResponse = await fetch(settleUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-PAYMENT': paymentHeader,
        },
      });
      
      const result = await paymentResponse.json();
      
      if (!paymentResponse.ok) {
        throw new Error(result.error || 'Payment settlement failed');
      }
      
      console.log('[x402] Settlement successful:', result);
      return result as SettleSessionResponse;
    } finally {
      setIsProcessingPayment(false);
    }
  }, [config, wallet]);

  return {
    isReady: !configLoading && !!config,
    isProductionMode: config?.isProductionMode ?? false,
    isProcessingPayment,
    settleSession,
    config: config ?? null,
  };
}

async function signPayment(
  requirements: PaymentRequirements,
  walletAddress: string
): Promise<string> {
  console.log('[x402] Signing payment for:', {
    amount: requirements.maxAmountRequired,
    payTo: requirements.payTo,
    resource: requirements.resource,
    walletAddress,
  });
  
  throw new Error(
    'Production payment signing not yet implemented. ' +
    'Requires x402plus SDK integration with wallet provider.'
  );
}
