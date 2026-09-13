import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

export interface AuthUser {
  id: string;
  username: string;
  contact: string; // email or mobile
  createdAt: Date;
}

interface StoredAuthUser extends Omit<AuthUser, "createdAt"> {
  createdAt: string;
  password: string;
}

interface AuthContextType {
  user: AuthUser | null;
  isLoading: boolean;
  signup: (data: {
    username: string;
    contact: string;
    password: string;
  }) => Promise<{ success: boolean; message: string }>;
  login: (identifier: string, password: string) => Promise<{
    success: boolean;
    message: string;
  }>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

const USERS_KEY = "bk_auth_users";
const CURRENT_USER_KEY = "bk_auth_current_user_id";

function generateId(): string {
  return Date.now().toString() + Math.random().toString(36).slice(2, 10);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [usersJson, currentId] = await Promise.all([
          AsyncStorage.getItem(USERS_KEY),
          AsyncStorage.getItem(CURRENT_USER_KEY),
        ]);
        if (!usersJson || !currentId) {
          setIsLoading(false);
          return;
        }
        const stored: StoredAuthUser[] = JSON.parse(usersJson);
        const found = stored.find((u) => u.id === currentId);
        if (found) {
          setUser({
            id: found.id,
            username: found.username,
            contact: found.contact,
            createdAt: new Date(found.createdAt),
          });
        }
      } catch {
        // ignore and treat as logged out
      } finally {
        setIsLoading(false);
      }
    };

    load();
  }, []);

  const signup = useCallback(
    async ({
      username,
      contact,
      password,
    }: {
      username: string;
      contact: string;
      password: string;
    }) => {
      try {
        const trimmedUsername = username.trim();
        const trimmedContact = contact.trim();

        if (!trimmedUsername || !trimmedContact || !password) {
          return {
            success: false,
            message: "Please fill all fields.",
          };
        }

        const usersJson = await AsyncStorage.getItem(USERS_KEY);
        const users: StoredAuthUser[] = usersJson ? JSON.parse(usersJson) : [];

        if (
          users.some(
            (u) =>
              u.username.toLowerCase() === trimmedUsername.toLowerCase() ||
              u.contact.toLowerCase() === trimmedContact.toLowerCase(),
          )
        ) {
          return {
            success: false,
            message: "An account with this username or contact already exists.",
          };
        }

        const id = generateId();
        const now = new Date().toISOString();
        const newUser: StoredAuthUser = {
          id,
          username: trimmedUsername,
          contact: trimmedContact,
          password,
          createdAt: now,
        };

        const updated = [...users, newUser];
        await AsyncStorage.setItem(USERS_KEY, JSON.stringify(updated));
        await AsyncStorage.setItem(CURRENT_USER_KEY, id);

        setUser({
          id,
          username: trimmedUsername,
          contact: trimmedContact,
          createdAt: new Date(now),
        });

        return { success: true, message: "Account created successfully." };
      } catch {
        return {
          success: false,
          message: "Something went wrong while creating your account.",
        };
      }
    },
    [],
  );

  const login = useCallback(
    async (identifier: string, password: string) => {
      try {
        const trimmedIdentifier = identifier.trim();
        if (!trimmedIdentifier || !password) {
          return {
            success: false,
            message: "Please enter your username/email and password.",
          };
        }

        const usersJson = await AsyncStorage.getItem(USERS_KEY);
        const users: StoredAuthUser[] = usersJson ? JSON.parse(usersJson) : [];

        const found = users.find(
          (u) =>
            u.username.toLowerCase() === trimmedIdentifier.toLowerCase() ||
            u.contact.toLowerCase() === trimmedIdentifier.toLowerCase(),
        );

        if (!found || found.password !== password) {
          return {
            success: false,
            message: "Invalid credentials. Please try again.",
          };
        }

        await AsyncStorage.setItem(CURRENT_USER_KEY, found.id);

        setUser({
          id: found.id,
          username: found.username,
          contact: found.contact,
          createdAt: new Date(found.createdAt),
        });

        return { success: true, message: "Logged in successfully." };
      } catch {
        return {
          success: false,
          message: "Something went wrong while logging in.",
        };
      }
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await AsyncStorage.removeItem(CURRENT_USER_KEY);
    } catch {
      // ignore
    } finally {
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, isLoading, signup, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}

