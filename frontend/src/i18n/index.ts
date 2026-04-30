// ===================================================================
// AZHARY ACADEMY — i18n Configuration
// English with French option
// ===================================================================

import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import fr from './fr.json';
import en from './en.json';

// Get saved locale or default to English
const savedLocale = typeof window !== 'undefined'
  ? localStorage.getItem('locale') || 'en'
  : 'en';

i18n
  .use(initReactI18next)
  .init({
    resources: {
      fr: { translation: fr },
      en: { translation: en },
    },
    lng: savedLocale,
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false, // React already escapes
    },
    react: {
      useSuspense: false,
    },
  });

// Update HTML lang attribute when language changes
i18n.on('languageChanged', (lng) => {
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('dir', 'ltr');
    document.documentElement.setAttribute('lang', lng);
    localStorage.setItem('locale', lng);
  }
});

export default i18n;
