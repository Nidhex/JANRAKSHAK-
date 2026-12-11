import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiClient, ApiError } from './apiClient';
import {
  EvidenceItem,
  LanguageCode,
  UserProfile,
} from '../types';

interface AppContextValue {
  user: UserProfile | null;
  authLoading: boolean;
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  refreshUser: () => Promise<UserProfile | null>;
  login: (email: string, password: string) => Promise<UserProfile>;
  logout: () => Promise<void>;
  updateProfile: (payload: {
    name?: string;
    external_ai_consent?: boolean;
    preferred_language?: LanguageCode;
    complaint_checklist_seen?: boolean;
  }) => Promise<UserProfile>;
  isChecklistOpen: boolean;
  checklistSaving: boolean;
  openChecklist: () => void;
  reviewChecklistLater: () => void;
  confirmChecklistSeen: () => Promise<void>;
  localEvidencePreviews: EvidenceItem[];
  addLocalEvidencePreview: (input: {
    incidentId: string;
    file: File;
    platform: string;
    capturedAtClaimed?: string;
    previewUrl?: string;
  }) => EvidenceItem;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({
  children,
  skipInitialAuthCheck = false,
}: {
  children: React.ReactNode;
  skipInitialAuthCheck?: boolean;
}) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(!skipInitialAuthCheck);
  const [language, setLanguageState] = useState<LanguageCode>(() => {
    try {
      const saved = window.localStorage.getItem('janrakshak_lang');
      return saved === 'hi' ? 'hi' : 'en';
    } catch {
      return 'en';
    }
  });
  const [localEvidencePreviews, setLocalEvidencePreviews] = useState<EvidenceItem[]>([]);
  const [manualChecklistOpen, setManualChecklistOpen] = useState(false);
  const [dismissedChecklistSession, setDismissedChecklistSession] = useState(false);
  const [checklistSaving, setChecklistSaving] = useState(false);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = useCallback(
    (lang: LanguageCode) => {
      const safeLang: LanguageCode = lang === 'hi' ? 'hi' : 'en';
      setLanguageState(safeLang);
      try {
        window.localStorage.setItem('janrakshak_lang', safeLang);
      } catch {
        // Ignore storage errors in restricted environments
      }
      if (user) {
        void apiClient
          .updateMe({ preferred_language: safeLang })
          .then((updated) => setUser(updated))
          .catch(() => {
            // Keep UI language responsive even if background sync fails
          });
      }
    },
    [user]
  );

  const refreshUser = useCallback(async () => {
    try {
      const profile = await apiClient.getMe();
      setUser(profile);
      if (profile.preferred_language === 'hi' || profile.preferred_language === 'en') {
        setLanguageState(profile.preferred_language);
        try {
          window.localStorage.setItem('janrakshak_lang', profile.preferred_language);
        } catch {
          // ignore
        }
      }
      return profile;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setUser(null);
      } else {
        setUser(null);
      }
      return null;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!skipInitialAuthCheck) {
      void refreshUser();
    }
  }, [refreshUser, skipInitialAuthCheck]);

  const login = async (email: string, password: string) => {
    const res = await apiClient.login({ email, password });
    setUser(res.user);
    if (res.user.preferred_language === 'hi' || res.user.preferred_language === 'en') {
      setLanguageState(res.user.preferred_language);
      try {
        window.localStorage.setItem('janrakshak_lang', res.user.preferred_language);
      } catch {
        // ignore
      }
    }
    return res.user;
  };

  const logout = async () => {
    try {
      await apiClient.logout();
    } finally {
      setUser(null);
      setLocalEvidencePreviews([]);
      setManualChecklistOpen(false);
      setDismissedChecklistSession(false);
    }
  };

  const updateProfile = async (payload: {
    name?: string;
    external_ai_consent?: boolean;
    preferred_language?: LanguageCode;
    complaint_checklist_seen?: boolean;
  }) => {
    const updated = await apiClient.updateMe(payload);
    setUser(updated);
    return updated;
  };

  const isChecklistOpen =
    Boolean(user) &&
    (manualChecklistOpen ||
      (user?.complaint_checklist_seen === false && !dismissedChecklistSession));

  const openChecklist = useCallback(() => {
    setManualChecklistOpen(true);
  }, []);

  const reviewChecklistLater = useCallback(() => {
    setManualChecklistOpen(false);
    setDismissedChecklistSession(true);
  }, []);

  const confirmChecklistSeen = useCallback(async () => {
    setChecklistSaving(true);
    try {
      if (user && !user.complaint_checklist_seen) {
        const updated = await apiClient.updateMe({
          complaint_checklist_seen: true,
        });
        setUser(updated);
      }
    } catch {
      // Do not block the user if preference sync fails temporarily
    } finally {
      setChecklistSaving(false);
      setManualChecklistOpen(false);
      setDismissedChecklistSession(true);
    }
  }, [user]);

  const addLocalEvidencePreview: AppContextValue['addLocalEvidencePreview'] = (
    input
  ) => {
    const now = new Date().toISOString();
    const newItem: EvidenceItem = {
      id: `ev-preview-${Date.now()}`,
      incidentId: input.incidentId,
      filename: input.file.name,
      mimeType: input.file.type || 'application/octet-stream',
      fileSizeBytes: input.file.size,
      platform: input.platform,
      uploadedAt: now,
      capturedAtClaimed: input.capturedAtClaimed || undefined,
      previewUrl: input.previewUrl,
      sha256Status: 'pending_backend',
      ocrStatus: input.file.type.startsWith('image/')
        ? 'pending_backend'
        : 'not_started',
      categories: [],
      metadataSummary: {
        format: input.file.type || 'Unknown',
        note: 'Local browser preview only. Evidence backend upload connects in Phase 03.',
      },
    };
    setLocalEvidencePreviews((prev) => [newItem, ...prev]);
    return newItem;
  };

  return (
    <AppContext.Provider
      value={{
        user,
        authLoading,
        language,
        setLanguage,
        refreshUser,
        login,
        logout,
        updateProfile,
        isChecklistOpen,
        checklistSaving,
        openChecklist,
        reviewChecklistLater,
        confirmChecklistSeen,
        localEvidencePreviews,
        addLocalEvidencePreview,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppState() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppState must be used within an AppProvider');
  }
  return ctx;
}
