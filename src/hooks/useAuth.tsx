import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import {
  User as FirebaseUser,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
} from "firebase/auth";
import { auth } from "@/integrations/firebase/client";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

// Compatibility layer: expose an object with `id` and `email` like Supabase's User
export interface AppUser {
  id: string;
  email: string | null;
  user_metadata?: {
    full_name?: string;
  };
}

interface AuthContextType {
  user: AppUser | null;
  firebaseUser: FirebaseUser | null;
  loading: boolean;
  signUp: (email: string, password: string, fullName?: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function mapFirebaseUser(fbUser: FirebaseUser | null): AppUser | null {
  if (!fbUser) return null;
  return {
    id: fbUser.uid,
    email: fbUser.email,
    user_metadata: {
      full_name: fbUser.displayName || undefined,
    },
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      setFirebaseUser(fbUser);
      setUser(mapFirebaseUser(fbUser));
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const signUp = async (email: string, password: string, fullName?: string) => {
    const { user: newUser } = await createUserWithEmailAndPassword(auth, email, password);

    if (fullName) {
      await updateProfile(newUser, { displayName: fullName });
    }

    // Refresh mapped user with updated display name
    setUser(mapFirebaseUser(auth.currentUser));
    toast.success("Account created successfully!");
    navigate("/");
  };

  const signIn = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email, password);
    toast.success("Welcome back!");
    navigate("/");
  };

  const signOut = async () => {
    await firebaseSignOut(auth);
    toast.info("Signed out successfully");
    navigate("/auth");
  };

  return (
    <AuthContext.Provider
      value={{ user, firebaseUser, loading, signUp, signIn, signOut }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
