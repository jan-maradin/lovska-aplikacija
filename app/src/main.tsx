import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import './index.css'

const odjemalec = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (stevilo, napaka) => {
        const koda = (napaka as { code?: string } | null)?.code
        if (koda && ['42501', 'PGRST116', 'P0002'].includes(koda)) return false
        return stevilo < 2
      },
      refetchOnWindowFocus: true,
    },
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={odjemalec}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
)
