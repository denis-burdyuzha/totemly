import { type FormEvent, useState } from "react";

import { characterNameSchema } from "@/entities/character/model/characterName";
import { Button } from "@/shared/ui/Button/ui/Button";
import { Input } from "@/shared/ui/Input/ui/Input";

import styles from "../Onboarding.module.scss";

interface NameStepProps {
  value: string;
  /** a server error about the name (NAME_NOT_ALLOWED) when we came back to fix it */
  serverError?: string | null;
  onNext: (name: string) => void;
}

/** The character name — the same rules as rename_character / complete_onboarding */
export function NameStep({ value, serverError = null, onNext }: NameStepProps) {
  const [name, setName] = useState(value);
  const [error, setError] = useState<string | null>(serverError);

  function submit(e: FormEvent) {
    e.preventDefault();
    const parsed = characterNameSchema.safeParse(name);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Проверь имя");
      return;
    }
    onNext(parsed.data);
  }

  return (
    <form className={styles.step} onSubmit={submit} data-testid="onboarding-name" noValidate>
      <h2 className={styles.title}>Как зовут твоего героя?</h2>
      <p className={styles.subtitle}>Это имя увидят друзья и соперники. Поменять можно потом.</p>
      <Input
        id="onboarding-name"
        aria-label="Имя героя"
        value={name}
        autoFocus
        autoComplete="nickname"
        maxLength={20}
        placeholder="Например, Рысь"
        onChange={(e) => {
          setName(e.target.value);
          setError(null);
        }}
        {...(error ? { error } : {})}
      />
      <Button type="submit" size="lg" fullWidth disabled={!name.trim()}>
        Дальше
      </Button>
    </form>
  );
}
