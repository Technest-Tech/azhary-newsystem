'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/lib/auth';
import Spinner from '@/components/ui/Spinner';

export default function AuthGuard({ 
  children, 
  requiredRole 
}: { 
  children: React.ReactNode, 
  requiredRole?: 'admin' | 'teacher' 
}) {
  const router = useRouter();
  const { user, isAuthenticated, fetchUser, token } = useAuthStore();
  const [isVerifying, setIsVerifying] = useState(true);

  useEffect(() => {
    const verifyAuth = async () => {
      // Check local storage token directly to prevent flash of login page on reload
      const localToken = typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null;
      
      if (!localToken && !token) {
        setIsVerifying(false);
        router.replace('/login');
        return;
      }

      // If we have a token but user data is missing (e.g., page refresh)
      if (!user && (localToken || token)) {
        try {
          // Assume the requested role is the one we should fetch
          await fetchUser(requiredRole || 'admin');
        } catch {
          router.replace('/login');
          return;
        }
      }

      setIsVerifying(false);
    };

    verifyAuth();
  }, [user, token, fetchUser, requiredRole, router]);

  // Handle unauthorized roles after verification
  useEffect(() => {
    if (!isVerifying) {
      if (!isAuthenticated) {
        router.replace('/login');
        return;
      }

      // If a specific role is required, ensure the user has it
      if (requiredRole && user?.role !== requiredRole && (user?.role as any) !== 'super_admin') {
        router.replace(user?.role === 'teacher' ? '/teacher/dashboard' : '/admin/dashboard');
      }
    }
  }, [isVerifying, isAuthenticated, user, requiredRole, router]);

  // Show spinner while verifying or if unauthorized
  if (isVerifying || !isAuthenticated || (requiredRole && user?.role !== requiredRole && (user?.role as any) !== 'super_admin')) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: 'var(--bg-primary)' }}>
        <Spinner size="lg" />
      </div>
    );
  }

  return <>{children}</>;
}
