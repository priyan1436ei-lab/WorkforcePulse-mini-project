import React, { createContext, useContext } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';

export type UserRole = 'STAFF' | 'MANAGER' | 'ADMIN';

export interface AuthUser {
  id: string;
  employeeId: string;
  name: string;
  email: string;
  role: UserRole;
  department: { _id: string; name: string; code: string };
  weeklyCapacityHours: number;
}

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  logout: () => Promise<void>;
  refetchUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  isLoading: true,
  logout: async () => {},
  refetchUser: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['auth-me'],
    queryFn: async () => {
      try {
        const res = await api.get('/auth/me');
        return res.data.user as AuthUser;
      } catch {
        return null;
      }
    },
    retry: false,
  });

  const logout = async () => {
    await api.post('/auth/logout');
    queryClient.setQueryData(['auth-me'], null);
    queryClient.clear();
  };

  return (
    <AuthContext.Provider
      value={{
        user: data ?? null,
        isLoading,
        logout,
        refetchUser: async () => {
          await refetch();
        },
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
