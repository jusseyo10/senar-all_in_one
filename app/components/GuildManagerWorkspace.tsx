"use client";

import "./guild-manager.css";

import {
  Activity,
  ArrowDownToLine,
  ArrowUpRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Crown,
  LayoutDashboard,
  Medal,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  Swords,
  Trophy,
  Trash2,
  Undo2,
  Users,
  UserMinus,
} from "lucide-react";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";

type Role = "길드장" | "부길드장" | "정예" | "길드원";
type ContentType = "siege" | "raid" | "war";
type Attendance = "참여" | "불참" | "미기록" | "미참";
type AttackResult = "승" | "패" | "미기록";
type SortDirection = "asc" | "desc";
type SortState<Key extends string> = { key: Key; direction: SortDirection };
type RosterSortKey = "name" | "role" | "addedAt" | "score" | "performance" | "defenseSet" | "records";
type StatisticsSortKey = "name" | "role" | "addedAt" | "siege" | "raid" | "war" | "score" | "performance";
type ParticipationRate = { participated: number; opportunities: number; rate: number | null };

type Member = {
  id: string;
  name: string;
  role: Role;
  addedAt: string;
  leftAt: string | null;
  defenseSet: boolean;
  defenseUpdatedAt: string | null;
  roleHistory?: { role: Role; changedAt: string }[];
};

type RecordEntry = {
  content: ContentType;
  date: string;
  memberId: string;
  attendance: Attendance;
  attackCount: number;
  attacks: AttackResult[];
  defenseHolds: number;
};

type Season = { id: string; number: number; start: string; end: string };
type GuildData = {
  members: Member[];
  records: RecordEntry[];
  season: Season;
  warTier: "major" | "minor";
};

type MemberSeasonStats = {
  member: Member;
  siege: ParticipationRate;
  raid: ParticipationRate;
  war: ParticipationRate;
  score: number | null;
  performance: number | null;
};

type PaintAttendance = "참여" | "미참";
type PaintTarget = { content: "siege" | "raid"; date: string; memberId: string; row: number; column: number };
type PaintCellPreview = PaintTarget & { attendance: PaintAttendance };
type PaintCellResolver = (row: number, column: number) => PaintTarget | null;
type PaintGesture = {
  start: PaintTarget;
  startX: number;
  startY: number;
  axis: "horizontal" | "vertical" | null;
  resolve: PaintCellResolver;
  cells: Map<string, PaintCellPreview>;
};

type RosterUndo =
  | { kind: "added"; memberId: string; label: string }
  | { kind: "removed"; member: Member; records: RecordEntry[]; label: string }
  | { kind: "status"; memberId: string; previousLeftAt: string | null; label: string };

const STORAGE_KEY = "senari-guild-manager-v1";
const RAID_CYCLE_START = "2026-11-02";
const SEASON_11: Season = {
  id: "season-11",
  number: 11,
  start: "2026-11-12",
  end: "2026-12-23",
};
const NAV_ITEMS = [
  { id: "overview", label: "대시보드", icon: LayoutDashboard },
  { id: "members", label: "길드원 관리", icon: Users },
  { id: "records", label: "콘텐츠 보드", icon: CalendarDays },
  { id: "statistics", label: "시즌 내 통계", icon: Activity },
  { id: "settings", label: "시즌 · 백업", icon: Settings2 },
] as const;

function makeInitialMembers(): Member[] {
  return [{
    id: "member-1",
    name: "22학번",
    role: "길드장",
    addedAt: koreaDateTimeToIso(`${SEASON_11.start}T00:00:00`),
    leftAt: null,
    defenseSet: false,
    defenseUpdatedAt: null,
    roleHistory: [{ role: "길드장", changedAt: `${SEASON_11.start}T00:00:00.000Z` }],
  }];
}

function makeInitialData(): GuildData {
  return {
    members: makeInitialMembers(),
    records: [],
    season: SEASON_11,
    warTier: "major",
  };
}

function dateLabel(value: string) {
  if (!value) return "날짜 선택";
  return new Intl.DateTimeFormat("ko-KR", {
    month: "long",
    day: "numeric",
    weekday: "short",
  }).format(new Date(`${value}T12:00:00`));
}

function koreaDateTimeToIso(value: string) {
  return new Date(`${value}+09:00`).toISOString();
}

function koreaDateTimeInput(value: string) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const getPart = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "00";
  return `${getPart("year")}-${getPart("month")}-${getPart("day")}T${getPart("hour")}:${getPart("minute")}:${getPart("second")}`;
}

function normalizeAddedAt(value: unknown, legacyDate: unknown) {
  if (typeof value === "string" && Number.isFinite(Date.parse(value))) return new Date(value).toISOString();
  if (typeof legacyDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(legacyDate)) {
    return koreaDateTimeToIso(`${legacyDate}T00:00:00`);
  }
  return new Date().toISOString();
}

function seoulDateKey(value: string) {
  return koreaDateTimeInput(value).slice(0, 10);
}

function formatKoreaDateTime(value: string) {
  return koreaDateTimeInput(value).replace("T", " ");
}

function senariDateKey(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const getPart = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "00";
  const year = Number(getPart("year"));
  const month = Number(getPart("month"));
  const day = Number(getPart("day"));
  const hour = Number(getPart("hour"));
  const resetDate = new Date(Date.UTC(year, month - 1, day - (hour < 9 ? 1 : 0)));
  return resetDate.toISOString().slice(0, 10);
}

