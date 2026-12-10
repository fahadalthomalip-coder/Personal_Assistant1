import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { StaffAuthProvider } from './context/StaffAuthContext.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <StaffAuthProvider>
      <App />
    </StaffAuthProvider>
  </ErrorBoundary>
);
