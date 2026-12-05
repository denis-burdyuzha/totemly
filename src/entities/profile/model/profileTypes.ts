export interface Profile {
  id: string;
  username: string | null;
  displayName: string | null;
  /** local "HH:MM" the user's day starts at (00:00–06:00, step 30) */
  dayStartTime: string;
  /** IANA zone of the device, updated on app entry; null = unknown */
  timezone: string | null;
  /** friends see the summary of my day (counts, hours, skills — never texts) */
  shareDailySummary: boolean;
  /** the public handle (lowercase), null — not set yet; changes via set_handle */
  handle: string | null;
  /** when the handle was last changed (the 7-day cooldown) */
  handleChangedAt: string | null;
  /** the public character page /c/:handle is on */
  publicProfile: boolean;
  /** the hash of what the uploaded og images show (null — none uploaded yet) */
  ogHash: string | null;
  ogUpdatedAt: string | null;
  /** goals the user named in the onboarding (profiles.onboarding_profile.goals, read-only) */
  onboardingGoals?: string[];
}
