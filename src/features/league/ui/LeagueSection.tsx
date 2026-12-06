import { ArrowDown, ArrowUp, CircleHelp, UserCheck } from "lucide-react";
import { type CSSProperties, Fragment, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import { ATTRIBUTE_COLORS, isAttributeKey } from "@/entities/character/model/aspect";
import { characterClasses } from "@/entities/character/model/classes";
import { ModularAvatar } from "@/entities/character/ui/ModularAvatar";
import {
  DivisionBadge,
  DIVISIONS,
  formatCountdown,
  type LeagueMember,
  memberAvatarParams,
  memberZone,
  type MyLeague,
  useMyLeague,
  ZONE_SIZE,
} from "@/entities/league";
import { Button } from "@/shared/ui/Button/ui/Button";
import { EmptyState } from "@/shared/ui/EmptyState/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState/ui/ErrorState";
import { Loading } from "@/shared/ui/Loading/ui/Loading";

import { useNow } from "../model/useNow";
import styles from "./League.module.scss";
import { LeagueMemberSheet } from "./LeagueMemberSheet";
import { LeagueRulesSheet } from "./LeagueRulesSheet";

/** «Лига»: my division, the countdown, today's points, the group by rank (zones in groups of 10+) */
export function LeagueSection() {
  const league = useMyLeague();
  const [rulesOpen, setRulesOpen] = useState(false);
  const navigate = useNavigate();
  const [selected, setSelected] = useState<LeagueMember | null>(null);

  if (league.isLoading) return <Loading label="Загружаем лигу…" />;
  if (league.isError || !league.data) {
    return (
      <ErrorState
        title="Не удалось загрузить лигу"
        description="Проверь связь и попробуй ещё раз."
        action={
          <Button variant="secondary" onClick={() => void league.refetch()}>
            Повторить
          </Button>
        }
      />
    );
  }

  const data = league.data;
  const me = data.members.find((m) => m.isMe) ?? null;
  const aspectColor = me?.aspect && isAttributeKey(me.aspect) ? ATTRIBUTE_COLORS[me.aspect] : null;

  return (
    <div className={styles.section} data-testid="league-section">
      <LeagueHeader data={data} aspectColor={aspectColor} onRules={() => setRulesOpen(true)} />
      <TodayLine data={data} />
      {data.members.length <= 1 ? (
        <EmptyState
          title="В группе пока только ты"
          description="Очки лиги — за план, поставленный заранее, и вечерний отчёт. Соперники подтянутся."
          action={
            <Button
              size="sm"
              onClick={() => navigate("/app/plan")}
              data-testid="league-empty-action"
            >
              Составить план
            </Button>
          }
        />
      ) : (
        <MemberList data={data} onSelect={setSelected} />
      )}

      <LeagueRulesSheet open={rulesOpen} onClose={() => setRulesOpen(false)} />
      <LeagueMemberSheet member={selected} onClose={() => setSelected(null)} />
    </div>
  );
}

function LeagueHeader({
  data,
  aspectColor,
  onRules,
}: {
  data: MyLeague;
  aspectColor: string | null;
  onRules: () => void;
}) {
  const now = useNow();
  return (
    <header className={styles.header}>
      <DivisionBadge division={data.division} aspectColor={aspectColor} size={52} />
      <div className={styles.headerText}>
        <h2 className={styles.divisionName} data-testid="league-division">
          {DIVISIONS[data.division].name}
        </h2>
        <p className={styles.countdown} data-testid="league-countdown">
          До конца недели: {formatCountdown(data.endsAt, now)}
        </p>
      </div>
      <button
        type="button"
        className={styles.helpButton}
        onClick={onRules}
        aria-label="Как считаются очки"
        aria-haspopup="dialog"
        data-testid="league-rules-open"
      >
        <CircleHelp size={22} aria-hidden="true" />
      </button>
    </header>
  );
}

function TodayLine({ data }: { data: MyLeague }) {
  const t = data.me.today;
  return (
    <p className={styles.today} data-testid="league-today">
      <span className={styles.todayMain}>Сегодня: {t.total} из 15</span>
      <span className={styles.todayPart}>Отчёт +{t.report}</span>
      <span className={styles.todayPart}>План {t.plan}/10</span>
    </p>
  );
}

function MemberList({ data, onSelect }: { data: MyLeague; onSelect: (m: LeagueMember) => void }) {
  const myRow = useRef<HTMLButtonElement>(null);
  const [myRowHidden, setMyRowHidden] = useState(false);
  const me = data.members.find((m) => m.isMe) ?? null;

  // my row pinned to the bottom while it is out of view
  useEffect(() => {
    const el = myRow.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      ([entry]) => setMyRowHidden(entry ? !entry.isIntersecting : false),
      { rootMargin: "0px 0px -72px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [data.members.length]);

  // the list keeps room for the pinned row (same height as my row) so it never covers the last rows
  const [rowHeight, setRowHeight] = useState(0);
  useEffect(() => {
    const el = myRow.current;
    if (!el) return;
    const measure = () => setRowHeight(el.offsetHeight);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [data.members.length]);

  const n = data.groupSize;
  const zones = data.zonesActive;

  return (
    <>
      <ol
        className={styles.list}
        data-testid="league-list"
        aria-label="Участники группы"
        style={rowHeight > 0 ? ({ "--pinned-h": `${rowHeight}px` } as CSSProperties) : undefined}
      >
        {data.members.map((m) => {
          const zone = memberZone(m.rank, n, zones);
          return (
            <Fragment key={m.userId}>
              {zones && m.rank === 1 && (
                <li className={[styles.divider, styles.dividerUp].join(" ")} aria-hidden="true">
                  <ArrowUp size={14} /> Зона повышения
                </li>
              )}
              {zones && m.rank === n - ZONE_SIZE + 1 && (
                <li className={[styles.divider, styles.dividerDown].join(" ")} aria-hidden="true">
                  <ArrowDown size={14} /> Зона понижения
                </li>
              )}
              <li>
                <MemberRow
                  member={m}
                  zone={zone}
                  onSelect={onSelect}
                  {...(m.isMe ? { rowRef: myRow } : {})}
                />
              </li>
              {zones && m.rank === ZONE_SIZE && n > 2 * ZONE_SIZE && (
                <li className={styles.dividerPlain} aria-hidden="true" />
              )}
            </Fragment>
          );
        })}
      </ol>
      {me && myRowHidden && (
        <div className={styles.pinned} data-testid="league-pinned">
          <MemberRow member={me} zone={memberZone(me.rank, n, zones)} onSelect={onSelect} />
        </div>
      )}
    </>
  );
}

function MemberRow({
  member,
  zone,
  onSelect,
  rowRef,
}: {
  member: LeagueMember;
  zone: "up" | "down" | null;
  onSelect: (m: LeagueMember) => void;
  rowRef?: React.Ref<HTMLButtonElement>;
}) {
  const charClass = characterClasses.find((c) => c.id === member.classId);
  return (
    <button
      ref={rowRef}
      type="button"
      className={[
        styles.row,
        member.isMe ? styles.rowMe : "",
        zone === "up" ? styles.rowUp : zone === "down" ? styles.rowDown : "",
      ].join(" ")}
      onClick={() => onSelect(member)}
      data-testid={member.isMe ? "league-row-me" : "league-row"}
      data-zone={zone ?? "none"}
    >
      <span className={styles.rank}>{member.rank}</span>
      <span className={styles.rowAvatar} aria-hidden="true">
        <ModularAvatar params={memberAvatarParams(member)} size={40} />
      </span>
      <span className={styles.rowBody}>
        <span className={styles.rowName}>
          <span className={styles.rowNameText}>
            {member.isMe ? `${member.name} (ты)` : member.name}
          </span>
          {member.isFriend && (
            <UserCheck
              size={14}
              className={styles.friendMark}
              aria-label="Друг"
              data-testid="league-friend-mark"
            />
          )}
        </span>
        <span className={styles.rowMeta}>
          {charClass ? `${charClass.name} · ` : ""}ур. {member.level}
        </span>
      </span>
      <span className={styles.points}>
        {member.points}
        {zone === "up" && (
          <ArrowUp size={14} className={styles.zoneUpIcon} aria-label="Повышение" />
        )}
        {zone === "down" && (
          <ArrowDown size={14} className={styles.zoneDownIcon} aria-label="Понижение" />
        )}
      </span>
    </button>
  );
}