function roleClass(role: Role) {
  if (role === "길드장") return "role-leader";
  if (role === "부길드장") return "role-viceroy";
  if (role === "정예") return "role-elite";
  return "role-member";
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function getEntry(records: RecordEntry[], content: ContentType, date: string, memberId: string) {
  return records.find(
    (entry) => entry.content === content && entry.date === date && entry.memberId === memberId,
  );
}

function paintKey(content: "siege" | "raid", date: string, memberId: string) {
  return `${content}:${date}:${memberId}`;
}

function normalizeGuildData(value: Partial<GuildData>): GuildData {
  const placeholderName = /^(?:부길드장 [01]|정예 [123]|길드원 \d{2})$/;
  const members = (Array.isArray(value.members) ? value.members : makeInitialMembers())
    .filter((member) => !placeholderName.test(member.name.trim()))
    .map((member) => {
      const legacyMember = member as Member & { joinedAt?: string };
      const { joinedAt: legacyJoinedAt, ...memberWithoutLegacyDate } = legacyMember;
      return { ...memberWithoutLegacyDate, addedAt: normalizeAddedAt(legacyMember.addedAt, legacyJoinedAt) };
    });
  const records = Array.isArray(value.records) ? value.records : [];
  const normalizedRecords = new Map<string, RecordEntry>();

  for (const entry of records) {
    const normalized = entry.content === "raid"
      ? { ...entry, date: cycleStartFor(entry.date) }
      : entry;
    const key = `${normalized.content}:${normalized.date}:${normalized.memberId}`;
    const previous = normalizedRecords.get(key);
    if (!previous || normalized.attendance === "참여") normalizedRecords.set(key, normalized);
  }

  return {
    ...makeInitialData(),
    ...value,
    members,
    records: [...normalizedRecords.values()],
    season: value.season ?? SEASON_11,
    warTier: value.warTier === "minor" ? "minor" : "major",
  };
}

function isCountedRecord(entry: RecordEntry): boolean {
  if (entry.content !== "war") return entry.attendance === "참여";
  return entry.attackCount > 0;
}

function isInSeason(entry: RecordEntry, season: Season): boolean {
  const eventEnd = entry.content === "raid" ? shiftDate(entry.date, 13) : entry.date;
  return entry.date <= season.end && eventEnd >= season.start;
}

export default function GuildManagerWorkspace() {
  const [data, setData] = useState<GuildData>(() => makeInitialData());
  const [gameDate, setGameDate] = useState(() => senariDateKey());
  const [ready, setReady] = useState(false);
  const [syncStatus, setSyncStatus] = useState<"loading" | "synced" | "saving" | "offline">("loading");
  const [activePage, setActivePage] = useState<(typeof NAV_ITEMS)[number]["id"]>("records");
  const [search, setSearch] = useState("");
  const [memberRoleFilter, setMemberRoleFilter] = useState<Role | null>(null);
  const [rosterSort, setRosterSort] = useState<SortState<RosterSortKey>>({ key: "addedAt", direction: "asc" });
  const [statisticsSort, setStatisticsSort] = useState<SortState<StatisticsSortKey>>({ key: "performance", direction: "desc" });
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [rosterUndo, setRosterUndo] = useState<RosterUndo[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);
  const memberNameInput = useRef<HTMLInputElement>(null);
  const localDbReady = useRef(false);

  useEffect(() => {
    let timer = 0;
    const scheduleReset = () => {
      const now = new Date();
      const koreaClock = new Date(now.getTime() + 9 * 60 * 60 * 1000);
      const hour = koreaClock.getUTCHours();
      const nextReset = Date.UTC(
        koreaClock.getUTCFullYear(),
        koreaClock.getUTCMonth(),
        koreaClock.getUTCDate() + (hour >= 9 ? 1 : 0),
        9,
      ) - 9 * 60 * 60 * 1000;
      timer = window.setTimeout(() => {
        setGameDate(senariDateKey());
        scheduleReset();
      }, Math.max(1000, nextReset - now.getTime() + 50));
    };
    scheduleReset();
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const response = await fetch("/api/guild-data", { cache: "no-store" });
        if (!response.ok) throw new Error(`storage_${response.status}`);
        const result = (await response.json()) as { data: GuildData | null };
        if (cancelled) return;
        if (result.data) {
          setData(normalizeGuildData(result.data));
        } else {
          const raw = localStorage.getItem(STORAGE_KEY);
          if (raw) {
            try {
              setData(normalizeGuildData(JSON.parse(raw) as Partial<GuildData>));
            } catch {
              setData(makeInitialData());
            }
          } else {
            setData(makeInitialData());
          }
        }
        localDbReady.current = true;
        setSyncStatus("synced");
      } catch {
        if (cancelled) return;
        try {
          const raw = localStorage.getItem(STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw) as Partial<GuildData>;
            setData(normalizeGuildData(parsed));
          }
        } catch { /* Keep a value that cannot be parsed for recovery. */ }
        setSyncStatus("offline");
      } finally {
        if (!cancelled) setReady(true);
      }
    };
    void load();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    if (!localDbReady.current) return;
    const timer = window.setTimeout(async () => {
      setSyncStatus("saving");
      try {
        const response = await fetch("/api/guild-data", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(data),
        });
        if (!response.ok) throw new Error(`storage_${response.status}`);
        setSyncStatus("synced");
      } catch {
        setSyncStatus("offline");
      }
    }, 450);
    return () => window.clearTimeout(timer);
  }, [data, ready]);

  const activeMembers = useMemo(() => data.members.filter((member) => !member.leftAt), [data.members]);
  const memberSeasonStats = useMemo(() => seasonStatsForMembers(activeMembers, data.records, data.season, gameDate, data.warTier), [activeMembers, data.records, data.season, gameDate, data.warTier]);
  const seasonStatsByMember = useMemo(() => new Map<string, MemberSeasonStats>(memberSeasonStats.map((stats): [string, MemberSeasonStats] => [stats.member.id, stats])), [memberSeasonStats]);
  const inSeason = useMemo(
    () => data.records.filter((entry) => isInSeason(entry, data.season) && isCountedRecord(entry)),
    [data.records, data.season],
  );
  const seasonRecordCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of inSeason) counts.set(entry.memberId, (counts.get(entry.memberId) ?? 0) + 1);
    return counts;
  }, [inSeason]);
  const sortedSeasonStats = useMemo(() => sortMemberSeasonStats(memberSeasonStats, statisticsSort), [memberSeasonStats, statisticsSort]);
  const sortedRosterMembers = useMemo(() => sortRosterMembers(activeMembers, seasonStatsByMember, seasonRecordCounts, rosterSort), [activeMembers, seasonStatsByMember, seasonRecordCounts, rosterSort]);
  const statisticsThrough = gameDate < data.season.end ? gameDate : data.season.end;
  const siegeCount = inSeason.filter((entry) => entry.content === "siege").length;
  const raidCount = inSeason.filter((entry) => entry.content === "raid").length;
  const warRecords = inSeason.filter((entry) => entry.content === "war");
  const warBattles = new Set(warRecords.map((entry) => entry.date)).size;
  const defenseSetCount = activeMembers.filter((member) => member.defenseSet).length;
  const roleCounts = data.members.reduce(
    (counts, member) => {
      if (!member.leftAt) counts[member.role] += 1;
      return counts;
    },
    { 길드장: 0, 부길드장: 0, 정예: 0, 길드원: 0 } as Record<Role, number>,
  );
  const today = new Date(`${gameDate}T12:00:00`);
  const seasonStart = new Date(`${data.season.start}T00:00:00`);
  const seasonEnd = new Date(`${data.season.end}T23:59:59`);
  const seasonStatus = today < seasonStart ? "시즌 시작 예정" : today > seasonEnd ? "시즌 종료" : "시즌 진행 중";
  const daysUntil = Math.max(0, Math.ceil((seasonStart.getTime() - today.getTime()) / 86400000));
  const seasonProgress = today < seasonStart
    ? 0
    : today > seasonEnd
      ? 100
      : clamp(((today.getTime() - seasonStart.getTime()) / (seasonEnd.getTime() - seasonStart.getTime())) * 100, 0, 100);

  const updateEntry = (content: ContentType, date: string, memberId: string, changes: Partial<RecordEntry>) => {
    setData((current) => {
      const existing = getEntry(current.records, content, date, memberId);
      const base: RecordEntry = existing ?? {
        content,
        date,
        memberId,
        attendance: "미기록",
        attackCount: 0,
        attacks: ["미기록", "미기록", "미기록"],
        defenseHolds: 0,
      };
      const next = { ...base, ...changes };
      const records = existing
        ? current.records.map((entry) =>
            entry.content === content && entry.date === date && entry.memberId === memberId
              ? next
              : entry,
          )
        : [...current.records, next];
      return { ...current, records };
    });
  };

  const updateWarStats = (date: string, memberId: string, field: "wins" | "losses" | "defenseHolds", value: number) => {
    setData((current) => {
      const existing = getEntry(current.records, "war", date, memberId);
      const base: RecordEntry = existing ?? {
        content: "war",
        date,
        memberId,
        attendance: "미참",
        attackCount: 0,
        attacks: [],
        defenseHolds: 0,
      };
      const wins = base.attacks.filter((result) => result === "승").length;
      const losses = base.attacks.filter((result) => result === "패").length;
      const limit = current.warTier === "major" ? 5 : 3;
      const nextWins = field === "wins" ? clamp(value, 0, Math.max(0, limit - losses)) : wins;
      const nextLosses = field === "losses" ? clamp(value, 0, Math.max(0, limit - wins)) : losses;
      const attacks = [
        ...Array.from({ length: nextWins }, () => "승" as AttackResult),
        ...Array.from({ length: nextLosses }, () => "패" as AttackResult),
      ];
      const next: RecordEntry = {
        ...base,
        attendance: nextWins + nextLosses > 0 ? "참여" : "미참",
        attackCount: nextWins + nextLosses,
        attacks,
        defenseHolds: field === "defenseHolds" ? clamp(value, 0, 12) : base.defenseHolds,
      };
      const records = existing
        ? current.records.map((entry) => entry.content === "war" && entry.date === date && entry.memberId === memberId ? next : entry)
        : [...current.records, next];
      return { ...current, records };
    });
  };



  const updateMember = (id: string, changes: Partial<Member>) => {
    setData((current) => ({
      ...current,
      members: current.members.map((member) => {
        if (member.id !== id) return member;
        const roleHistory =
          changes.role && changes.role !== member.role
            ? [...(member.roleHistory ?? []), { role: changes.role, changedAt: new Date().toISOString() }]
            : member.roleHistory;
        return { ...member, ...changes, roleHistory };
      }),
    }));
  };

  const changeRole = (member: Member, role: Role) => {
    if (role === member.role) return;
    const roleLimit: Partial<Record<Role, number>> = { 길드장: 1, 부길드장: 2, 정예: 3 };
    if (roleLimit[role] !== undefined && roleCounts[role] >= roleLimit[role]!) {
      window.alert(`${role} 직위는 최대 ${roleLimit[role]}명까지 지정할 수 있어요.`);
      return;
    }
    updateMember(member.id, { role });
  };

  const addMember = useCallback(() => {
    const member: Member = {
      id: `member-${crypto.randomUUID()}`,
      name: "새 길드원",
      role: "길드원",
      addedAt: new Date().toISOString(),
      leftAt: null,
      defenseSet: false,
      defenseUpdatedAt: null,
    };
    setSearch("");
    setMemberRoleFilter(null);
    setEditingMemberId(member.id);
    setData((current) => ({ ...current, members: [...current.members, member] }));
    setRosterUndo((current) => [...current, { kind: "added" as const, memberId: member.id, label: `${member.name} 추가 취소` }].slice(-20));
  }, []);

  const markLeft = (member: Member) => {
    if (member.role === "길드장") return;
    if (!window.confirm(`${member.name}님을 탈퇴 처리할까요? 기존 기록은 보관됩니다.`)) return;
    const leftAt = gameDate;
    setRosterUndo((current) => [...current, { kind: "status" as const, memberId: member.id, previousLeftAt: member.leftAt, label: `${member.name} 탈퇴 처리 취소` }].slice(-20));
    updateMember(member.id, { leftAt });
  };

  const restoreMember = (member: Member) => {
    setRosterUndo((current) => [...current, { kind: "status" as const, memberId: member.id, previousLeftAt: member.leftAt, label: `${member.name} 복귀 취소` }].slice(-20));
    updateMember(member.id, { leftAt: null });
  };

  const deleteMember = (member: Member) => {
    const relatedRecords = data.records.filter((entry) => entry.memberId === member.id);
    const recordMessage = relatedRecords.length ? ` 관련 기록 ${relatedRecords.length}건도 함께 삭제됩니다.` : "";
    if (!window.confirm(`${member.name}님을 명단에서 삭제할까요?${recordMessage} 방금 삭제한 항목은 되돌리기 버튼으로 복구할 수 있습니다.`)) return;
    setRosterUndo((current) => [...current, { kind: "removed" as const, member, records: relatedRecords, label: `${member.name} 삭제 취소` }].slice(-20));
    setData((current) => ({
      ...current,
      members: current.members.filter((item) => item.id !== member.id),
      records: current.records.filter((entry) => entry.memberId !== member.id),
    }));
  };

  const undoRosterChange = () => {
    const action = rosterUndo[rosterUndo.length - 1];
    if (!action) return;
    setData((current) => {
      if (action.kind === "added") {
        return {
          ...current,
          members: current.members.filter((member) => member.id !== action.memberId),
          records: current.records.filter((entry) => entry.memberId !== action.memberId),
        };
      }
      if (action.kind === "status") {
        return {
          ...current,
          members: current.members.map((member) => member.id === action.memberId ? { ...member, leftAt: action.previousLeftAt } : member),
        };
      }
      const existingRecordKeys = new Set(current.records.map((entry) => `${entry.content}:${entry.date}:${entry.memberId}`));
      return {
        ...current,
        members: current.members.some((member) => member.id === action.member.id)
          ? current.members
          : [...current.members, action.member],
        records: [...current.records, ...action.records.filter((entry) => !existingRecordKeys.has(`${entry.content}:${entry.date}:${entry.memberId}`))],
      };
    });
    setRosterUndo((current) => current.slice(0, -1));
    setEditingMemberId(null);
  };

  useEffect(() => {
    if (activePage !== "members" || !ready) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "n" || event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
      const target = event.target as HTMLElement | null;
      if (target?.isContentEditable || target?.closest("input, textarea, select, [contenteditable='true']")) return;
      event.preventDefault();
      addMember();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activePage, ready, addMember]);

  useEffect(() => {
    if (!editingMemberId) return;
    const frame = window.requestAnimationFrame(() => {
      memberNameInput.current?.focus();
      memberNameInput.current?.select();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [editingMemberId]);

  const updateDefense = (member: Member, defenseSet: boolean) => {
    updateMember(member.id, {
      defenseSet,
      defenseUpdatedAt: new Date().toISOString(),
    });
  };

  const exportData = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `세나리-길드관리-시즌${data.season.number}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const importData = async (file?: File) => {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as GuildData;
      if (!Array.isArray(parsed.members) || !Array.isArray(parsed.records) || !parsed.season) {
        throw new Error("invalid backup");
      }
      setData(normalizeGuildData(parsed));
      setRosterUndo([]);
      setEditingMemberId(null);
    } catch {
      window.alert("백업 파일을 읽지 못했어요. 길드 관리에서 내보낸 JSON 파일인지 확인해 주세요.");
    }
  };

  const createNextSeason = () => {
    const nextNumber = data.season.number + 1;
    const nextStartDate = new Date(`${data.season.start}T12:00:00`);
    nextStartDate.setDate(nextStartDate.getDate() + 49);
    const nextEndDate = new Date(nextStartDate);
    nextEndDate.setDate(nextEndDate.getDate() + 41);
    const toIso = (date: Date) => date.toISOString().slice(0, 10);
    setData((current) => ({
      ...current,
      season: {
        id: `season-${nextNumber}`,
        number: nextNumber,
        start: toIso(nextStartDate),
        end: toIso(nextEndDate),
      },
    }));
  };

  const filteredMembers = sortedRosterMembers.filter((member) =>
    `${member.name} ${member.role}`.toLowerCase().includes(search.toLowerCase()) &&
    (!memberRoleFilter || member.role === memberRoleFilter),
  );



  return (
    <div className="gm-root rounded-2xl overflow-hidden border border-slate-200 shadow-sm">
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand-lockup">
          <div className="brand-mark"><ShieldCheck size={20} strokeWidth={2.5} /></div>
          <div>
            <p className="brand-title">SENARI</p>
            <p className="brand-subtitle">GUILD OFFICE</p>
          </div>
        </div>

        <div className="guild-identity">
          <div className="guild-emblem">S</div>
          <div className="guild-name-wrap"><strong>세나리</strong><span>길드 운영실</span></div>
        </div>

        <p className="nav-caption">관리 메뉴</p>
        <nav className="main-nav" aria-label="주요 메뉴">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
            <button key={id} className={`nav-link ${activePage === id ? "active" : ""}`} onClick={() => setActivePage(id)}>
              <Icon size={18} strokeWidth={1.9} />
              <span>{label}</span>
              {id === "records" && <span className="nav-indicator" />}
            </button>
          ))}
        </nav>

        <div className="sidebar-spacer" />
        <div className="season-mini-card">
          <div className="season-mini-top"><span className="live-dot" /> 시즌 {data.season.number} <span>운영 중</span></div>
          <strong>{dateLabel(data.season.start)} — {dateLabel(data.season.end)}</strong>
          <div className="mini-progress"><span style={{ width: `${seasonProgress}%` }} /></div>
        </div>
        <button className="profile-button" onClick={exportData} title="길드 데이터 백업 내보내기">
          <div className="profile-avatar"><Crown size={16} /></div>
          <div className="profile-copy"><strong>길드장</strong><span>데이터 백업</span></div>
          <ArrowDownToLine size={16} className="muted" />
        </button>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <div className="breadcrumb"><span>세나리</span><span className="crumb-divider">/</span><strong>{NAV_ITEMS.find((item) => item.id === activePage)?.label}</strong></div>
          <div className="topbar-actions">
            <div className="season-indicator"><span className="season-indicator-dot" /> 시즌 {data.season.number}</div>
            <span className="topbar-divider" />
            <div className="topbar-date"><CalendarDays size={15} /> {new Intl.DateTimeFormat("ko-KR", { month: "long", day: "numeric", weekday: "short" }).format(today)}</div>
            <span className={`sync-pill ${syncStatus}`}><span />{syncStatus === "loading" ? "불러오는 중" : syncStatus === "saving" ? "저장 중" : syncStatus === "synced" ? "로컬 DB 저장됨" : "기기 임시 저장"}</span>
          </div>
        </header>

        <div className="content-wrap">
          {syncStatus === "offline" && <div className="sync-warning"><span className="warning-mark">!</span><span>로컬 DB에 연결되지 않아 현재 브라우저에 임시 저장 중입니다. 서버 재실행 후 이 페이지를 새로고침하면 DB에 저장됩니다.</span></div>}
          {activePage === "overview" && (
            <>
              <div className="page-heading heading-row">
                <div>
                  <p className="eyebrow">GUILD COMMAND CENTER <span>·</span> SEASON {data.season.number}</p>
                  <h1>길드 운영 현황</h1>
                  <p className="heading-description">이번 시즌의 참여와 성과를 한눈에 확인하세요.</p>
                </div>
                <button className="primary-button" onClick={() => setActivePage("records")}><Plus size={17} /> 참여 기록 열기</button>
              </div>

              <section className="season-banner">
                <div className="banner-orbit orbit-one" /><div className="banner-orbit orbit-two" />
                <div className="banner-content">
                  <div className="banner-kicker"><span className="banner-star">✦</span> CURRENT SEASON <span className="banner-status">{seasonStatus}</span></div>
                  <h2>시즌 {data.season.number}<span className="banner-dash">/</span> 길드의 기록을 쌓아가요</h2>
                  <p>{dateLabel(data.season.start)}부터 {dateLabel(data.season.end)}까지 · 길드전 전투 18회</p>
                  <div className="banner-meta"><span><CalendarDays size={15} /> {data.season.start.replaceAll("-", ".")} — {data.season.end.replaceAll("-", ".")}</span><i /><span><Users size={15} /> 현재 {activeMembers.length}명 활동 중</span></div>
                </div>
                <div className="banner-medallion"><div><Swords size={26} /><span>XI</span></div><small>GUILD WAR</small></div>
              </section>

              <section className="stats-grid">
                <StatCard icon={<Users size={17} />} label="활동 길드원" value={`${activeMembers.length}`} suffix="명" detail={`길드장 ${roleCounts["길드장"]} · 부길드장 ${roleCounts["부길드장"]} · 정예 ${roleCounts["정예"]}`} tone="blue" />
                <StatCard icon={<Activity size={17} />} label="시즌 기록" value={`${inSeason.length}`} suffix="건" detail={`공성전 ${siegeCount} · 강림원정대 ${raidCount} · 길드전 ${warRecords.length}`} tone="violet" />
                <StatCard icon={<ShieldCheck size={17} />} label="방어성 설정" value={`${defenseSetCount}`} suffix={`/ ${activeMembers.length}`} detail={`${activeMembers.length - defenseSetCount}명 설정 확인 필요`} tone="amber" />
                <StatCard icon={<Swords size={17} />} label="길드전 전투 기록" value={`${warBattles}`} suffix="/ 18" detail="시즌 전투일별 기록 현황" tone="green" />
              </section>

              <div className="dashboard-grid">
                <section className="panel activity-panel">
                  <div className="panel-heading"><div><p className="section-kicker">SEASON TRACKER</p><h3>콘텐츠별 기록 현황</h3></div><button className="text-button" onClick={() => setActivePage("records")}>기록 관리 <ArrowUpRight size={14} /></button></div>
                  <div className="content-trackers">
                    <TrackerRow icon={<Swords size={17} />} iconClass="tracker-blue" title="요일별 공성전" subtitle="참여한 날짜만 체크" count={siegeCount} unit="건" percent={Math.min(100, Math.round((siegeCount / (activeMembers.length * 42)) * 100))} />
                    <TrackerRow icon={<Activity size={17} />} iconClass="tracker-purple" title="강림원정대" subtitle="공격한 경우 2주에 한 번 참여 기록" count={raidCount} unit="건" percent={Math.min(100, Math.round((raidCount / (activeMembers.length * 3)) * 100))} />
                    <TrackerRow icon={<ShieldCheck size={17} />} iconClass="tracker-amber" title="길드전 전투" subtitle="토 · 월 · 수 · 총 18회" count={warBattles} unit="일" percent={Math.round((warBattles / 18) * 100)} />
                  </div>
                  <div className="panel-footer-note"><span className="note-mark">i</span> 공성전·강림은 참여한 경우에만 기록하며, 길드전 참여는 공격 횟수로 계산합니다.</div>
                </section>

                <section className="panel quick-panel">
                  <div className="panel-heading"><div><p className="section-kicker">NEXT UP</p><h3>시즌 일정</h3></div><CalendarDays size={18} className="muted" /></div>
                  <div className="next-event-card">
                    <div className="event-date-tile"><b>12</b><span>11월</span></div>
                    <div className="next-event-copy"><span className="event-type-tag">시즌 11 시작</span><strong>길드전 시즌 시작</strong><small>목요일 · 휴전일</small></div>
                    <span className="event-countdown">{daysUntil === 0 ? "오늘" : `${daysUntil}일 후`}</span>
                  </div>
                  <div className="mini-schedule">
                    <div><span className="schedule-dot prep" /> 준비일 <small>금 · 일 · 화</small></div>
                    <div><span className="schedule-dot battle" /> 전투일 <small>토 · 월 · 수</small></div>
                  </div>
                  <button className="outline-button full-button" onClick={() => setActivePage("records")}>콘텐츠 보드에서 방어 상태 확인 <ArrowUpRight size={15} /></button>
                </section>
              </div>

              <div className="page-bottom-note"><CircleHelp size={14} /> 모든 데이터는 이 PC의 로컬 DB에 저장돼요. 정기적으로 백업 파일을 내려받아 주세요.</div>
            </>
          )}

          {activePage === "members" && (
            <>
              <div className="page-heading heading-row">
                <div><p className="eyebrow">ROSTER MANAGEMENT</p><h1>길드원 관리</h1><p className="heading-description">추가, 탈퇴, 삭제와 추가일을 관리하세요. <kbd className="shortcut-key">N</kbd>을 누르면 이름을 바로 입력할 수 있어요.</p></div>
                <div className="heading-actions">
                  <button className="outline-button undo-roster-button" onClick={undoRosterChange} disabled={!rosterUndo.length} title={rosterUndo.at(-1)?.label ?? "되돌릴 길드원 변경이 없습니다."}><Undo2 size={16} /><span>되돌리기</span>{rosterUndo.length > 0 && <small>{rosterUndo.at(-1)?.label}</small>}</button>
                  <button className="primary-button" onClick={addMember}><Plus size={16} /> 직접 추가 <kbd className="button-shortcut">N</kbd></button>
                </div>
              </div>
              <section className="roster-summary-grid">
                {(["길드장", "부길드장", "정예", "길드원"] as Role[]).map((role) => <button className={`roster-summary-card ${memberRoleFilter === role ? "selected" : ""}`} key={role} aria-pressed={memberRoleFilter === role} onClick={() => setMemberRoleFilter((current) => current === role ? null : role)}><span className={`role-dot ${roleClass(role)}`} /><span>{role}</span><strong>{roleCounts[role]}</strong></button>)}
              </section>
              <section className="panel roster-panel">
                <div className="panel-heading roster-heading"><div><p className="section-kicker">ACTIVE ROSTER</p><h3>활동 길드원 <span className="heading-count">{activeMembers.length}</span></h3></div><label className="search-field"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="이름 또는 직위 검색" /></label></div>
                <div className="table-scroll"><table className="data-table member-table"><thead><tr>
                  <SortableHeader<RosterSortKey> label="길드원" column="name" sort={rosterSort} onSortChange={setRosterSort} />
                  <SortableHeader<RosterSortKey> label="직위" column="role" sort={rosterSort} onSortChange={setRosterSort} />
                  <SortableHeader<RosterSortKey> label="추가일 · 한국시간" column="addedAt" sort={rosterSort} onSortChange={setRosterSort} />
                  <SortableHeader<RosterSortKey> label="시즌 참여도" column="score" sort={rosterSort} onSortChange={setRosterSort} />
                  <SortableHeader<RosterSortKey> label="시즌 성적" column="performance" sort={rosterSort} onSortChange={setRosterSort} />
                  <SortableHeader<RosterSortKey> label="방어성" column="defenseSet" sort={rosterSort} onSortChange={setRosterSort} />
                  <SortableHeader<RosterSortKey> label="시즌 기록" column="records" sort={rosterSort} onSortChange={setRosterSort} defaultDirection="desc" />
                  <th><span className="sr-only">관리</span></th>
                </tr></thead><tbody>
                  {filteredMembers.map((member) => {
                    const memberRecordCount = seasonRecordCounts.get(member.id) ?? 0;
                    const seasonScore = seasonStatsByMember.get(member.id)?.score;
                    const seasonPerformance = seasonStatsByMember.get(member.id)?.performance;
                    return <tr key={member.id}>
                      <td><div className="member-cell"><MemberAvatar name={member.name} role={member.role} /><input ref={editingMemberId === member.id ? memberNameInput : undefined} className="member-name-input" value={member.name} onChange={(event) => updateMember(member.id, { name: event.target.value })} onKeyDown={(event) => { if (editingMemberId === member.id && event.key === "Enter") { event.preventDefault(); setEditingMemberId(null); event.currentTarget.blur(); } }} onBlur={() => setEditingMemberId((current) => current === member.id ? null : current)} aria-label="길드원 이름" /></div></td>
                      <td><select className={`role-select ${roleClass(member.role)}`} value={member.role} onChange={(event) => changeRole(member, event.target.value as Role)}>{(["길드장", "부길드장", "정예", "길드원"] as Role[]).map((role) => <option key={role}>{role}</option>)}</select></td>
                      <td><AddedAtEditor memberName={member.name} addedAt={member.addedAt} onCommit={(addedAt) => updateMember(member.id, { addedAt })} /></td>
                      <td><strong className="member-season-score">{seasonScore === null || seasonScore === undefined ? "—" : `${seasonScore.toFixed(1)}점`}</strong></td>
                      <td><strong className="member-season-score">{seasonPerformance === null || seasonPerformance === undefined ? "—" : `${seasonPerformance.toFixed(1)}점`}</strong></td>
                      <td><button type="button" className={`status-chip status-chip-button ${member.defenseSet ? "status-good" : "status-pending"}`} aria-pressed={member.defenseSet} onClick={() => updateDefense(member, !member.defenseSet)} title="방어성 설정 상태 전환"><span />{member.defenseSet ? "설정 완료" : "미설정"}</button></td>
                      <td><strong className="record-count">{memberRecordCount}</strong><span className="muted-cell"> 건</span></td>
                      <td><div className="member-actions"><button className="leave-button" onClick={() => markLeft(member)} disabled={member.role === "길드장"} title="탈퇴 처리"><UserMinus size={14} /><span>탈퇴</span></button><button className="delete-button" onClick={() => deleteMember(member)} title="길드원과 기록 삭제"><Trash2 size={14} /><span>삭제</span></button></div></td>
                    </tr>;
                  })}
                </tbody></table></div>
                <div className="table-footnote">이름·직위·추가일 변경은 자동 저장됩니다. 추가일은 한국시간과 초 단위로 표시하며 수정할 수 있어요. 탈퇴는 기록을 보존하고, 삭제는 명단과 기록을 함께 지워요.</div>
              </section>
              {data.members.some((member) => member.leftAt) && <section className="panel departed-panel"><div className="panel-heading"><div><p className="section-kicker">HISTORY</p><h3>이전 길드원</h3></div><span className="history-count">{data.members.filter((member) => member.leftAt).length}명</span></div><div className="departed-list">{data.members.filter((member) => member.leftAt).map((member) => <div className="departed-row" key={member.id}><MemberAvatar name={member.name} role={member.role} /><strong>{member.name}</strong><span>{member.role}</span><small>{member.leftAt} 탈퇴</small><div className="member-actions"><button className="restore-button" onClick={() => restoreMember(member)}>복귀</button><button className="delete-button" onClick={() => deleteMember(member)} title="이전 길드원 내역 삭제"><Trash2 size={14} /><span>삭제</span></button></div></div>)}</div></section>}
            </>
          )}

          {activePage === "records" && <ParticipationBoard members={activeMembers} records={data.records} season={data.season} gameDate={gameDate} warTier={data.warTier} syncStatus={syncStatus} onWarTierChange={(warTier) => setData((current) => ({ ...current, warTier }))} onUpdateEntry={updateEntry} onUpdateWarStats={updateWarStats} />}

          {activePage === "statistics" && <SeasonStatisticsPage stats={sortedSeasonStats} season={data.season} statisticsThrough={statisticsThrough} syncStatus={syncStatus} sort={statisticsSort} onSortChange={setStatisticsSort} />}

          {activePage === "settings" && (
            <>
              <div className="page-heading heading-row"><div><p className="eyebrow">SEASON CONFIGURATION</p><h1>시즌 · 백업</h1><p className="heading-description">시즌 기간과 로컬 데이터를 관리하세요.</p></div><button className="outline-button" onClick={createNextSeason}><Plus size={16} /> 다음 시즌 만들기</button></div>
              <section className="panel season-settings-panel"><div className="panel-heading"><div><p className="section-kicker">ACTIVE SEASON</p><h3>시즌 {data.season.number} 기간</h3></div><span className={`season-state ${seasonStatus === "시즌 진행 중" ? "state-live" : ""}`}><span />{seasonStatus}</span></div><div className="season-date-grid"><label><span>시작일</span><input type="date" value={data.season.start} onChange={(event) => setData((current) => ({ ...current, season: { ...current.season, start: event.target.value } }))} /></label><div className="date-range-arrow">→</div><label><span>종료일</span><input type="date" value={data.season.end} onChange={(event) => setData((current) => ({ ...current, season: { ...current.season, end: event.target.value } }))} /></label></div><div className="season-note"><span className="note-mark">i</span> 시즌 11은 6주 진행, 길드전 전투일은 18회입니다. 다음 1주 휴식 기간은 시즌 종료 후 이어집니다.</div></section>
              <section className="panel data-tools-panel"><div className="panel-heading"><div><p className="section-kicker">DATA & BACKUP</p><h3>데이터 백업 및 복원</h3><p className="panel-subtitle">기록은 이 컴퓨터의 로컬 DB에 저장됩니다. 다른 컴퓨터로 옮길 때 JSON 백업을 사용하세요.</p></div><div className="backup-icon"><ArrowDownToLine size={18} /></div></div><div className="backup-actions"><button className="outline-button" onClick={exportData}><ArrowDownToLine size={16} /> JSON 백업 다운로드</button><button className="outline-button" onClick={() => fileInput.current?.click()}><ArrowUpRight size={16} /> 백업 파일 불러오기</button><input ref={fileInput} type="file" accept="application/json,.json" className="hidden-input" onChange={(event) => { void importData(event.target.files?.[0]); event.currentTarget.value = ""; }} /></div></section>
            </>
          )}
        </div>

        <footer className="app-footer"><span>© 2026 SENARI GUILD OFFICE</span><span>시즌 {data.season.number} · {syncStatus === "synced" ? "로컬 DB 저장" : "기기 임시 저장"} <span className="footer-dot" /></span></footer>
      </section>
    </main>
    </div>
  );
}

type BoardFilter = "all" | ContentType | "today" | "yesterday";

function shiftDate(dateKey: string, days: number) {
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function cycleStartFor(dateKey: string) {
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  const anchor = new Date(`${RAID_CYCLE_START}T00:00:00.000Z`);
  const dayOffset = Math.floor((date.getTime() - anchor.getTime()) / 86400000);
  return shiftDate(RAID_CYCLE_START, Math.floor(dayOffset / 14) * 14);
}

function warPhase(dateKey: string, season: Season): "prep" | "battle" | null {
  if (dateKey < season.start || dateKey > season.end) return null;
  const weekday = new Date(`${dateKey}T12:00:00`).getDay();
  if ([5, 0, 2].includes(weekday)) return "prep";
  if ([6, 1, 3].includes(weekday)) return "battle";
  return null;
}

function seasonStatsForMembers(members: Member[], records: RecordEntry[], season: Season, gameDate: string, _warTier: "major" | "minor"): MemberSeasonStats[] {
  const rangeEnd = gameDate < season.end ? gameDate : season.end;
  const rate = (participated: number, opportunities: number): ParticipationRate => ({
    participated,
    opportunities,
    rate: opportunities ? participated / opportunities : null,
  });

  const calculated = members.map((member) => {
    const memberStart = seoulDateKey(member.addedAt) > season.start ? seoulDateKey(member.addedAt) : season.start;
    const hasSeasonDays = memberStart <= rangeEnd;
    const siegeOpportunities = hasSeasonDays
      ? Math.floor((Date.parse(`${rangeEnd}T00:00:00Z`) - Date.parse(`${memberStart}T00:00:00Z`)) / 86400000) + 1
      : 0;
    const siegeParticipated = records.filter((entry) => entry.memberId === member.id && entry.content === "siege" && entry.attendance === "참여" && entry.date >= memberStart && entry.date <= rangeEnd).length;

    let raidOpportunities = 0;
    let raidParticipated = 0;
    if (hasSeasonDays) {
      for (let cycleDate = cycleStartFor(memberStart); cycleDate <= rangeEnd; cycleDate = shiftDate(cycleDate, 14)) {
        if (shiftDate(cycleDate, 13) < season.start) continue;
        raidOpportunities += 1;
        if (getEntry(records, "raid", cycleDate, member.id)?.attendance === "참여") raidParticipated += 1;
      }
    }

    const warOpportunitiesByCycle = new Map<string, number>();
    if (hasSeasonDays) {
      for (let date = memberStart; date <= rangeEnd; date = shiftDate(date, 1)) {
        if (warPhase(date, season) === "battle") {
          const cycleDate = cycleStartFor(date);
          warOpportunitiesByCycle.set(cycleDate, (warOpportunitiesByCycle.get(cycleDate) ?? 0) + 3);
        }
      }
    }
    const warAttacksByCycle = new Map<string, number>();
    let warPerformancePoints = 0;
    for (const entry of records) {
      if (entry.memberId !== member.id || entry.content !== "war" || entry.date < memberStart || entry.date > rangeEnd || warPhase(entry.date, season) !== "battle") continue;
      const cycleDate = cycleStartFor(entry.date);
      const results = entry.attacks.filter((result) => result === "승" || result === "패");
      warPerformancePoints += 2 * results.filter((result) => result === "승").length + results.filter((result) => result === "패").length + Math.max(0, entry.defenseHolds);
      warAttacksByCycle.set(cycleDate, (warAttacksByCycle.get(cycleDate) ?? 0) + Math.max(0, entry.attackCount));
    }
    const warOpportunities = [...warOpportunitiesByCycle.values()].reduce((sum, value) => sum + value, 0);
    const warParticipated = [...warOpportunitiesByCycle].reduce((sum, [cycleDate, opportunities]) => sum + Math.min(opportunities, warAttacksByCycle.get(cycleDate) ?? 0), 0);
    const siege = rate(siegeParticipated, siegeOpportunities);
    const raid = rate(raidParticipated, raidOpportunities);
    const war = rate(warParticipated, warOpportunities);
    const availableRates = [siege.rate, raid.rate, war.rate].filter((value): value is number => value !== null);
    const score = availableRates.length ? availableRates.reduce((sum, value) => sum + value, 0) / availableRates.length * 100 : null;
    return { member, siege, raid, war, score, warPerformancePoints };
  });
  const maxWarPoints = Math.max(0, ...calculated.map((item) => item.warPerformancePoints));
  const rawScores = calculated.map((item) => {
    const warPerformance = item.war.opportunities ? (maxWarPoints ? item.warPerformancePoints / maxWarPoints : 0) : null;
    const rates = [item.siege.rate, item.raid.rate, warPerformance].filter((value): value is number => value !== null);
    return rates.length ? rates.reduce((sum, value) => sum + value, 0) / rates.length : null;
  });
  const maxScore = Math.max(0, ...rawScores.filter((value): value is number => value !== null));
  return calculated.map(({ warPerformancePoints: _points, ...item }, index) => ({
    ...item,
    performance: rawScores[index] === null ? null : maxScore ? rawScores[index]! / maxScore * 100 : 0,
  }));
}

function sortMemberSeasonStats(stats: MemberSeasonStats[], sort: SortState<StatisticsSortKey>): MemberSeasonStats[] {
  const roleOrder: Record<Role, number> = { 길드장: 0, 부길드장: 1, 정예: 2, 길드원: 3 };
  return [...stats].sort((left, right) => {
    const nameOrder = left.member.name.localeCompare(right.member.name, "ko");
    const direction = sort.direction === "asc" ? 1 : -1;
    let comparison = 0;
    if (sort.key === "name") comparison = left.member.name.localeCompare(right.member.name, "ko");
    if (sort.key === "role") comparison = roleOrder[left.member.role] - roleOrder[right.member.role];
    if (sort.key === "addedAt") comparison = Date.parse(left.member.addedAt) - Date.parse(right.member.addedAt);
    if (sort.key === "siege") comparison = compareNullableRates(left.siege.rate, right.siege.rate);
    if (sort.key === "raid") comparison = compareNullableRates(left.raid.rate, right.raid.rate);
    if (sort.key === "war") comparison = compareNullableRates(left.war.rate, right.war.rate);
    if (sort.key === "score") comparison = compareNullableRates(left.score, right.score);
    if (sort.key === "performance") comparison = compareNullableRates(left.performance, right.performance);
    if ((sort.key === "siege" && (left.siege.rate === null || right.siege.rate === null)) ||
      (sort.key === "raid" && (left.raid.rate === null || right.raid.rate === null)) ||
      (sort.key === "war" && (left.war.rate === null || right.war.rate === null)) ||
      (sort.key === "score" && (left.score === null || right.score === null)) ||
      (sort.key === "performance" && (left.performance === null || right.performance === null))) {
      return comparison || nameOrder;
    }
    return comparison * direction || nameOrder;
  });
}

function sortRosterMembers(
  members: Member[],
  statsByMember: Map<string, MemberSeasonStats>,
  recordCounts: Map<string, number>,
  sort: SortState<RosterSortKey>,
): Member[] {
  const roleOrder: Record<Role, number> = { 길드장: 0, 부길드장: 1, 정예: 2, 길드원: 3 };
  return [...members].sort((left, right) => {
    const nameOrder = left.name.localeCompare(right.name, "ko");
    const direction = sort.direction === "asc" ? 1 : -1;
    if (sort.key === "score" || sort.key === "performance") {
      const scoreLeft = statsByMember.get(left.id)?.[sort.key] ?? null;
      const scoreRight = statsByMember.get(right.id)?.[sort.key] ?? null;
      const comparison = compareNullableRates(scoreLeft, scoreRight);
      if (scoreLeft === null || scoreRight === null) return comparison || nameOrder;
      return comparison * direction || nameOrder;
    }
    let comparison = 0;
    if (sort.key === "name") comparison = nameOrder;
    if (sort.key === "role") comparison = roleOrder[left.role] - roleOrder[right.role];
    if (sort.key === "addedAt") comparison = Date.parse(left.addedAt) - Date.parse(right.addedAt);
    if (sort.key === "defenseSet") comparison = Number(left.defenseSet) - Number(right.defenseSet);
    if (sort.key === "records") comparison = (recordCounts.get(left.id) ?? 0) - (recordCounts.get(right.id) ?? 0);
    return comparison * direction || nameOrder;
  });
}

function compareNullableRates(left: number | null, right: number | null) {
  if (left === null) return right === null ? 0 : 1;
  if (right === null) return -1;
  return left - right;
}

function SortableHeader<Key extends string>({
  label,
  column,
  sort,
  onSortChange,
  defaultDirection = "asc",
}: {
  label: string;
  column: Key;
  sort: SortState<Key>;
  onSortChange: (sort: SortState<Key>) => void;
  defaultDirection?: SortDirection;
}) {
  const active = sort.key === column;
  return (
    <th aria-sort={active ? sort.direction === "asc" ? "ascending" : "descending" : "none"}>
      <button type="button" className={`sort-header-button ${active ? "is-active" : ""}`} onClick={() => onSortChange({ key: column, direction: active ? sort.direction === "asc" ? "desc" : "asc" : defaultDirection })}>
        <span>{label}</span><span className="sort-indicator" aria-hidden="true">{active ? sort.direction === "asc" ? "↑" : "↓" : "↕"}</span>
      </button>
    </th>
  );
}

function formatRate(rate: ParticipationRate) {
  if (rate.rate === null) return "—";
  return `${Math.round(rate.rate * 100)}%`;
}

function ParticipationBoard({
  members,
  records,
  season,
  gameDate,
  warTier,
  syncStatus,
  onWarTierChange,
  onUpdateEntry,
  onUpdateWarStats,
}: {
  members: Member[];
  records: RecordEntry[];
  season: Season;
  gameDate: string;
  warTier: "major" | "minor";
  syncStatus: "loading" | "synced" | "saving" | "offline";
  onWarTierChange: (warTier: "major" | "minor") => void;
  onUpdateEntry: (content: ContentType, date: string, memberId: string, changes: Partial<RecordEntry>) => void;
  onUpdateWarStats: (date: string, memberId: string, field: "wins" | "losses" | "defenseHolds", value: number) => void;
}) {
  const [periodStart, setPeriodStart] = useState(() => cycleStartFor(gameDate));
  const [filter, setFilter] = useState<BoardFilter>("all");
  const periodManuallySelected = useRef(false);
  const [paintPreview, setPaintPreview] = useState<Map<string, PaintAttendance>>(new Map());
  const paintGesture = useRef<PaintGesture | null>(null);
  const latestRecords = useRef(records);
  const updateEntryRef = useRef(onUpdateEntry);
  latestRecords.current = records;
  updateEntryRef.current = onUpdateEntry;
  useEffect(() => {
    if (!periodManuallySelected.current) setPeriodStart(cycleStartFor(gameDate));
  }, [gameDate]);
  useEffect(() => {
    const cancelPainting = () => {
      paintGesture.current = null;
      setPaintPreview(new Map());
    };
    const finishPainting = () => {
      const gesture = paintGesture.current;
      if (!gesture) return;
      for (const cell of gesture.cells.values()) {
        updateEntryRef.current(cell.content, cell.date, cell.memberId, { attendance: cell.attendance });
      }
      cancelPainting();
    };
    window.addEventListener("pointerup", finishPainting);
    window.addEventListener("pointercancel", cancelPainting);
    window.addEventListener("blur", cancelPainting);
    return () => {
      window.removeEventListener("pointerup", finishPainting);
      window.removeEventListener("pointercancel", cancelPainting);
      window.removeEventListener("blur", cancelPainting);
    };
  }, []);
  const dates = useMemo(() => Array.from({ length: 14 }, (_, index) => shiftDate(periodStart, index)), [periodStart]);
  const periodEnd = dates[13];
  const days = ["일", "월", "화", "수", "목", "금", "토"];
  const battleDates = dates.filter((date) => warPhase(date, season) === "battle");
  const maxAttacks = warTier === "major" ? 5 : 3;
  const dateRecords = records.filter((entry) => entry.date >= periodStart && entry.date <= periodEnd);
  const siegeMarked = dateRecords.filter((entry) => entry.content === "siege" && entry.attendance === "참여").length;
  const raidMarked = records.filter((entry) => entry.content === "raid" && entry.date === periodStart && entry.attendance === "참여").length;
  const warMarked = dateRecords.filter((entry) => entry.content === "war" && entry.attackCount > 0).length;
  const checklistSummaryFor = (date: string) => {
    const hasWar = warPhase(date, season) === "battle";
    const raidDate = cycleStartFor(date);
    let checked = 0;
    for (const member of members) {
      if (getEntry(records, "siege", date, member.id)?.attendance === "참여") checked += 1;
      if (getEntry(records, "raid", raidDate, member.id)?.attendance === "참여") checked += 1;
      if (hasWar && (getEntry(records, "war", date, member.id)?.attackCount ?? 0) > 0) checked += 1;
    }
    return { checked, total: members.length * (hasWar ? 3 : 2), hasWar };
  };
  const todayChecklist = checklistSummaryFor(gameDate);
  const yesterdayDate = shiftDate(gameDate, -1);
  const yesterdayChecklist = checklistSummaryFor(yesterdayDate);
  const isDailyFilter = filter === "today" || filter === "yesterday";
  const checklistDate = filter === "yesterday" ? yesterdayDate : gameDate;
  const checklistWar = filter === "yesterday" ? yesterdayChecklist.hasWar : todayChecklist.hasWar;

  const toggleParticipation = (content: "siege" | "raid", date: string, member: Member) => {
    const currentRecords = latestRecords.current;
    const entry = getEntry(currentRecords, content, date, member.id);
    const attendance = entry?.attendance === "참여" ? "미참" : "참여";
    const nextEntry: RecordEntry = entry
      ? { ...entry, attendance }
      : { content, date, memberId: member.id, attendance, attackCount: 0, attacks: ["미기록", "미기록", "미기록"], defenseHolds: 0 };
    latestRecords.current = entry
      ? currentRecords.map((item) => item.content === content && item.date === date && item.memberId === member.id ? nextEntry : item)
      : [...currentRecords, nextEntry];
    onUpdateEntry(content, date, member.id, { attendance });
  };

  const startPainting = (target: PaintTarget, resolve: PaintCellResolver, clientX: number, clientY: number) => {
    const existing = getEntry(latestRecords.current, target.content, target.date, target.memberId);
    const attendance: PaintAttendance = existing?.attendance === "참여" ? "미참" : "참여";
    const key = paintKey(target.content, target.date, target.memberId);
    const cell = { ...target, attendance };
    paintGesture.current = {
      start: target,
      startX: clientX,
      startY: clientY,
      axis: null,
      resolve,
      cells: new Map<string, PaintCellPreview>([[key, cell]]),
    };
    setPaintPreview(new Map<string, PaintAttendance>([[key, attendance]]));
  };

  const continuePainting = (target: PaintTarget, clientX: number, clientY: number) => {
    const gesture = paintGesture.current;
    if (!gesture) return;
    let axis = gesture.axis;
    if (!axis) {
      const rowDelta = target.row - gesture.start.row;
      const columnDelta = target.column - gesture.start.column;
      if (!rowDelta && !columnDelta) return;
      if (!rowDelta) axis = "horizontal";
      else if (!columnDelta) axis = "vertical";
      else axis = Math.abs(clientX - gesture.startX) >= Math.abs(clientY - gesture.startY) ? "horizontal" : "vertical";
      gesture.axis = axis;
    }

    const startIndex = axis === "horizontal" ? gesture.start.column : gesture.start.row;
    const endIndex = axis === "horizontal" ? target.column : target.row;
    const first = Math.min(startIndex, endIndex);
    const last = Math.max(startIndex, endIndex);
    const cells = new Map<string, PaintCellPreview>();
    for (let index = first; index <= last; index += 1) {
      const row = axis === "horizontal" ? gesture.start.row : index;
      const column = axis === "horizontal" ? index : gesture.start.column;
      const resolved = gesture.resolve(row, column);
      if (!resolved) continue;
      const existing = getEntry(latestRecords.current, resolved.content, resolved.date, resolved.memberId);
      const attendance: PaintAttendance = existing?.attendance === "참여" ? "미참" : "참여";
      cells.set(paintKey(resolved.content, resolved.date, resolved.memberId), { ...resolved, attendance });
    }
    gesture.cells = cells;
    setPaintPreview(new Map<string, PaintAttendance>([...cells].map(([key, cell]): [string, PaintAttendance] => [key, cell.attendance])));
  };

  const displayedAttendance = (content: "siege" | "raid", date: string, memberId: string, stored?: Attendance) =>
    paintPreview.get(paintKey(content, date, memberId)) ?? stored;

  const resolveSiegeCell: PaintCellResolver = (row, column) => {
    const member = members[row];
    const date = dates[column];
    return member && date ? { content: "siege", date, memberId: member.id, row, column } : null;
  };
  const resolveRaidCell: PaintCellResolver = (row, column) => {
    const member = members[row];
    return member && column === 0 ? { content: "raid", date: periodStart, memberId: member.id, row, column } : null;
  };

  const dateCellEvents = (member: Member, date: string) => {
    const row = members.findIndex((item) => item.id === member.id);
    const column = dates.indexOf(date);
    const siegeTarget = resolveSiegeCell(row, column);
    const items: React.ReactNode[] = [];
    if (filter === "all") {
      const raidEntry = getEntry(records, "raid", periodStart, member.id);
      items.push(
        <CalendarEventButton
          key="raid"
          label="강림"
          attendance={raidEntry?.attendance}
          kind="raid"
          editable={false}
          context={`${member.name} ${dateLabel(periodStart)} 2주 주기`}
          title={`강림원정대 ${dateLabel(periodStart)} — ${dateLabel(periodEnd)} 주기 전체 상태`}
          onClick={() => {}}
          onPointerDown={() => {}}
          onPointerEnter={() => {}}
        />,
      );
    }
    if (filter === "all" || filter === "siege") {
      const entry = getEntry(records, "siege", date, member.id);
      items.push(
        <CalendarEventButton
          key="siege"
          label="공성"
          attendance={displayedAttendance("siege", date, member.id, entry?.attendance)}
          kind="siege"
          editable={filter === "siege"}
          context={`${member.name} ${dateLabel(date)}`}
          onClick={() => toggleParticipation("siege", date, member)}
          onPointerDown={(clientX, clientY) => { if (siegeTarget) startPainting(siegeTarget, resolveSiegeCell, clientX, clientY); }}
          onPointerEnter={(clientX, clientY) => { if (siegeTarget) continuePainting(siegeTarget, clientX, clientY); }}
        />,
      );
    }
    const phase = warPhase(date, season);
    if (filter === "all") {
      if (phase === "battle") {
        const entry = getEntry(records, "war", date, member.id);
        const hasAttacks = (entry?.attackCount ?? 0) > 0;
        const hasDefense = (entry?.defenseHolds ?? 0) > 0;
        items.push(<span key="war-battle" aria-label={`${member.name} ${dateLabel(date)} 길드전 ${hasAttacks ? "공격 기록 있음" : hasDefense ? "수비 기록만 있음" : "기록 없음"}`} title={`${dateLabel(date)} 길드전`} className={`calendar-event war-battle readonly ${hasAttacks ? "event-recorded" : hasDefense ? "event-defense-only" : ""}`}><span className="event-short">길드전</span></span>);
      } else {
        items.push(<span key="war-empty" className="calendar-slot-empty" aria-hidden="true" />);
      }
    }
    return items.length ? <div className={`calendar-event-stack ${filter === "all" ? "overview-event-stack" : ""}`}>{items}</div> : null;
  };

  const changePeriod = (delta: number) => {
    periodManuallySelected.current = true;
    setPeriodStart((current) => shiftDate(current, delta * 14));
  };
  const selectPeriodDate = (date: string) => {
    periodManuallySelected.current = true;
    setPeriodStart(cycleStartFor(date));
  };
  const countFor = (entry: RecordEntry | undefined, result: "승" | "패") => entry?.attacks.filter((item) => item === result).length ?? 0;

  return (
    <>
      <div className="page-heading board-heading">
        <div><p className="eyebrow">TWO-WEEK CONTENT BOARD</p><h1>콘텐츠 참여 보드</h1><p className="heading-description">전체에서 현황을 보고, 콘텐츠 탭에서 클릭하거나 드래그해 기록하세요.</p></div>
        <span className={`saved-indicator ${syncStatus}`}><span />{syncStatus === "saving" ? "저장 중" : syncStatus === "synced" ? "로컬 저장됨" : syncStatus === "loading" ? "불러오는 중" : "기기 임시 저장"}</span>
      </div>

      <div className="board-toolbar">
        <div className="board-toolbar-date">
          {isDailyFilter ? (
            <div className="daily-date-heading"><CalendarDays size={17} /><span><strong>{dateLabel(checklistDate)}</strong><small>한국시간 오전 9시 기준 게임 날짜</small></span></div>
          ) : (
            <div className="period-navigation">
              <button className="period-arrow" onClick={() => changePeriod(-1)} aria-label="이전 2주"><ChevronLeft size={17} /></button>
              <div className="period-copy"><strong>{dateLabel(periodStart)} — {dateLabel(periodEnd)}</strong><span>2026년 11월 2일 기준 · 2주 단위 월요일 시작</span></div>
              <button className="period-arrow" onClick={() => changePeriod(1)} aria-label="다음 2주"><ChevronRight size={17} /></button>
              <label className="period-date-input"><CalendarDays size={15} /><input type="date" value={periodStart} onChange={(event) => { if (event.target.value) selectPeriodDate(event.target.value); }} /></label>
            </div>
          )}
        </div>
        <div className="board-toolbar-center">
          {(filter === "war" || (isDailyFilter && checklistWar)) ? (
            <label className="war-tier-picker"><span>길드 구분</span><select value={warTier} onChange={(event) => onWarTierChange(event.target.value as "major" | "minor")}><option value="major">메이저 · 최대 5</option><option value="minor">마이너 · 최대 3</option></select></label>
          ) : <span className="war-tier-placeholder" aria-hidden="true" />}
        </div>
        <div className="board-filter" role="tablist" aria-label="콘텐츠 필터">
          {([
            ["all", "전체", dateRecords.filter(isCountedRecord).length],
            ["siege", "공성전", siegeMarked],
            ["raid", "강림원정대", raidMarked],
            ["war", "길드전", warMarked],
            ["today", "오늘", `${todayChecklist.checked}/${todayChecklist.total}`],
            ["yesterday", "어제", `${yesterdayChecklist.checked}/${yesterdayChecklist.total}`],
          ] as [BoardFilter, string, string | number][]).map(([key, label, count]) => (
            <button key={key} role="tab" aria-selected={filter === key} className={filter === key ? "selected" : ""} onClick={() => setFilter(key)}>{label}<small>{count}</small></button>
          ))}
        </div>
      </div>

      <div className="board-notes">
        <span><span className="legend-dot siege-dot" />공성전</span>
        <span><span className="legend-dot raid-dot" />강림원정대 · 2주에 한 번</span>
        <span><span className="legend-dot war-dot" />길드전</span>
        <span className="no-score-note">{filter === "all" ? "전체 현황은 읽기 전용입니다." : "색이 채워진 칸은 기록이 있습니다."}</span>
      </div>

      <section className="panel calendar-panel">
        {isDailyFilter ? (
          <DailyChecklist
            viewTitle={filter === "today" ? "오늘" : "어제"}
            date={checklistDate}
            members={members}
            records={records}
            season={season}
            warTier={warTier}
            onToggleParticipation={toggleParticipation}
            onUpdateWarStats={onUpdateWarStats}
            paintPreview={paintPreview}
            onStartPaint={startPainting}
            onContinuePaint={continuePainting}
          />
        ) : (
        <div className="calendar-table-scroll" role="region" tabIndex={0} aria-label="콘텐츠 참여 표, 좌우로 스크롤할 수 있습니다">
          {filter === "war" ? (
            <table className="calendar-table war-calendar-table">
              <colgroup>
                <col style={{ width: 174 }} />
                {battleDates.map((date) => <Fragment key={date}><col style={{ width: 150 }} /><col style={{ width: 150 }} /><col style={{ width: 65 }} /></Fragment>)}
              </colgroup>
              <thead>
                <tr>
                  <th className="calendar-member-head" rowSpan={3}>길드원 <span>{members.length}명</span></th>
                  {battleDates.some((date) => date <= dates[6]) && <th className="week-group" colSpan={battleDates.filter((date) => date <= dates[6]).length * 3}>1주차 전투</th>}
                  {battleDates.some((date) => date > dates[6]) && <th className="week-group" colSpan={battleDates.filter((date) => date > dates[6]).length * 3}>2주차 전투</th>}
                </tr>
                <tr>{battleDates.map((date) => { const weekday = new Date(`${date}T12:00:00`).getDay(); return <th className="war-date-head" key={date} colSpan={3}><strong>{days[weekday]}</strong> {date.slice(5, 7)}/{date.slice(8)}</th>; })}</tr>
                <tr>{battleDates.map((date) => <Fragment key={date}><th className="war-subhead">승</th><th className="war-subhead">패</th><th className="war-subhead">방어</th></Fragment>)}</tr>
              </thead>
              <tbody>
                {members.map((member) => <tr key={member.id}>
                  <th className="calendar-member-cell"><span className="calendar-member-content"><MemberAvatar name={member.name} role={member.role} /><span><strong>{member.name}</strong><small>{member.role}</small></span></span></th>
                  {battleDates.map((date) => {
                    const entry = getEntry(records, "war", date, member.id);
                    const wins = Math.min(maxAttacks, countFor(entry, "승"));
                    const losses = Math.min(maxAttacks, countFor(entry, "패"));
                    const defense = entry?.defenseHolds ?? 0;
                    return <Fragment key={`${member.id}-${date}`}>
                      <td className="calendar-war-cell"><WarCountButtons label={`${member.name} ${date} 길드전 승리 횟수`} value={wins} other={losses} limit={maxAttacks} kind="wins" onChange={(value) => onUpdateWarStats(date, member.id, "wins", value)} /></td>
                      <td className="calendar-war-cell"><WarCountButtons label={`${member.name} ${date} 길드전 패배 횟수`} value={losses} other={wins} limit={maxAttacks} kind="losses" onChange={(value) => onUpdateWarStats(date, member.id, "losses", value)} /></td>
                      <td className="calendar-war-cell"><select aria-label={`${member.name} ${date} 길드전 방어 횟수`} className={`war-count-select defense ${defense > 0 ? "is-filled" : ""}`} value={defense} onChange={(event) => onUpdateWarStats(date, member.id, "defenseHolds", Number(event.target.value))}>{defense > 12 && <option value={defense}>{defense} (기존)</option>}{Array.from({ length: 13 }, (_, value) => <option key={value} value={value}>{value}</option>)}</select></td>
                    </Fragment>;
                  })}
                </tr>)}
              </tbody>
            </table>
          ) : filter === "raid" ? (
            <table className="calendar-table raid-calendar-table">
              <colgroup>
                <col style={{ width: 174 }} />
                {dates.map((date) => <col key={date} style={{ width: 84 }} />)}
              </colgroup>
              <thead>
                <tr>
                  <th className="calendar-member-head" rowSpan={2}>길드원 <span>{members.length}명</span></th>
                  <th className="week-group" colSpan={7}>1주차 <small>{dateLabel(dates[0])} — {dateLabel(dates[6])}</small></th>
                  <th className="week-group" colSpan={7}>2주차 <small>{dateLabel(dates[7])} — {dateLabel(dates[13])}</small></th>
                </tr>
                <tr>
                  {dates.map((date) => {
                    const weekday = new Date(`${date}T12:00:00`).getDay();
                    return <th className={`date-head ${weekday === 0 || weekday === 6 ? "weekend" : ""}`} key={date}><strong>{days[weekday]}</strong><span>{date.slice(5, 7)}/{date.slice(8)}</span></th>;
                  })}
                </tr>
              </thead>
              <tbody>
                {members.map((member, row) => {
                  const entry = getEntry(records, "raid", periodStart, member.id);
                  const target = resolveRaidCell(row, 0);
                  return <tr key={member.id}>
                    <th className="calendar-member-cell"><span className="calendar-member-content"><MemberAvatar name={member.name} role={member.role} /><span><strong>{member.name}</strong><small>{member.role}</small></span></span></th>
                    <td className="calendar-raid-period-cell" colSpan={14}>
                      <CalendarEventButton
                        label="강림"
                        attendance={displayedAttendance("raid", periodStart, member.id, entry?.attendance)}
                        kind="raid"
                        editable
                        context={`${member.name} ${dateLabel(periodStart)}`}
                        title={`${dateLabel(periodStart)} — ${dateLabel(periodEnd)} 강림원정대 참여 · 주기당 한 번`}
                        onClick={() => toggleParticipation("raid", periodStart, member)}
                        onPointerDown={(clientX, clientY) => { if (target) startPainting(target, resolveRaidCell, clientX, clientY); }}
                        onPointerEnter={(clientX, clientY) => { if (target) continuePainting(target, clientX, clientY); }}
                      />
                    </td>
                  </tr>;
                })}
              </tbody>
            </table>
          ) : (
            <table className="calendar-table">
              <colgroup>
                <col style={{ width: 174 }} />
                {dates.map((date) => <col key={date} style={{ width: 84 }} />)}
              </colgroup>
              <thead>
                <tr>
                  <th className="calendar-member-head" rowSpan={2}>길드원 <span>{members.length}명</span></th>
                  <th className="week-group" colSpan={7}>1주차 <small>{dateLabel(dates[0])} — {dateLabel(dates[6])}</small></th>
                  <th className="week-group" colSpan={7}>2주차 <small>{dateLabel(dates[7])} — {dateLabel(dates[13])}</small></th>
                </tr>
                <tr>
                  {dates.map((date) => {
                    const phase = warPhase(date, season);
                    const weekday = new Date(`${date}T12:00:00`).getDay();
                    return <th className={`date-head ${weekday === 0 || weekday === 6 ? "weekend" : ""}`} key={date}><strong>{days[weekday]}</strong><span>{date.slice(5, 7)}/{date.slice(8)}</span>{phase && <small className={phase === "battle" ? "battle-day-label" : "prep-day-label"}>{phase === "battle" ? "전투" : "준비"}</small>}</th>;
                  })}
                </tr>
              </thead>
              <tbody>
                {members.map((member) => <tr key={member.id}>
                  <th className="calendar-member-cell"><span className="calendar-member-content"><MemberAvatar name={member.name} role={member.role} /><span><strong>{member.name}</strong><small>{member.role}</small></span></span></th>
                  {dates.map((date) => <td key={`${member.id}-${date}`} className={`calendar-day-cell ${filter === "all" ? "overview-cell" : "editable-cell"}`}>{dateCellEvents(member, date)}</td>)}
                </tr>)}
              </tbody>
            </table>
          )}
        </div>
        )}
        <div className="calendar-footer">
          {filter === "all" && <><span>전체는 현황 전용입니다. 강림은 2주 주기 상태를 매일 맨 위 칸에 표시합니다.</span><span>공성은 가운데, 길드전은 아래 칸에 표시합니다.</span></>}
          {filter === "siege" && <><span>공성전: 누른 채 처음 움직인 행 또는 열을 따라 드래그하세요.</span><span>색 미리보기는 손을 떼면 확정됩니다.</span></>}
          {filter === "raid" && <><span>강림원정대: 칸을 누른 채 길드원 행을 따라 드래그하세요.</span><span>손을 떼면 확정되며, 주기당 한 번 기록합니다.</span></>}
          {filter === "war" && <><span>승 또는 패가 1 이상이면 참여이며, 둘 다 0이면 미참입니다.</span><span>방어는 별도로 0–12회 기록합니다.</span></>}
          {isDailyFilter && <><span>{filter === "today" ? "오늘" : "어제"}: 처음 움직인 행 또는 열 방향으로 드래그해 색칠하세요.</span><span>손을 떼면 확정됩니다. 강림은 2주 주기의 공통 기록입니다.</span></>}
        </div>
      </section>
    </>
  );
}

function AddedAtEditor({ memberName, addedAt, onCommit }: { memberName: string; addedAt: string; onCommit: (addedAt: string) => void }) {
  const [draft, setDraft] = useState(() => koreaDateTimeInput(addedAt));
  useEffect(() => setDraft(koreaDateTimeInput(addedAt)), [addedAt]);
  const commit = () => {
    if (!draft) {
      setDraft(koreaDateTimeInput(addedAt));
      return;
    }
    if (draft === koreaDateTimeInput(addedAt)) return;
    onCommit(koreaDateTimeToIso(draft));
  };
  return (
    <label className="added-at-field">
      <input type="datetime-local" step="1" value={draft} onChange={(event) => setDraft(event.target.value)} onBlur={commit} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); } }} aria-label={`${memberName} 추가일`} title={`${formatKoreaDateTime(addedAt)} 한국시간, 초 단위까지 수정`} />
      <small>{formatKoreaDateTime(addedAt)} KST</small>
    </label>
  );
}

function SeasonStatisticsPage({
  stats,
  season,
  statisticsThrough,
  syncStatus,
  sort,
  onSortChange,
}: {
  stats: MemberSeasonStats[];
  season: Season;
  statisticsThrough: string;
  syncStatus: "loading" | "synced" | "saving" | "offline";
  sort: SortState<StatisticsSortKey>;
  onSortChange: (sort: SortState<StatisticsSortKey>) => void;
}) {
  return (
    <>
      <div className="page-heading board-heading">
        <div><p className="eyebrow">SEASON {season.number} · PARTICIPATION</p><h1>시즌 내 통계</h1><p className="heading-description">{statisticsThrough < season.start ? "시즌 시작 전입니다." : `${dateLabel(season.start)}부터 ${dateLabel(statisticsThrough)}까지의 누적 참여 현황입니다.`} 추가일 이후의 시즌 일정만 집계합니다.</p></div>
        <span className={`saved-indicator ${syncStatus}`}><span />{syncStatus === "saving" ? "저장 중" : syncStatus === "synced" ? "로컬 저장됨" : syncStatus === "loading" ? "불러오는 중" : "기기 임시 저장"}</span>
      </div>
      <section className="panel season-statistics-panel">
        <div className="season-statistics">
          <div className="season-statistics-heading">
            <div><p className="section-kicker">CURRENT SEASON</p><h2>길드원별 성실도</h2><p>공성·강림·길드전 참여율과 가중 점수를 비교합니다. 열 제목을 누르면 해당 기준으로 정렬합니다.</p></div>
          </div>
          <div className="season-statistics-scroll" role="region" tabIndex={0} aria-label="현 시즌 길드원별 참여율과 점수 표, 좌우로 스크롤할 수 있습니다">
            <table className="season-statistics-table">
              <thead><tr>
                <th>순위</th>
                <SortableHeader<StatisticsSortKey> label="길드원" column="name" sort={sort} onSortChange={onSortChange} />
                <SortableHeader<StatisticsSortKey> label="직위" column="role" sort={sort} onSortChange={onSortChange} />
                <SortableHeader<StatisticsSortKey> label="추가일" column="addedAt" sort={sort} onSortChange={onSortChange} />
                <SortableHeader<StatisticsSortKey> label="공성전 참여율" column="siege" sort={sort} onSortChange={onSortChange} />
                <SortableHeader<StatisticsSortKey> label="강림 참여율" column="raid" sort={sort} onSortChange={onSortChange} />
                <SortableHeader<StatisticsSortKey> label="길드전 참여율" column="war" sort={sort} onSortChange={onSortChange} />
                <SortableHeader<StatisticsSortKey> label="참여 점수" column="score" sort={sort} onSortChange={onSortChange} />
                <SortableHeader<StatisticsSortKey> label="실적 점수" column="performance" sort={sort} onSortChange={onSortChange} />
              </tr></thead>
              <tbody>
                {stats.map((item, index) => (
                  <tr key={item.member.id}>
                    <td className="season-stat-rank">{index + 1}</td>
                    <th className="season-stat-member"><span className="calendar-member-content"><MemberAvatar name={item.member.name} role={item.member.role} /><span><strong>{item.member.name}</strong></span></span></th>
                    <td className="season-stat-role">{item.member.role}</td>
                    <td className="season-stat-added" title={`${formatKoreaDateTime(item.member.addedAt)} 한국시간`}>{formatKoreaDateTime(item.member.addedAt)}</td>
                    <td><RateCell rate={item.siege} /></td>
                    <td><RateCell rate={item.raid} /></td>
                    <td><RateCell rate={item.war} /></td>
                    <td className="season-stat-score">{item.score === null ? <span>—</span> : <><strong>{item.score.toFixed(1)}</strong><small>/ 100</small></>}</td>
                    <td className="season-stat-score">{item.performance === null ? <span>—</span> : <><strong>{item.performance.toFixed(1)}</strong><small>/ 100</small></>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {stats.length === 0 && <p className="season-statistics-empty">표시할 활동 길드원이 없습니다.</p>}
          </div>
          <p className="season-statistics-note">실적은 공성·강림 참여율과 길드전 실적을 같은 비중으로 합산한 뒤 최고점을 100점으로 환산합니다. 길드전 실적은 시즌 전체의 승리 × 2 + 패배 + 방어 횟수를 합산해 최고 기록과 비교합니다. 기록이 모두 0이면 해당 점수는 0점이며, 기회가 없는 항목은 평균에서 제외합니다.</p>
        </div>
      </section>
    </>
  );
}

function WarCountButtons({ label, value, other, limit, kind, onChange }: { label: string; value: number; other: number; limit: number; kind: "wins" | "losses"; onChange: (value: number) => void }) {
  return <div className={`war-count-buttons ${kind}`} role="group" aria-label={label}>
    {Array.from({ length: limit }, (_, index) => index + 1).map((count) => <button type="button" key={count} aria-label={`${label} ${count}`} aria-pressed={value === count} disabled={count !== value && count + other > limit} onClick={() => onChange(value === count ? 0 : count)}>{count}</button>)}
  </div>;
}

function RateCell({ rate }: { rate: ParticipationRate }) {
  return <span className="season-rate-cell"><strong>{formatRate(rate)}</strong><small>{rate.participated} / {rate.opportunities}회</small></span>;
}

function DailyChecklist({
  viewTitle,
  date,
  members,
  records,
  season,
  warTier,
  onToggleParticipation,
  onUpdateWarStats,
  paintPreview,
  onStartPaint,
  onContinuePaint,
}: {
  viewTitle: string;
  date: string;
  members: Member[];
  records: RecordEntry[];
  season: Season;
  warTier: "major" | "minor";
  onToggleParticipation: (content: "siege" | "raid", date: string, member: Member) => void;
  onUpdateWarStats: (date: string, memberId: string, field: "wins" | "losses" | "defenseHolds", value: number) => void;
  paintPreview: Map<string, PaintAttendance>;
  onStartPaint: (target: PaintTarget, resolve: PaintCellResolver, clientX: number, clientY: number) => void;
  onContinuePaint: (target: PaintTarget, clientX: number, clientY: number) => void;
}) {
  const hasWar = warPhase(date, season) === "battle";
  const raidDate = cycleStartFor(date);
  const raidEnd = shiftDate(raidDate, 13);
  const attackLimit = warTier === "major" ? 5 : 3;
  const defenseOptions = Array.from({ length: 13 }, (_, value) => value);
  const completed = members.reduce((count, member) => {
    const siege = getEntry(records, "siege", date, member.id)?.attendance === "참여";
    const raid = getEntry(records, "raid", raidDate, member.id)?.attendance === "참여";
    const war = (getEntry(records, "war", date, member.id)?.attackCount ?? 0) > 0;
    return count + Number(siege) + Number(raid) + (hasWar ? Number(war) : 0);
  }, 0);
  const total = members.length * (hasWar ? 3 : 2);

  const resolveChecklistCell: PaintCellResolver = (row, column) => {
    const member = members[row];
    if (!member || (column !== 0 && column !== 1)) return null;
    const content = column === 0 ? "siege" : "raid";
    return { content, date: content === "siege" ? date : raidDate, memberId: member.id, row, column };
  };

  const attendanceButton = (label: string, member: Member, content: "siege" | "raid", recordDate: string, attendance: Attendance | undefined, row: number, column: number) => {
    const target = resolveChecklistCell(row, column);
    const visibleAttendance = paintPreview.get(paintKey(content, recordDate, member.id)) ?? attendance;
    const checked = visibleAttendance === "참여";
    return (
      <button
        type="button"
        className={`checklist-toggle ${content} ${checked ? "is-checked" : ""}`}
        aria-label={`${member.name} ${label} ${dateLabel(date)} ${checked ? "기록 있음" : "기록 없음"}`}
        aria-pressed={checked}
        onClick={(event) => { if (event.detail === 0) onToggleParticipation(content, recordDate, member); }}
        onPointerDown={(event) => { if (event.button === 0 && target) { event.preventDefault(); onStartPaint(target, resolveChecklistCell, event.clientX, event.clientY); } }}
        onPointerEnter={(event) => { if (target) onContinuePaint(target, event.clientX, event.clientY); }}
      ><span aria-hidden="true">{checked ? "✓" : ""}</span></button>
    );
  };

  return (
    <div className="daily-checklist">
      <div className="daily-checklist-heading">
        <div>
          <p className="section-kicker">DAILY CHECKLIST</p>
          <h2>{viewTitle} 체크리스트</h2>
          <p>{dateLabel(date)} · 한국시간 오전 9시 기준</p>
        </div>
        <div className="checklist-progress"><strong>{completed}/{total}</strong><span>완료</span></div>
      </div>
      <div className="daily-checklist-table-scroll" role="region" tabIndex={0} aria-label={`${viewTitle} 체크리스트 표, 좌우로 스크롤할 수 있습니다`}>
        <table className={`daily-checklist-table ${hasWar ? "has-war" : ""}`}>
          <thead>
            <tr>
              <th rowSpan={hasWar ? 2 : 1}>길드원</th>
              <th rowSpan={hasWar ? 2 : 1}>공성</th>
              <th rowSpan={hasWar ? 2 : 1}>강림 <small>2주</small></th>
              {hasWar && <th colSpan={3}>길드전</th>}
            </tr>
            {hasWar && <tr><th>승</th><th>패</th><th>방어</th></tr>}
          </thead>
          <tbody>
            {members.map((member, row) => {
              const siege = getEntry(records, "siege", date, member.id);
              const raid = getEntry(records, "raid", raidDate, member.id);
              const war = getEntry(records, "war", date, member.id);
              const wins = Math.min(attackLimit, war?.attacks.filter((result) => result === "승").length ?? 0);
              const losses = Math.min(attackLimit, war?.attacks.filter((result) => result === "패").length ?? 0);
              const defense = war?.defenseHolds ?? 0;
              return (
                <tr key={member.id}>
                  <th className="daily-checklist-member"><span className="calendar-member-content"><span className={`member-avatar ${roleClass(member.role)}`}>{member.name.trim().slice(0, 1) || "?"}</span><span><strong>{member.name}</strong><small>{member.role}</small></span></span></th>
                  <td>{attendanceButton("공성", member, "siege", date, siege?.attendance, row, 0)}</td>
                  <td title={`강림 참여는 ${dateLabel(raidDate)} — ${dateLabel(raidEnd)} 주기에 한 번 기록합니다.`}>{attendanceButton("강림", member, "raid", raidDate, raid?.attendance, row, 1)}</td>
                  {hasWar && <>
                    <td><WarCountButtons label={`${member.name} ${dateLabel(date)} 길드전 승리 횟수`} value={wins} other={losses} limit={attackLimit} kind="wins" onChange={(value) => onUpdateWarStats(date, member.id, "wins", value)} /></td>
                    <td><WarCountButtons label={`${member.name} ${dateLabel(date)} 길드전 패배 횟수`} value={losses} other={wins} limit={attackLimit} kind="losses" onChange={(value) => onUpdateWarStats(date, member.id, "losses", value)} /></td>
                    <td><select aria-label={`${member.name} ${dateLabel(date)} 길드전 방어 횟수`} className={`war-count-select defense ${defense > 0 ? "is-filled" : ""}`} value={defense} onChange={(event) => onUpdateWarStats(date, member.id, "defenseHolds", Number(event.target.value))}>{defense > 12 && <option value={defense}>{defense}</option>}{defenseOptions.map((value) => <option key={value} value={value}>{value}</option>)}</select></td>
                  </>}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="daily-checklist-note">강림은 {dateLabel(raidDate)} — {dateLabel(raidEnd)} 주기의 공통 기록입니다.{hasWar ? " 길드전은 승·패·방어 횟수를 기록합니다." : " 이 날짜에는 길드전 전투 일정이 없습니다."}</p>
    </div>
  );
}

function CalendarEventButton({ label, attendance, kind, editable, context, onClick, onPointerDown, onPointerEnter, title }: { label: string; attendance?: Attendance; kind: "siege" | "raid"; editable: boolean; context?: string; onClick: () => void; onPointerDown: (clientX: number, clientY: number) => void; onPointerEnter: (clientX: number, clientY: number) => void; title?: string }) {
  const participated = attendance === "참여";
  const className = `calendar-event ${kind} ${participated ? "event-attended" : "event-absent"} ${editable ? "editable" : "readonly"}`;
  const content = <><span className="event-short">{label}</span><span className="event-fill" aria-hidden="true" /></>;
  const accessibleLabel = `${context ? `${context} ` : ""}${label} ${participated ? "기록 있음" : "기록 없음"}`;
  return editable
    ? <button className={className} title={title ?? accessibleLabel} aria-label={accessibleLabel} aria-pressed={participated} onClick={(event) => { if (event.detail === 0) onClick(); }} onPointerDown={(event) => { if (event.button === 0) { event.preventDefault(); onPointerDown(event.clientX, event.clientY); } }} onPointerEnter={(event) => onPointerEnter(event.clientX, event.clientY)}>{content}</button>
    : <span className={className} title={title ?? accessibleLabel} aria-label={accessibleLabel}>{content}</span>;
}

function StatCard({ icon, label, value, suffix, detail, tone, compact = false }: { icon: React.ReactNode; label: string; value: string; suffix: string; detail: string; tone: string; compact?: boolean }) {
  return <div className={`stat-card tone-${tone}`}><div className="stat-top"><span className="stat-icon">{icon}</span><span className="stat-label">{label}</span><ArrowUpRight size={14} className="stat-arrow" /></div><div className={`stat-value ${compact ? "stat-value-compact" : ""}`}>{value}<small>{suffix}</small></div><p className="stat-detail">{detail}</p></div>;
}

function TrackerRow({ icon, iconClass, title, subtitle, count, unit, percent }: { icon: React.ReactNode; iconClass: string; title: string; subtitle: string; count: number; unit: string; percent: number }) {
  return <div className="tracker-row"><span className={`tracker-icon ${iconClass}`}>{icon}</span><div className="tracker-main"><div className="tracker-title-line"><strong>{title}</strong><span>{count}<small> {unit}</small></span></div><p>{subtitle}</p><div className="tracker-progress"><span style={{ width: `${percent}%` }} /></div></div></div>;
}

function MemberAvatar({ name, role }: { name: string; role: Role }) {
  return <span className={`member-avatar ${roleClass(role)}`}>{name.trim().slice(0, 1) || "?"}</span>;
}

function EmptyState({ title, detail, action, onClick }: { title: string; detail: string; action: string; onClick: () => void }) {
  return <div className="empty-state"><div className="empty-icon"><Trophy size={21} /></div><strong>{title}</strong><p>{detail}</p><button className="outline-button" onClick={onClick}>{action} <ArrowUpRight size={14} /></button></div>;
}
