'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '@/lib/auth';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import { toast } from '@/components/ui/Toast';
import styles from './login.module.css';
import GuestGuard from '@/components/auth/GuestGuard';

export default function UnifiedLoginPage() {
  const router = useRouter();
  const { login } = useAuthStore();
  const { t } = useTranslation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const detectedRole = await login({ email, password });
      toast.success(t('login.success'));
      router.push(detectedRole === 'admin' ? '/admin/dashboard' : '/teacher/dashboard');
    } catch (error: any) {
      toast.error(error.response?.data?.message || t('login.error'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <GuestGuard>
      <div className={styles.container}>
        {/* Background Orbs */}
        <div className={styles.orb1} />
        <div className={styles.orb2} />

        <motion.div
          className={styles.loginCard}
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 300, damping: 25 }}
        >
          <div className={styles.header}>
            <div className={styles.logoIcon}>
              <span className={styles.logoText}>A</span>
            </div>
            <h1 className={styles.title}>{t('login.title')}</h1>
            <p className={styles.subtitle}>{t('login.subtitle')}</p>
          </div>

          <form onSubmit={handleSubmit} className={styles.form}>
            <Input
              type="email"
              label={t('login.email_label')}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              fullWidth
              dir="ltr"
              icon={
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                  <polyline points="22,6 12,13 2,6"/>
                </svg>
              }
            />

            <Input
              type="password"
              label={t('login.password_label')}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              fullWidth
              dir="ltr"
              icon={
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                  <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                </svg>
              }
            />

            <div className={styles.submitWrapper}>
              <Button
                type="submit"
                variant="primary"
                fullWidth
                isLoading={isLoading}
              >
                {t('login.sign_in')}
              </Button>
            </div>
          </form>
        </motion.div>
      </div>
    </GuestGuard>
  );
}
