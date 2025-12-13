import { PrivyProvider as BasePrivyProvider } from '@privy-io/react-auth';

interface Props {
  children: React.ReactNode;
}

export function PrivyProvider({ children }: Props) {
  const appId = import.meta.env.VITE_PRIVY_APP_ID;
  
  if (!appId) {
    console.warn('Privy App ID not configured. Using demo mode.');
    return <>{children}</>;
  }

  return (
    <BasePrivyProvider
      appId={appId}
      config={{
        loginMethods: ['wallet', 'email'],
        appearance: {
          theme: 'dark',
          accentColor: '#a855f7',
          showWalletLoginFirst: true,
        },
        embeddedWallets: {
          createOnLogin: 'users-without-wallets',
        },
      }}
    >
      {children}
    </BasePrivyProvider>
  );
}
