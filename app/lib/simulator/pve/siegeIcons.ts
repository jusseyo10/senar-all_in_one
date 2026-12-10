/**
 * 공성전 적군 쫄 전용 스킬 아이콘 (구글 드라이브 04_UI/02_Icon/SkillIcon_PC 의 Tex_Skill_301xxxx).
 * 진짜 영웅 스킬 아이콘이 아니라 공성전 쫄용 그림 (사용자 2026-12-10).
 *   301[요일 0=월..6=일][1=룩 / 2=챈슬러][01 기본 공격 / 02 스킬(투창·분쇄) / 04 패시브(공성 방패)]
 * 보스는 여기서 null → 같은 영웅의 6성 스킬 아이콘(이미 포털에 있음)을 이름으로 찾음 (사용자 2026-12-10: 보스는 대부분 6성 아이콘)
 */
import type { SiegeDay, SiegeEnemyDef, SiegeSkillDef } from "./siegeData";

const DAY_INDEX: Record<SiegeDay, number> = { mon: 0, tue: 1, wed: 2, thu: 3, fri: 4, sat: 5, sun: 6 };

const path = (id: string) => `/image/skills/siege/Tex_Skill_${id}.webp`;

/** 공성전 적군 스킬 하나의 아이콘 경로. 모르는 적군이면 null */
export function siegeSkillIconPath(day: SiegeDay, enemy: Pick<SiegeEnemyDef, "key" | "mainBoss">, skill: Pick<SiegeSkillDef, "slot">): string | null {
  if (enemy.mainBoss || enemy.key.endsWith("_boss")) return null;
  const kind = enemy.key.includes("rook") ? "1" : enemy.key.includes("chancellor") ? "2" : null;
  if (!kind) return null;
  // 쫄은 스킬이 하나뿐 (skill1 = 투창·분쇄)
  const no = skill.slot === "basic" ? "01" : skill.slot === "passive" ? "04" : "02";
  return path(`301${DAY_INDEX[day]}${kind}${no}`);
}
