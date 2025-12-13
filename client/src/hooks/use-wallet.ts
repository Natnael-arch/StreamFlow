import { useWalletContext } from '@/components/providers/privy-provider';

export function useWallet() {
  return useWalletContext();
}
