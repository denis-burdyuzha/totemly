import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";

import { useAppState } from "@/entities/auth/model/useAppState";
import { ATTRIBUTE_COLORS, getAspect } from "@/entities/character/model/aspect";
import { computeAvatarParams } from "@/entities/character/model/avatarEngine";
import { useCharacterData } from "@/entities/character/model/useCharacterData";
import { claimNewbieStepQuietly } from "@/features/newbie-path/model/useNewbiePath";
import { COPY_FAILED_MESSAGE, copyText } from "@/shared/lib/copyText";
import { useNotifications } from "@/shared/lib/notifications/context";
import { isMobileShareContext } from "@/shared/lib/shareContext";
import {
  canShareFile,
  downloadBlob,
  renderNodeImage,
  shareFileName,
} from "@/shared/lib/shareImage";

import { InviteCardImage } from "../ui/InviteCardImage";
import { inviteLink } from "./friendCode";
import { buildInviteMessage } from "./inviteMessage";

/** the id of the read-only link field in InviteCard */
export const INVITE_LINK_FIELD_ID = "invite-link-field";

const INVITE_CARD_SIZE = { width: 1080, height: 1350 } as const;

/**
 * The invite post: the text (buildInviteMessage, link inside) + the 1080×1350 card.
 * Phone → the system share sheet: the card file + the text when files can be shared, else the text only. The card is
 * prepared in advance (share must run right after the tap). Desktop → the text is copied; «Скачать открытку» renders
 * and downloads the card.
 */
export function useInvitePost(code: string | undefined) {
  const { session } = useAppState();
  const { character, attributes } = useCharacterData(session?.user?.id);
  const { notify } = useNotifications();
  const queryClient = useQueryClient();
  /** «Путь новичка»: «Позови друга» — the invite was shared or copied */
  const invited = useCallback(
    () => void claimNewbieStepQuietly("invite", queryClient),
    [queryClient],
  );
  const mobile = isMobileShareContext();
  const cardRef = useRef<HTMLDivElement>(null);
  /** copying failed: the link field gets selected, so the user copies it by hand */
  const failedCopy = useCallback(() => {
    notify(COPY_FAILED_MESSAGE, "error");
    const field = document.getElementById(INVITE_LINK_FIELD_ID);
    if (field instanceof HTMLInputElement) {
      field.focus();
      field.select();
    }
  }, [notify]);
  const [cardBlob, setCardBlob] = useState<Blob | null>(null);
  const [downloadRequested, setDownloadRequested] = useState(false);
  const [prepareFailed, setPrepareFailed] = useState(false);

  const link = code ? inviteLink(code) : "";
  const avatarParams = character ? computeAvatarParams(character, attributes) : null;
  const aspect = avatarParams ? getAspect(avatarParams.attributeValues) : null;
  const message =
    character && link
      ? buildInviteMessage({
          name: character.name,
          classId: character.class,
          level: character.level,
          url: link,
        })
      : "";

  // the hidden card is mounted while it is drawn: on a phone in advance (once), on a desktop for «Скачать открытку»
  const drawing: "prepare" | "download" | null = downloadRequested
    ? "download"
    : mobile && avatarParams && code && !cardBlob && !prepareFailed
      ? "prepare"
      : null;

  useEffect(() => {
    if (!drawing) return;
    let cancelled = false;
    const node = cardRef.current;
    (async () => {
      try {
        if (!node) throw new Error("NO_NODE");
        const blob = await renderNodeImage(node, INVITE_CARD_SIZE);
        if (cancelled) return;
        setCardBlob(blob);
        if (drawing === "download") {
          downloadBlob(blob, shareFileName(character?.name ?? "", "invite"));
          notify("Открытка сохранена", "success");
        }
      } catch {
        if (cancelled) return;
        if (drawing === "download") notify("Не удалось подготовить картинку", "error");
        else setPrepareFailed(true);
      } finally {
        if (!cancelled && drawing === "download") setDownloadRequested(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [drawing, character?.name, notify]);

  const invite = useCallback(async () => {
    if (!message) return;
    if (mobile) {
      const file = cardBlob
        ? new File([cardBlob], shareFileName(character?.name ?? "", "invite"), {
            type: "image/png",
          })
        : null;
      try {
        if (file && canShareFile(file)) await navigator.share({ files: [file], text: message });
        else await navigator.share({ text: message });
        invited();
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        // the share target failed — copy instead
      }
    }
    if (await copyText(message)) {
      notify("Приглашение скопировано — вставь его в мессенджер", "success");
      invited();
    } else failedCopy();
  }, [message, mobile, cardBlob, character?.name, notify, failedCopy, invited]);

  const copyLink = useCallback(async () => {
    if (!link) return;
    if (await copyText(link)) {
      notify("Ссылка скопирована", "success");
      invited();
    } else failedCopy();
  }, [link, notify, failedCopy, invited]);

  const downloadCard = useCallback(() => {
    if (cardBlob) {
      downloadBlob(cardBlob, shareFileName(character?.name ?? "", "invite"));
      notify("Открытка сохранена", "success");
    } else if (avatarParams) {
      setDownloadRequested(true);
    }
  }, [cardBlob, avatarParams, character?.name, notify]);

  const cardElement =
    drawing && character && avatarParams && code ? (
      <InviteCardImage
        ref={cardRef}
        name={character.name}
        code={code}
        avatarParams={avatarParams}
        aspectColor={aspect ? ATTRIBUTE_COLORS[aspect] : null}
      />
    ) : null;

  return {
    ready: Boolean(message),
    mobile,
    link,
    invite,
    copyLink,
    downloadCard,
    downloadingCard: drawing === "download",
    cardElement,
  };
}

export type InvitePost = ReturnType<typeof useInvitePost>;
