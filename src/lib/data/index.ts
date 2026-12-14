import { isSupabaseEnvConfigured } from '@/lib/supabase/client';
import type { GameRepository } from '@/types/game';
import { demoRepository } from './demoRepository';
import { createSupabaseRepository } from './supabaseRepository';

const FORCE_DEMO_STORAGE_KEY = 'linkit_force_demo';

export function isSupabaseConfigured(): boolean {
  return isSupabaseEnvConfigured();
}

export function isDemoModeForced(): boolean {
  if (process.env.NEXT_PUBLIC_DEMO_MODE === 'true') {
    return true;
  }
  if (typeof window !== 'undefined') {
    try {
      return window.localStorage.getItem(FORCE_DEMO_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  }
  return false;
}

export function setForceDemoMode(forceDemo: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (forceDemo) {
      window.localStorage.setItem(FORCE_DEMO_STORAGE_KEY, 'true');
    } else {
      window.localStorage.removeItem(FORCE_DEMO_STORAGE_KEY);
    }
  } catch {
    // Ignore storage access errors
  }
}

let cachedSupabaseRepo: GameRepository | null = null;

export function getGameRepository(): GameRepository {
  if (!isSupabaseConfigured() || isDemoModeForced()) {
    return demoRepository;
  }

  if (!cachedSupabaseRepo) {
    cachedSupabaseRepo = createSupabaseRepository();
  }
  return cachedSupabaseRepo;
}

export {
  createDemoRepository,
  demoRepository,
  DEMO_STORAGE_KEY,
  pickWeightedMaterial,
} from './demoRepository';
export { createSupabaseRepository } from './supabaseRepository';
export {
  buildSeedState,
  buildSeedUsers,
  DEMO_CURRENT_USER_ID,
  getCanonicalChainByCode,
  normalizeShortCode,
} from './seedData';
