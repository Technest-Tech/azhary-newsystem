'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/lib/auth';
import Spinner from '@/components/ui/Spinner';

export default function GuestGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { isAuthenticated, user, token } = useAuthStore();
  const [isVerifying, setIsVerifying] = useState(true);

  useEffect(() => {
    // Check if token exists in local storage
    const localToken = typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null;
    
    if (localToken || token || isAuthenticated) {
      // If we have a token or are authenticated, redirect to the appropriate dashboard
      if (user?.role === 'teacher') {
        router.replace('/teacher/dashboard');
      } else {
        router.replace('/admin/dashboard');
      }
    } else {
      setIsVerifying(false);
    }
  }, [isAuthenticated, user, token, router]);

  // Show spinner while deciding
  if (isVerifying || isAuthenticated || token) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: 'var(--bg-primary)' }}>
        <Spinner size="lg" />
      </div>
    );
  }

  return <>{children}</>;
}
