import type { CompanyDataset } from '../../types/domain';
import { createShreeIndustriesSeed } from '../../data/shreeIndustriesSeed';

const DEMO_STORAGE_KEY = 'vitalwage_demo_dataset_v1';

export interface DataRepository {
  readonly mode: 'demo' | 'firebase';
  loadDataset(): CompanyDataset;
  saveDataset(dataset: CompanyDataset): void;
  resetDemoDataset(): CompanyDataset;
}

class LocalDemoRepository implements DataRepository {
  readonly mode = 'demo' as const;

  loadDataset(): CompanyDataset {
    if (typeof window === 'undefined') {
      return createShreeIndustriesSeed();
    }
    try {
      const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CompanyDataset;
        if (parsed && parsed.company && parsed.financialRecord && parsed.payrollCycles?.length) {
          return parsed;
        }
      }
    } catch {
      // Fallback to fresh seed if local storage is corrupted
    }
    const seed = createShreeIndustriesSeed();
    this.saveDataset(seed);
    return seed;
  }

  saveDataset(dataset: CompanyDataset): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(dataset));
    } catch {
      // Ignore storage quota errors in sandboxed iframes
    }
  }

  resetDemoDataset(): CompanyDataset {
    const fresh = createShreeIndustriesSeed();
    this.saveDataset(fresh);
    return fresh;
  }
}

export const demoRepository: DataRepository = new LocalDemoRepository();
