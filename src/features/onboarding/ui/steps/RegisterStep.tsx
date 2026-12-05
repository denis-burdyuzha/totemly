import { type FormEvent, useState } from "react";
import { z } from "zod";

import { formAvatarParams } from "@/entities/character/model/formAvatar";
import type { CharacterClassId } from "@/entities/character/model/types";
import { ModularAvatar } from "@/entities/character/ui/ModularAvatar/ModularAvatar";
import { supabase } from "@/shared/api/supabase/client";
import { Button } from "@/shared/ui/Button/ui/Button";
import { Input } from "@/shared/ui/Input/ui/Input";

import { draftForMetadata, type OnboardingDraft } from "../../model/draft";
import styles from "../Onboarding.module.scss";

const registerSchema = z.object({
  email: z.string().trim().email("Введи корректный email"),
  password: z.string().min(6, "Пароль — минимум 6 символов"),
});

const callbackUrl = () => `${window.location.origin}/auth/callback`;

interface RegisterStepProps {
  draft: OnboardingDraft;
  /** before the Google redirect: the draft must be saved with step = bedtime */
  onBeforeRedirect: () => void;
  /** sign-up without a session (the email must be confirmed) → the «Проверь почту» screen */
  onAwaitEmail: (email: string) => void;
  onChangeEmail: () => void;
  onLogin: () => void;
}

/**
 * «Сохрани своего героя»: Google or email. With a session right away the page moves on by itself (auth state
 * change). The email sign-up carries the draft without the open text in user_metadata.onboarding — the letter may
 * be opened on another device.
 */
export function RegisterStep({
  draft,
  onBeforeRedirect,
  onAwaitEmail,
  onChangeEmail,
  onLogin,
}: RegisterStepProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [authError, setAuthError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resent, setResent] = useState(false);

  async function google() {
    setAuthError(null);
    onBeforeRedirect();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: callbackUrl() },
    });
    if (error) setAuthError("Не удалось открыть вход через Google. Попробуй ещё раз.");
  }

  async function register(e: FormEvent) {
    e.preventDefault();
    setAuthError(null);
    const parsed = registerSchema.safeParse({ email, password });
    if (!parsed.success) {
      const next: { email?: string; password?: string } = {};
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === "email") next.email = issue.message;
        if (issue.path[0] === "password") next.password = issue.message;
      }
      setErrors(next);
      return;
    }
    setBusy(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: {
          emailRedirectTo: callbackUrl(),
          data: { onboarding: draftForMetadata(draft) },
        },
      });
      if (error) {
        setAuthError(
          /already registered|already exists/i.test(error.message)
            ? "Такой email уже зарегистрирован — войди в аккаунт."
            : error.message,
        );
        return;
      }
      // with a session the auth state change moves the page on; without one — confirm the email first
      if (!data.session) onAwaitEmail(parsed.data.email);
    } catch {
      setAuthError("Нет связи — попробуй ещё раз.");
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    if (!draft.pendingEmail) return;
    setBusy(true);
    setAuthError(null);
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: draft.pendingEmail,
      options: { emailRedirectTo: callbackUrl() },
    });
    setBusy(false);
    if (error) setAuthError("Не удалось отправить письмо. Подожди минуту и попробуй снова.");
    else setResent(true);
  }

  const hero = <HeroBadge classId={draft.chosenClass} name={draft.name} />;

  if (draft.pendingEmail) {
    return (
      <div className={`${styles.step} ${styles.center}`} data-testid="onboarding-check-email">
        {hero}
        <h2 className={styles.title}>Проверь почту, мы сохранили твоего героя</h2>
        <p className={styles.subtitle}>
          Мы отправили письмо на <b>{draft.pendingEmail}</b>. Открой ссылку из него — и продолжим с
          того же места.
        </p>
        {authError && <p className={styles.error}>{authError}</p>}
        {resent && <p className={styles.hint}>Письмо отправлено ещё раз.</p>}
        <div className={styles.actions} style={{ width: "100%" }}>
          <Button
            variant="secondary"
            size="lg"
            fullWidth
            onClick={() => void resend()}
            disabled={busy}
          >
            Отправить письмо ещё раз
          </Button>
          <button type="button" className={styles.linkButton} onClick={onChangeEmail}>
            Указать другой email
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.step} data-testid="onboarding-register">
      {hero}
      <h2 className={`${styles.title}`} style={{ textAlign: "center" }}>
        Сохрани своего героя
      </h2>
      <p className={styles.subtitle} style={{ textAlign: "center" }}>
        Аккаунт нужен, чтобы персонаж не потерялся и был с тобой на любом устройстве.
      </p>
      {authError && <p className={styles.error}>{authError}</p>}
      <Button variant="secondary" size="lg" fullWidth onClick={() => void google()} disabled={busy}>
        Продолжить с Google
      </Button>
      <div className={styles.divider}>или</div>
      <form className={styles.form} onSubmit={register} noValidate>
        <Input
          id="register-email"
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="hero@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          {...(errors.email ? { error: errors.email } : {})}
        />
        <Input
          id="register-password"
          label="Пароль"
          type="password"
          autoComplete="new-password"
          placeholder="Минимум 6 символов"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          {...(errors.password ? { error: errors.password } : {})}
        />
        <Button type="submit" size="lg" fullWidth disabled={busy}>
          {busy ? "Создаём аккаунт…" : "Создать аккаунт"}
        </Button>
      </form>
      <button type="button" className={styles.linkButton} onClick={onLogin}>
        Уже есть аккаунт? Войти
      </button>
    </div>
  );
}

function HeroBadge({ classId, name }: { classId: CharacterClassId | null; name: string }) {
  if (!classId) return null;
  return (
    <div className={styles.center} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <ModularAvatar params={formAvatarParams(classId, 1, "reveal")} size={96} />
      <span className={styles.label}>{name}</span>
    </div>
  );
}
