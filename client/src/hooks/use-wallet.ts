import { useState, useCallback } from 'react';

interface WalletState {
  connected: boolean;
  address: string | null;
  isLoading: boolean;
}

export function useWallet() {
  const [state, setState] = useState<WalletState>({
    connected: false,
    address: null,
    isLoading: false,
  });

  const connect = useCallback(async () => {
    setState(prev => ({ ...prev, isLoading: true }));
    
    await new Promise(resolve => setTimeout(resolve, 500));
    
    const demoAddress = '0x' + Array(40).fill(0).map(() => 
      Math.floor(Math.random() * 16).toString(16)
    ).join('');
    
    setState({
      connected: true,
      address: demoAddress,
      isLoading: false,
    });
    
    return demoAddress;
  }, []);

  const disconnect = useCallback(async () => {
    setState({
      connected: false,
      address: null,
      isLoading: false,
    });
  }, []);

  const formatAddress = useCallback((address: string | null) => {
    if (!address) return '';
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  }, []);

  return {
    ...state,
    connect,
    disconnect,
    formatAddress,
  };
}
