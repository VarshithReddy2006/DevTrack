import './utils/envCheck'; // Validate env before anything else
import { createRoot } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { ClerkProvider } from '@clerk/clerk-react';
import { dark } from '@clerk/themes';
import { queryClient } from './lib/queryClient';
import App from './App';
import './index.css';
import { initSentry } from './lib/sentry';
import { useIsDarkMode } from './hooks/useIsDarkMode';

initSentry();

const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

if (!PUBLISHABLE_KEY) {
  throw new Error("Missing Publishable Key");
}

function ClerkThemedProvider({ children }: { children: React.ReactNode }) {
  const isDark = useIsDarkMode();

  return (
    <ClerkProvider
      publishableKey={PUBLISHABLE_KEY}
      appearance={
        isDark
          ? {
              baseTheme: dark,
              variables: {
                colorBackground: '#121216',
                colorInputBackground: '#18181D',
                colorInputText: '#F8FAFC',
                colorText: '#F8FAFC',
                colorTextSecondary: '#94A3B8',
                colorPrimary: '#8B5CF6',
                colorNeutral: '#F8FAFC',
              },
            }
          : undefined
      }
    >
      {children}
    </ClerkProvider>
  );
}

createRoot(document.getElementById('root')!).render(
  <ClerkThemedProvider>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </ClerkThemedProvider>
);
