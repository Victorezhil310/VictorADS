'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { dbService } from '@/lib/dbService';
import { registerNotificationWorker } from '@/lib/notificationService';

const AuthContext = createContext({
  firebaseUser: null,
  profile: null,
  isAdmin: false,
  loading: true,
  authError: '',
  refreshProfile: async () => {}
});

export function AuthProvider({ children }) {
  const [state, setState] = useState({
    firebaseUser: null,
    profile: null,
    isAdmin: false,
    loading: true,
    authError: ''
  });

  useEffect(() => {
    registerNotificationWorker();
    let unsubProfile = () => {};

    const unsubAuth = dbService.subscribeToAuth(({ firebaseUser, profile, isAdmin, error }) => {
      unsubProfile();
      if (firebaseUser) {
        setState({
          firebaseUser,
          profile,
          isAdmin,
          loading: false,
          authError: error || ''
        });
        unsubProfile = dbService.subscribeToUserProfile(firebaseUser.uid, (liveProfile) => {
          setState((prev) => ({ ...prev, profile: liveProfile, authError: '' }));
        });
      } else {
        setState({ firebaseUser: null, profile: null, isAdmin: false, loading: false, authError: error || '' });
      }
    });

    return () => {
      unsubAuth();
      unsubProfile();
    };
  }, []);

  const refreshProfile = async () => {
    if (!state.firebaseUser) return;
    try {
      const profile = await dbService.ensureUserProfile(state.firebaseUser);
      const isAdmin = await dbService.checkIsAdmin(state.firebaseUser);
      setState((prev) => ({ ...prev, profile, isAdmin, authError: '' }));
    } catch (err) {
      setState((prev) => ({ ...prev, authError: err.message || 'Failed to sync user profile.' }));
    }
  };

  return (
    <AuthContext.Provider value={{ ...state, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
