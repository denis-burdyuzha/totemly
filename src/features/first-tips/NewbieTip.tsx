import { useAppState } from "@/entities/auth/model/useAppState";
import { useCharacter } from "@/entities/character/model/useCharacter";
import { newbieDaysLeft } from "@/features/newbie-path/model/newbieSteps";
import { serverNow } from "@/shared/lib/serverClock";
import { FirstTimeTip } from "@/shared/ui/FirstTimeTip/FirstTimeTip";

import { type TipKey, TIPS } from "./tips";

/** A first-time tip only for characters younger than 14 days (older users never see them) */
export function NewbieTip({
  tip,
  when = true,
  className,
}: {
  tip: TipKey;
  when?: boolean;
  className?: string | undefined;
}) {
  const { session } = useAppState();
  const { data: character } = useCharacter(session?.user?.id);
  const fresh =
    Boolean(character?.createdAt) &&
    newbieDaysLeft(character!.createdAt!, serverNow().getTime()) > 0;
  return (
    <FirstTimeTip
      tipKey={tip}
      text={TIPS[tip]}
      enabled={when && fresh}
      {...(className ? { className } : {})}
    />
  );
}
