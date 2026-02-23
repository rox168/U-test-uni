
import { Test, User, Question, GamificationState } from '../types';

// Declaración global para librería cargada vía CDN
declare const localforage: any;

const BASE_STORAGE_KEY = 'multitest_v2_data_';
const THEME_KEY = 'multitest_theme';
const AUTH_KEY = 'multitest_user_session';
const GAME_KEY = 'multitest_gamification';

let useFallback = false;

export const storageService = {
  async init() {
    // Verificación de seguridad: si localforage no cargó (ej. sin internet), usamos fallback
    if (typeof localforage === 'undefined') {
      console.warn('Localforage no detectado (Posiblemente offline). Usando LocalStorage como respaldo.');
      useFallback = true;
      return;
    }
    
    try {
      localforage.config({
        driver: [localforage.INDEXEDDB, localforage.WEBSQL, localforage.LOCALSTORAGE],
        name: 'EvaluacionMultitest',
        storeName: 'tests_store'
      });
      await localforage.ready();
      console.log('Storage engine initialized successfully:', localforage.driver());
    } catch (e) {
      console.error('Error initializing storage engine, switching to fallback:', e);
      useFallback = true;
    }
  },

  getStorageKey(email?: string): string {
    const cleanEmail = email ? email.trim().toLowerCase() : 'anonymous';
    return `${BASE_STORAGE_KEY}${cleanEmail}`;
  },

  async loadTests(email?: string): Promise<Test[]> {
    const key = this.getStorageKey(email);
    
    if (useFallback) {
      try {
        const data = localStorage.getItem(key);
        return data ? JSON.parse(data) : [];
      } catch (e) {
        return [];
      }
    }

    try {
      const data = await localforage.getItem(key);
      return Array.isArray(data) ? data : [];
    } catch (e) {
      console.error('Error cargando tests:', e);
      return [];
    }
  },

  async saveTests(tests: Test[], email?: string): Promise<boolean> {
    const key = this.getStorageKey(email);

    if (useFallback) {
      try {
        localStorage.setItem(key, JSON.stringify(tests));
        return true;
      } catch (e) {
        console.error('Error guardando en fallback (localStorage lleno?):', e);
        return false;
      }
    }

    try {
      await localforage.setItem(key, tests);
      return true;
    } catch (e) {
      console.error('Error guardando tests:', e);
      return false;
    }
  },

  saveUserSession(user: User | null) {
    if (user) {
      localStorage.setItem(AUTH_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(AUTH_KEY);
    }
  },

  getUserSession(): User | null {
    try {
      const data = localStorage.getItem(AUTH_KEY);
      return data ? JSON.parse(data) : null;
    } catch {
      return null;
    }
  },

  getTheme(): 'light' | 'dark' {
    return (localStorage.getItem(THEME_KEY) as 'light' | 'dark') || 'dark';
  },

  setTheme(theme: 'light' | 'dark') {
    localStorage.setItem(THEME_KEY, theme);
  },

  // --- Gamification Storage ---

  getGamification(email?: string): GamificationState {
    const key = `${GAME_KEY}_${email || 'anonymous'}`;
    try {
      const data = localStorage.getItem(key);
      if (data) return JSON.parse(data);
    } catch (e) {
      console.error('Error loading gamification', e);
    }
    // Default State
    return {
      coins: 0,
      inventory: [],
      equipped: {}
    };
  },

  saveGamification(state: GamificationState, email?: string) {
    const key = `${GAME_KEY}_${email || 'anonymous'}`;
    localStorage.setItem(key, JSON.stringify(state));
  },

  generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substring(2, 7);
  }
};
