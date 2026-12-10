import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { DepartmentPortal } from '../types/system.ts';
import {
  fetchStaffDirectory,
  fetchStaffSession,
  setApiAuthToken,
  staffLoginApi,
  staffLogoutApi,
  type StaffDirectoryResponse,
  type StaffSessionInfo,
} from '../api/client.ts';

interface StaffAuthContextValue {
  authReady: boolean;
  session: StaffSessionInfo | null;
  directory: StaffDirectoryResponse;
  authError: string;
  signingIn: boolean;
  loginAsEmployee: (employeeName: string, department: DepartmentPortal) => Promise<void>;
  refreshDirectory: () => Promise<void>;
  signOutEmployee: () => Promise<void>;
}

const StaffAuthContext = createContext<StaffAuthContextValue | null>(null);

const FALLBACK_DIRECTORY: StaffDirectoryResponse = {
  reservationsStaff: ['أحمد الحارثي', 'سارة القحطاني', 'فهد العتيبي', 'نورة السبيعي'],
  salesStaff: ['خالد المنصور', 'ريم الزهراني', 'طارق الغامدي', 'ليلى الشهري'],
  executiveStaff: [
    'المدير العام',
    'مدير العمليات التجارية',
    'مدير الإيرادات والحجوزات',
    'مدير المبيعات والتسويق',
  ],
};

export function StaffAuthProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [session, setSession] = useState<StaffSessionInfo | null>(null);
  const [directory, setDirectory] = useState<StaffDirectoryResponse>(FALLBACK_DIRECTORY);
  const [authError, setAuthError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  const refreshDirectory = useCallback(async () => {
    try {
      const dir = await fetchStaffDirectory();
      setDirectory(dir);
    } catch {
      // Keep fallback staff list if offline
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [dirRes, sessionRes] = await Promise.allSettled([
          fetchStaffDirectory(),
          fetchStaffSession(),
        ]);
        if (!active) return;
        if (dirRes.status === 'fulfilled') {
          setDirectory(dirRes.value);
        }
        if (
          sessionRes.status === 'fulfilled' &&
          sessionRes.value.authenticated &&
          sessionRes.value.employeeName &&
          sessionRes.value.department &&
          sessionRes.value.token
        ) {
          setApiAuthToken(sessionRes.value.token);
          setSession({
            employeeName: sessionRes.value.employeeName,
            department: sessionRes.value.department,
            token: sessionRes.value.token,
          });
        }
      } finally {
        if (active) setAuthReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const loginAsEmployee = async (
    employeeName: string,
    department: DepartmentPortal
  ) => {
    setAuthError('');
    setSigningIn(true);
    try {
      const nextSession = await staffLoginApi(employeeName, department);
      setSession(nextSession);
      await refreshDirectory();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'تعذر تسجيل الدخول باسم الموظف والقسم.';
      setAuthError(msg);
      throw err;
    } finally {
      setSigningIn(false);
    }
  };

  const signOutEmployee = async () => {
    setAuthError('');
    await staffLogoutApi();
    setSession(null);
    await refreshDirectory();
  };

  return (
    <StaffAuthContext.Provider
      value={{
        authReady,
        session,
        directory,
        authError,
        signingIn,
        loginAsEmployee,
        refreshDirectory,
        signOutEmployee,
      }}
    >
      {children}
    </StaffAuthContext.Provider>
  );
}

export function useStaffAuth(): StaffAuthContextValue {
  const ctx = useContext(StaffAuthContext);
  if (!ctx) {
    throw new Error('useStaffAuth must be used inside StaffAuthProvider');
  }
  return ctx;
}
