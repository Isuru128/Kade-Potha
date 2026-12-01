import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { TRANSLATIONS } from '../i18n/translations';

const LANGUAGE_STORAGE_KEY = '@kade_potha_language';
const VALID_LANGUAGES = ['si', 'ta', 'en'];

const LanguageContext = createContext(null);

const resolveKey = (dict, key) => {
  return key.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), dict);
};

const interpolate = (template, params) => {
  if (!params || typeof template !== 'string') return template;
  return Object.entries(params).reduce(
    (str, [k, v]) => str.replace(new RegExp(`\\{\\{${k}\\}\\}`, 'g'), String(v ?? '')),
    template
  );
};

export const LanguageProvider = ({ children }) => {
  const [language, setLanguageState] = useState('en');
  const [hasSelectedLanguage, setHasSelectedLanguage] = useState(false);
  const [languageLoading, setLanguageLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const loadLanguage = async () => {
      try {
        const stored = await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY);
        if (active && stored && VALID_LANGUAGES.includes(stored)) {
          setLanguageState(stored);
          setHasSelectedLanguage(true);
        }
      } finally {
        if (active) {
          setLanguageLoading(false);
        }
      }
    };

    loadLanguage();
    return () => {
      active = false;
    };
  }, []);

  const setLanguage = useCallback(async (code) => {
    const nextCode = VALID_LANGUAGES.includes(code) ? code : 'en';
    await AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, nextCode);
    setLanguageState(nextCode);
    setHasSelectedLanguage(true);
  }, []);

  const t = useCallback(
    (key, params) => {
      const activeDict = TRANSLATIONS[language] || TRANSLATIONS.en;
      const value = resolveKey(activeDict, key) ?? resolveKey(TRANSLATIONS.en, key) ?? key;
      return interpolate(value, params);
    },
    [language]
  );

  const value = useMemo(
    () => ({
      language,
      hasSelectedLanguage,
      languageLoading,
      setLanguage,
      t,
    }),
    [language, hasSelectedLanguage, languageLoading, setLanguage, t]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export const useLanguage = () => {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used inside a LanguageProvider');
  }
  return ctx;
};
