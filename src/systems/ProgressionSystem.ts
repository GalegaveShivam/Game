import type { WeaponId } from './CombatSystem';

export interface SavePayload {
  rupees: number;
  xp: number;
  streak: number;
  jobsCompleted: number;
  bestStuntMeters: number;
  discoveredLandmarks: string[];
  collectedPearls: string[];
  ownedWeapons: WeaponId[];
}

interface RankDef {
  title: string;
  minXp: number;
}

const RANKS: RankDef[] = [
  { title: 'Naya Musafir', minXp: 0 },
  { title: 'Charminar Regular', minXp: 250 },
  { title: 'Laad Bazaar Hustler', minXp: 650 },
  { title: 'Deccan Rider', minXp: 1200 },
  { title: 'Old City Ustad', minXp: 2000 },
  { title: 'Nizam of Hyderabad', minXp: 3200 },
];

const STORAGE_KEY = 'old_hyderabad_gta_save_v1';

export class ProgressionSystem {
  public xp = 0;
  public streak = 0;
  public jobsCompleted = 0;
  public bestStuntMeters = 0;

  public getRankInfo(): { level: number; title: string; progressPct: number } {
    let level = 1;
    let current = RANKS[0];
    let next: RankDef | null = RANKS[1];

    for (let i = 0; i < RANKS.length; i++) {
      if (this.xp >= RANKS[i].minXp) {
        level = i + 1;
        current = RANKS[i];
        next = RANKS[i + 1] ?? null;
      }
    }

    const progressPct = next
      ? Math.min(100, Math.max(0, ((this.xp - current.minXp) / (next.minXp - current.minXp)) * 100))
      : 100;

    return { level, title: current.title, progressPct };
  }

  public addXp(amount: number): { leveledUp: boolean; title: string; level: number } {
    const before = this.getRankInfo().level;
    this.xp += Math.max(0, Math.round(amount));
    const after = this.getRankInfo();
    return {
      leveledUp: after.level > before,
      title: after.title,
      level: after.level,
    };
  }

  public getStreakMultiplier(): number {
    return Math.min(1.5, 1 + this.streak * 0.15);
  }

  public save(payload: SavePayload): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota or sandbox restrictions
    }
  }

  public load(): SavePayload | null {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<SavePayload>;
      if (typeof parsed.rupees !== 'number') return null;
      this.xp = typeof parsed.xp === 'number' ? parsed.xp : 0;
      this.streak = typeof parsed.streak === 'number' ? parsed.streak : 0;
      this.jobsCompleted = typeof parsed.jobsCompleted === 'number' ? parsed.jobsCompleted : 0;
      this.bestStuntMeters = typeof parsed.bestStuntMeters === 'number' ? parsed.bestStuntMeters : 0;
      return {
        rupees: parsed.rupees,
        xp: this.xp,
        streak: this.streak,
        jobsCompleted: this.jobsCompleted,
        bestStuntMeters: this.bestStuntMeters,
        discoveredLandmarks: Array.isArray(parsed.discoveredLandmarks) ? parsed.discoveredLandmarks : [],
        collectedPearls: Array.isArray(parsed.collectedPearls) ? parsed.collectedPearls : [],
        ownedWeapons: Array.isArray(parsed.ownedWeapons) ? parsed.ownedWeapons : ['fists'],
      };
    } catch {
      return null;
    }
  }

  public resetAll(): void {
    this.xp = 0;
    this.streak = 0;
    this.jobsCompleted = 0;
    this.bestStuntMeters = 0;
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }
}
