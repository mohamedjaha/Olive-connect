import '@testing-library/jest-dom';
import { beforeEach, vi } from 'vitest';

/**
 * `localStorage` en mémoire : les modules (session de démonstration, mocks
 * MSW) lisent réellement ce qu'ils ont écrit, comme dans le navigateur.
 */
class StockageMemoire implements Storage {
  private donnees = new Map<string, string>();

  get length(): number {
    return this.donnees.size;
  }

  clear(): void {
    this.donnees.clear();
  }

  getItem(cle: string): string | null {
    return this.donnees.get(cle) ?? null;
  }

  key(index: number): string | null {
    return Array.from(this.donnees.keys())[index] ?? null;
  }

  removeItem(cle: string): void {
    this.donnees.delete(cle);
  }

  setItem(cle: string, valeur: string): void {
    this.donnees.set(cle, String(valeur));
  }
}

Object.defineProperty(window, 'localStorage', { value: new StockageMemoire(), writable: true });

beforeEach(() => {
  window.localStorage.clear();
});

// Mock matchMedia
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation((query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});

// Mock ResizeObserver
global.ResizeObserver = vi.fn().mockImplementation(() => ({
  observe: vi.fn(),
  unobserve: vi.fn(),
  disconnect: vi.fn(),
}));
