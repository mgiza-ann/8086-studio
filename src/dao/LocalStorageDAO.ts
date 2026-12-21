/**
 * 8086 Studio - Intel 8086 Simulator
 * DAO: LocalStorage Data Access Object for Projects & User Preferences
 */

export interface SavedProject {
  id: string;
  title: string;
  code: string;
  updatedAt: string;
}

export interface UserPreferences {
  theme: 'dark' | 'light';
  executionSpeedMs: number;
  radixMode: 'HEX' | 'DEC' | 'BIN';
  fontSize: number;
}

const STORAGE_KEYS = {
  PROJECTS: '8086_studio_saved_projects',
  CURRENT_CODE: '8086_studio_current_code',
  CODE_DRAFT: '8086_studio_code_draft',
  PREFERENCES: '8086_studio_user_preferences',
};

export interface CodeDraft {
  code: string;
  savedAt: string;
}

const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'dark',
  executionSpeedMs: 500,
  radixMode: 'HEX',
  fontSize: 14,
};

export class LocalStorageDAO {
  public static saveCurrentCode(code: string): void {
    try {
      localStorage.setItem(STORAGE_KEYS.CURRENT_CODE, code);
    } catch {
      // Storage unavailable or quota exceeded
    }
  }

  public static getCurrentCode(): string | null {
    try {
      return localStorage.getItem(STORAGE_KEYS.CURRENT_CODE);
    } catch {
      return null;
    }
  }

  public static saveDraft(code: string): void {
    try {
      const payload: CodeDraft = { code, savedAt: new Date().toISOString() };
      localStorage.setItem(STORAGE_KEYS.CODE_DRAFT, JSON.stringify(payload));
    } catch {
      // Storage unavailable
    }
  }

  public static getDraft(): CodeDraft | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.CODE_DRAFT);
      if (!raw) return null;
      const parsed: unknown = JSON.parse(raw);
      if (
        parsed &&
        typeof parsed === 'object' &&
        typeof (parsed as Record<string, unknown>).code === 'string' &&
        typeof (parsed as Record<string, unknown>).savedAt === 'string'
      ) {
        return parsed as CodeDraft;
      }
      return null;
    } catch {
      return null;
    }
  }

  public static clearDraft(): void {
    try {
      localStorage.removeItem(STORAGE_KEYS.CODE_DRAFT);
    } catch {
      // Storage unavailable
    }
  }

  public static getPreferences(): UserPreferences {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.PREFERENCES);
      if (data) {
        return { ...DEFAULT_PREFERENCES, ...JSON.parse(data) };
      }
    } catch {}
    return { ...DEFAULT_PREFERENCES };
  }

  public static savePreferences(prefs: Partial<UserPreferences>): void {
    try {
      const current = LocalStorageDAO.getPreferences();
      const updated = { ...current, ...prefs };
      localStorage.setItem(STORAGE_KEYS.PREFERENCES, JSON.stringify(updated));
    } catch {}
  }

  public static getSavedProjects(): SavedProject[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.PROJECTS);
      if (data) {
        return JSON.parse(data);
      }
    } catch {}
    return [];
  }

  public static saveProject(title: string, code: string): SavedProject {
    const projects = LocalStorageDAO.getSavedProjects();
    const newProj: SavedProject = {
      id: `proj_${Date.now()}`,
      title: title || 'Sin título',
      code,
      updatedAt: new Date().toISOString(),
    };
    projects.unshift(newProj);
    try {
      localStorage.setItem(STORAGE_KEYS.PROJECTS, JSON.stringify(projects));
    } catch {}
    return newProj;
  }

  public static deleteProject(id: string): void {
    let projects = LocalStorageDAO.getSavedProjects();
    projects = projects.filter(p => p.id !== id);
    try {
      localStorage.setItem(STORAGE_KEYS.PROJECTS, JSON.stringify(projects));
    } catch {}
  }
}
