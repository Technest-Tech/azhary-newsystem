'use client';

import React from 'react';
import { AdminLayout } from '@/components/layout';
import AuthGuard from '@/components/auth/AuthGuard';

export default function AdminPagesLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard requiredRole="admin">
      <AdminLayout>{children}</AdminLayout>
    </AuthGuard>
  );
}
