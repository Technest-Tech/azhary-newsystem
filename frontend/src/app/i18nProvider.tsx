'use client';

import React, { useEffect, useState } from 'react';
import '../i18n'; // Import initialization
import { I18nextProvider } from 'react-i18next';
import i18n from '../i18n';

export default function I18nProvider({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const savedLocale = localStorage.getItem('locale') || 'en';
    document.documentElement.setAttribute('dir', 'ltr');
    document.documentElement.setAttribute('lang', savedLocale);
    setMounted(true);
  }, []);

  if (!mounted) {
    return <>{children}</>; // Render without translations first to avoid hydration mismatch
  }

  return <I18nextProvider i18n={i18n}>{children}</I18nextProvider>;
}
