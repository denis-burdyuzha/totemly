/**
 * Tier FX matrix types and tier selection shared by all creatures (fox and the SVG-pipeline creatures).
 */

/** Particle system configuration — all fields are independently settable */
export interface ParticleConfig {
  /** Number of particles (0 = no particles) */
  count: number;
  /** Orbit radius from avatar center in SVG px (controls proximity to body) */
  radius: number;
  /** Positional randomness 0..1 (0 = perfect orbit, 1 = fully scattered) */
  jitter: number;
  /** Optional target formation shape driven by Discipline attribute */
  targetShape: "none" | "circle" | "square" | "triangle" | "spiral" | "arc";
  /** Opacity decay speed 0..1 (future use by Endurance channel) */
  decayRate: number;
}

export interface TierFxConfig {
  rimGlowOpacity: number;
  rimStrokeWidth: number;
  /** @deprecated Use particles.count instead — kept for legacy render path */
  particleCount: number;
  particles: ParticleConfig;
  auraOpacity: number;
  auraRadius: number;
  filterStyle: string;
}

/**
 * Tier FX of a creature: one entry per asset tier (1, 10, 35, 50 — the base of tiers 1, 3, 4, 5) plus the two
 * steps of tier 2 (3 — base, 5 — awakened). Keys are levels for readability; the tier decides (pickTierFx).
 */
export type TierFxMatrix = Readonly<Record<1 | 3 | 5 | 10 | 35 | 50, TierFxConfig>>;

/**
 * Asset tier (1..5) by level — the same thresholds for every creature, mirrored by SQL `_snapshot_tier`:
 * 1–2, 3–9, 10–19, 20–34, 35+ (since 05.12.2026; before: 1–2, 3–9, 10–34, 35–49, 50+)
 */
export function assetTierForLevel(level: number): 1 | 2 | 3 | 4 | 5 {
  if (level < 3) return 1;
  if (level < 10) return 2;
  if (level < 20) return 3;
  if (level < 35) return 4;
  return 5;
}

/** The first level of each asset tier 1..5 (the inverse of assetTierForLevel) */
export const TIER_START_LEVELS = [1, 3, 10, 20, 35] as const;

/**
 * «Halfway» steps inside a tier (no new assets): how many are reached at this level.
 * Tier 2 — level 6, tier 3 — 15, tier 4 — 27, tier 5 — 50 and again 75.
 */
export function tierHalfwaySteps(level: number): number {
  const tier = assetTierForLevel(level);
  if (tier === 2) return level >= 6 ? 1 : 0;
  if (tier === 3) return level >= 15 ? 1 : 0;
  if (tier === 4) return level >= 27 ? 1 : 0;
  if (tier === 5) return level >= 75 ? 2 : level >= 50 ? 1 : 0;
  return 0;
}

/** One halfway step: a little stronger rim glow, +2 particles, aura +15 % */
export const HALFWAY_RIM_OPACITY = 0.1;
export const HALFWAY_RIM_WIDTH = 0.3;
export const HALFWAY_PARTICLES = 2;
export const HALFWAY_AURA_FACTOR = 1.15;

export function applyHalfwaySteps(fx: TierFxConfig, steps: number): TierFxConfig {
  if (steps <= 0) return fx;
  const count = fx.particles.count + HALFWAY_PARTICLES * steps;
  return {
    ...fx,
    rimGlowOpacity: Math.min(1, fx.rimGlowOpacity + HALFWAY_RIM_OPACITY * steps),
    rimStrokeWidth: fx.rimStrokeWidth + HALFWAY_RIM_WIDTH * steps,
    particleCount: fx.particleCount + HALFWAY_PARTICLES * steps,
    particles: {
      ...fx.particles,
      count,
      targetShape: fx.particles.targetShape === "none" ? "circle" : fx.particles.targetShape,
    },
    auraOpacity: Math.min(1, fx.auraOpacity * HALFWAY_AURA_FACTOR ** steps),
  };
}

/** The tier FX for a level: the base entry of its asset tier (tier 2 — awakened from 5) + halfway steps */
export function pickTierFx(matrix: TierFxMatrix, level: number): TierFxConfig {
  const tier = assetTierForLevel(level);
  const base =
    tier === 5
      ? matrix[50]
      : tier === 4
        ? matrix[35]
        : tier === 3
          ? matrix[10]
          : tier === 2
            ? level >= 5
              ? matrix[5]
              : matrix[3]
            : matrix[1];
  return applyHalfwaySteps(base, tierHalfwaySteps(level));
}
