import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import { DEMO_ACCOUNTS } from "@/data/mockAuthData";
import type { MockAuthSession } from "@/types/auth";

const STORAGE_KEY = "brain_mri_demo_session_v1";

interface LoginResult {
  success: boolean;
  session?: MockAuthSession;
  error?: string;
}

interface AuthContextValue {
  user: MockAuthSession | null;
  isAuthenticated: boolean;
  loginNotice: string | null;
  clearLoginNotice: () => void;
  login: (params: {
    identifier: string;
    password: string;
    rememberMe: boolean;
  }) => Promise<LoginResult>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readStoredSession(): MockAuthSession | null {
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ??
      window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<MockAuthSession>;
    if (
      !parsed ||
      !parsed.id ||
      !parsed.role ||
      !parsed.email ||
      !parsed.dashboardPath
    ) {
      return null;
    }
    return parsed as MockAuthSession;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<MockAuthSession | null>(() =>
    readStoredSession()
  );
  const [loginNotice, setLoginNotice] = useState<string | null>(null);

  const clearLoginNotice = useCallback(() => setLoginNotice(null), []);

  const login = useCallback(
    async ({
      identifier,
      password,
      rememberMe,
    }: {
      identifier: string;
      password: string;
      rememberMe: boolean;
    }): Promise<LoginResult> => {
      // Simulated frontend check latency
      await new Promise((resolve) => window.setTimeout(resolve, 520));

      const normalized = identifier.trim().toLowerCase();

      const matchedAccount = DEMO_ACCOUNTS.find(
        (acc) =>
          (acc.email.toLowerCase() === normalized ||
            acc.userId.toLowerCase() === normalized) &&
          acc.demoPassword === password
      );

      if (!matchedAccount) {
        return {
          success: false,
          error:
            "Invalid demonstration credentials. Please verify your email/User ID and password.",
        };
      }

      // Store ONLY non-sensitive mock session metadata — never passwords.
      const session: MockAuthSession = {
        id: matchedAccount.id,
        role: matchedAccount.role,
        email: matchedAccount.email,
        userId: matchedAccount.userId,
        fullName: matchedAccount.fullName,
        department: matchedAccount.department,
        dashboardPath: matchedAccount.dashboardPath,
        loggedInAt: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        }),
        rememberMe,
      };

      try {
        window.localStorage.removeItem(STORAGE_KEY);
        window.sessionStorage.removeItem(STORAGE_KEY);
        const targetStorage = rememberMe
          ? window.localStorage
          : window.sessionStorage;
        targetStorage.setItem(STORAGE_KEY, JSON.stringify(session));
      } catch {
        // Continue in memory if storage is unavailable
      }

      setUser(session);
      setLoginNotice(
        `Signed in as ${session.fullName} (${session.role.toUpperCase()}) in demo mode.`
      );
      return { success: true, session };
    },
    []
  );

  const logout = useCallback(() => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage cleanup error
    }
    setUser(null);
    setLoginNotice("You have been signed out of the demonstration session.");
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      loginNotice,
      clearLoginNotice,
      login,
      logout,
    }),
    [user, loginNotice, clearLoginNotice, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside <AuthProvider>");
  }
  return ctx;
}
