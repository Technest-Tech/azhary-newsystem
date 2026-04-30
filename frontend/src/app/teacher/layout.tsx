'use client';

import React from 'react';
import { TeacherLayout } from '@/components/layout';
import AuthGuard from '@/components/auth/AuthGuard';

export default function TeacherPagesLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard requiredRole="teacher">
      <TeacherLayout>{children}</TeacherLayout>
    </AuthGuard>
  );
}
