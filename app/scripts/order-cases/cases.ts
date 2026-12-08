// 사용자가 인게임으로 확정한 순서 사례 모음. 각 사례 = 실제 DB 영웅으로 작은 전투를 만들고 행동 하나를 강제 실행 → 로그 순서 확인.
// 새 사례를 확정하면 여기에 한 줄씩 더한다. 실행: npm run sim:cases (app 폴더), 자세히: npm run sim:cases -- --verbose C07
import * as L from "./lib";
import { computeUnitCombatSnapshot } from "@/lib/simulator/formulas";
/* eslint-disable @typescript-eslint/no-explicit-any */

export interface Case {
  id: string;
  title: string;
  /** 누가 언제 확정했나 */
  source: string;
  /** 기대 순서 (사람이 읽는 글) */
  expect: string;
  run: () => { lines: L.Line[]; verdict: L.Verdict };
}

const noCrit = (s: L.Scene, u: any) =>
  s.ctx.addPermMod(u, { key: "case_nocrit", groupKey: "case_nocrit", label: "검사용 치명 0", stat: "crit_rate_pct", value: -500 });
const block = (s: L.Scene, u: any) =>
  s.ctx.addPermMod(u, { key: "case_blk", groupKey: "case_blk", label: "검사용 막기", stat: "block_rate_pct", value: 300 });
const tanky = (u: any) => { u.spec.maxHp = 9_999_999; u.hp = 9_999_999; };
/** 막기를 특정 공격 종류(reasonTag)에서만 일어나게 */
const blockOnlyOn = (s: L.Scene, tags: Array<string | undefined>) => {
  const orig = s.ctx.emitBlock;
  s.ctx.emitBlock = (t: any, c: any, tag: string | undefined, p: boolean) => (tags.includes(tag) ? orig(t, c, tag, p) : undefined);
};
const count = (ls: L.Line[], re: RegExp) => ls.filter((l) => re.test(l.text)).length;
const countIs = (ls: L.Line[], re: RegExp, n: number, name: string): L.Verdict => {
  const c = count(ls, re);
  return c === n ? { ok: true, trail: [`${name} ${c}번`], notes: [] } : { ok: false, trail: [], notes: [`${name} ${n}번이어야 하는데 ${c}번`] };
};

// ---------- 같은 장면을 여러 사례가 나눠 씀 ----------
const memo = new Map<string, L.Line[]>();
const once = (key: string, make: () => L.Line[]) => {
  if (!memo.has(key)) memo.set(key, make());
  return memo.get(key)!;
};

/** 윤건 2스로 파이·시노부·선란·여포·아리스 동시 처치 (전원 부활 보유) */
const multiKill = () =>
  once("multiKill", () => {
    const s = L.scene(["윤건", "카일", "루리", "에이스", "루디"], ["파이", "코쵸우 시노부", "선란", "여포", "아리스"], 7);
    L.stripSide(s, "enemy");
    const yg = s.U("ally", "윤건");
    L.boost(s, yg, 1500);
    for (const u of s.ctx.units.filter((u: any) => u.spec.side === "enemy")) u.hp = 1;
    s.U("enemy", "파이").awakeningGauge = 90;
    return L.castSkill(s, yg, "skill2");
  });

/** 윤건 기본 공격 두 번째 (모든 공격 2회 → 추가타) */
const yunBasic2 = (seed: number, killWith: "basic" | "extra") =>
  once(`yunBasic2-${seed}`, () => {
    const s = L.scene(["윤건", "파이", "여포"], ["아리스", "하연", "선란"], seed);
    L.stripSide(s, "enemy");
    const yg = s.U("ally", "윤건");
    L.basicTurn(s, yg);
    L.stripSide(s, "enemy");
    const ar = s.U("enemy", "아리스");
    ar.hp = 1;
    ar.awakeningGauge = 75;
    void killWith;
    return L.basicTurn(s, yg);
  });

export const CASES: Case[] = [
  {
    id: "C01",
    title: "윤건 평타(2회째)로 아리스 사망·부활",
    source: "사용자 2026-12-07 (ENGINE_RESOLUTION_ORDER 4절)",
    expect: "아리스 부활 → 지룡 10중첩 → 윤건 추가타 → 아리스 사망 −10% → 턴 종료(턴제 −1)",
    run: () => {
      const ls = yunBasic2(3, "basic");
      return { lines: ls, verdict: L.all(
        L.inOrder(ls, [/윤건 기본 공격 -데미지 :: 아리스/, /아리스 부활 발동!/, /지룡의 격노 아리스 10중첩/, /↳ 윤건 \[신지의 관료\]/, /아리스 사망 각성 게이지 감소/, /\[턴 종료\] 윤건/]),
      ) };
    },
  },
  {
    id: "C02",
    title: "태오 스킬로 동영 포함 4명 사망",
    source: "사용자 2026-12-07 (ENGINE_RESOLUTION_ORDER 4절)",
    expect: "동영 사망 −10% → 동영 불굴 +40 → 태오 '적군 4명 사망 시' 흑익만월참",
    run: () => {
      const s = L.scene(["태오", "윤건", "파이", "여포", "선란"], ["동영", "루디", "카일", "루리", "에이스"], 5);
      L.stripSide(s, "enemy");
      const t = s.U("ally", "태오");
      L.boost(s, t, 2000);
      for (const u of s.ctx.units.filter((u: any) => u.spec.side === "enemy")) u.hp = 1;
      s.U("enemy", "동영").awakeningGauge = 111;
      const ls = L.castSkill(s, t, "skill2");
      return { lines: ls, verdict: L.inOrder(ls, [/동영 불굴 발동!/, /동영 사망 각성 게이지 감소/, /동영 불굴 발동 시 \+40/, /태오 \[까마귀 눈동자\] 적군 4명 사망 시/, /↳ 태오 \[흑익만월참\]/]) };
    },
  },
  {
    id: "C03",
    title: "시노부·선란 등 동시 사망 → 부활 순서",
    source: "사용자 2026-12-08 05:52Z (부활+위장 → 부활 → 불사 → 불굴, 같은 종류는 진형 순)",
    expect: "시노부(부활+위장) 부활 → 파이 → 선란 → 여포 → 아리스 부활 (진형 순)",
    run: () => {
      const ls = multiKill();
      return { lines: ls, verdict: L.inOrder(ls, [/코쵸우 시노부 부활 발동!/, /파이 부활 발동!/, /선란 부활 발동!/, /여포 부활 발동!/, /아리스 부활 발동!/]) };
    },
  },
  {
    id: "C04",
    title: "시노부 사망 극독 → 연속 발동 전",
    source: "사용자 2026-12-06",
    expect: "시노부 '자신 사망 시' 극독 → (부활) → 윤건 연속 발동",
    run: () => {
      const ls = multiKill();
      return { lines: ls, verdict: L.inOrder(ls, [/코쵸우 시노부 \[벌레의 호흡\] 자신 사망 시 ::/, /윤건: 극독/, /코쵸우 시노부 부활 발동!/, /\[추가 행동: 연속 발동\] 윤건/]) };
    },
  },
  {
    id: "C05",
    title: "윤건 2스로 여포 사망·부활 → 쿨 초기화",
    source: "사용자 2026-12-07 11:35Z",
    expect: "여포 부활 → 부활 시 쿨 초기화 → 윤건 연속 발동",
    run: () => {
      const ls = multiKill();
      return { lines: ls, verdict: L.inOrder(ls, [/여포 부활 발동!/, /여포 부활 발동 시 :: 쿨타임 초기화/, /\[추가 행동: 연속 발동\] 윤건/]) };
    },
  },
  {
    id: "C06",
    title: "파이 사망·부활 → 각성 게이지",
    source: "사용자 규칙 2026-12-07",
    expect: "사망 −10% 먼저 → 부활 시 +180 으로 가득(180)",
    run: () => {
      const ls = multiKill();
      return { lines: ls, verdict: L.inOrder(ls, [/파이 부활 발동!/, /파이 사망 각성 게이지 감소 :: .*90 → 81/, /파이 각성 게이지 증가 :: .*\+180: 81 → 180/]) };
    },
  },
  {
    id: "C07",
    title: "윤건 2스로 2명 처치 + 상대 하연 권능",
    source: "사용자 인게임 2026-12-08 06:01Z, 13:29Z 정정(파이 무효화는 연속 발동 뒤)",
    expect: "권능+권능 보호막 → 부활 → 하연 50% 회복·보호막 → 생명력 교환(+회복 불가·버프 차단) → 윤건 연속 발동 → 파이 무효화 +1",
    run: () => {
      const s = L.scene(["윤건", "파이", "카마도 탄지로", "선란", "여포"], ["하연", "선란", "아리스", "루디", "델론즈"], 4242);
      for (const u of s.ctx.units.filter((u: any) => u.spec.side === "enemy")) {
        u.nullifyHitsRemaining = 0; u.shield = 0;
        u.fifoMods = u.fifoMods.filter((m: any) => !["camouflage", "immunity", "nullify", "shield", "superiority", "link"].includes(m.stat));
        u.permanentMods = u.permanentMods.filter((m: any) => m.stat !== "block_rate_pct");
      }
      for (const n of ["윤건", "카마도 탄지로", "선란", "여포"]) s.U("ally", n).hp = 3000;
      for (const n of ["루디", "델론즈"]) s.U("enemy", n).nullifyHitsRemaining = 20;
      const yg = s.U("ally", "윤건");
      s.ctx.addPermMod(yg, { key: "test_atk", groupKey: "test_atk", label: "테스트 공격력", stat: "magic_atk_pct", value: 600 });
      const ls = L.castSkill(s, yg, "skill2");
      return { lines: ls, verdict: L.inOrder(ls, [
        /하연 권능 발동! :: .*보호막/, /\[적\] 선란 부활 발동!/, /\[적\] 아리스 부활 발동!/,
        /하연 \[심연의 고행자\] 자신의 생명력이 N% 이하/, /하연 생명력 교환/, /\[추가 행동: 연속 발동\] 윤건/, /\[아\] 파이 아군, 적군 사망 시 :: 파이: 피해 무효화/,
      ]) };
    },
  },
  {
    id: "C08",
    title: "윤건 2스 → 아일린 부활·청천벽력 처치 → 태오",
    source: "사용자 인게임 2026-12-07 18:24Z·19:16Z",
    expect: "아일린 부활 → 청천벽력·진 → (그 처치로) 태오 흑익만월참 → 윤건 연속 발동",
    run: () => {
      const s = L.scene(["윤건", "카일", "루리", "에이스", "루디"], ["아일린", "태오", "리나", "유리", "제이브"], 11);
      L.stripSide(s, "enemy"); L.stripSide(s, "ally");
      const yg = s.U("ally", "윤건");
      L.boost(s, yg, 1500);
      yg.nullifyHitsRemaining = 30;
      // 청천벽력 감전(행동 제어)에 걸리면 연속 발동이 취소됨(맞는 규칙) → 검사에선 저항 크게
      s.ctx.addPermMod(yg, { key: "case_res", groupKey: "case_res", label: "검사용 저항", stat: "effect_resist_pct", value: 999 });
      for (const n of ["아일린", "리나", "유리", "제이브"]) s.U("enemy", n).hp = 1;
      for (const n of ["카일", "루리", "에이스", "루디"]) s.U("ally", n).hp = 1;
      L.boost(s, s.U("enemy", "아일린"), 1500);
      s.U("enemy", "태오").nullifyHitsRemaining = 30;
      const ls = L.castSkill(s, yg, "skill2");
      return { lines: ls, verdict: L.inOrder(ls, [/아일린 부활 발동!/, /↳ 아일린 \[청천벽력·진/, /태오 \[까마귀 눈동자\] 적군 4명 사망 시 :: 조건 충족/, /↳ 태오 \[흑익만월참\]/, /\[추가 행동: 연속 발동\] 윤건/]) };
    },
  },
  {
    id: "C33",
    title: "윤건 스킬로 아일린 처치 → 부활 청천벽력 → 밀리아 반격 → 윤건 연속 발동",
    source: "사용자 인게임 2026-12-08 13:18Z·13:24Z (반격 = 피격도, 복제 스킬은 적중 아님)",
    expect: "아일린 부활 → 청천벽력·진(윤건 편 피격) → 밀리아 반격 → 윤건 연속 발동",
    run: () => {
      const s = L.scene(["윤건", "밀리아", "루리", "에이스", "루디"], ["아일린", "태오", "리나", "유리", "제이브"], 11);
      L.stripSide(s, "enemy"); L.stripSide(s, "ally");
      const yg = s.U("ally", "윤건");
      L.boost(s, yg, 1500);
      yg.nullifyHitsRemaining = 30;
      s.ctx.addPermMod(yg, { key: "case_res", groupKey: "case_res", label: "검사용 저항", stat: "effect_resist_pct", value: 999 });
      const mi = s.U("ally", "밀리아");
      mi.nullifyHitsRemaining = 30;
      s.ctx.addPermMod(mi, { key: "case_res", groupKey: "case_res", label: "검사용 저항", stat: "effect_resist_pct", value: 999 });
      s.ctx.addPermMod(mi, { key: "case_ctr", groupKey: "case_ctr", label: "검사용 반격", stat: "counter_rate_pct", value: 999 });
      for (const n of ["루리", "에이스", "루디"]) s.U("ally", n).nullifyHitsRemaining = 30;
      for (const u of s.ctx.units.filter((u: any) => u.spec.side === "enemy" && u.spec.name !== "아일린")) u.nullifyHitsRemaining = 30;
      s.U("enemy", "아일린").hp = 1;
      L.boost(s, s.U("enemy", "아일린"), 1500);
      const ls = L.castSkill(s, yg, "skill2");
      return { lines: ls, verdict: L.inOrder(ls, [/아일린 부활 발동!/, /↳ 아일린 \[청천벽력·진/, /\[추가 행동: 반격\] 밀리아|밀리아 반격/, /\[추가 행동: 연속 발동\] 윤건/]) };
    },
  },
  {
    id: "C09",
    title: "젠이츠 2스로 처치 → 상대 부활해도 방깎 X",
    source: "사용자 2026-12-06",
    expect: "피해 → 방어력 감소(죽은 대상이라 적용 없음) → 스킬 끝난 뒤 정산 ① 부활",
    run: () => {
      const s = L.scene(["아가츠마 젠이츠", "카일", "루리"], ["아리스", "리나", "유리"], 3);
      L.stripSide(s, "enemy");
      const z = s.U("ally", "아가츠마 젠이츠");
      L.boost(s, z, 1500);
      for (const u of s.ctx.units.filter((u: any) => u.spec.side === "enemy")) u.hp = 1;
      const ls = L.castSkill(s, z, "skill2");
      return { lines: ls, verdict: L.all(
        L.inOrder(ls, [/아가츠마 젠이츠 .* -데미지/, /-방어력 감소 :: .*적용 없음/, /아리스 부활 발동!/]),
        L.absent(ls, /아리스: 방어력 감소/),
      ) };
    },
  },
  {
    id: "C10",
    title: "아리스 막기 반응 턴당 1회",
    source: "사용자 2026-12-07 (PR 14)",
    expect: "2스·연속 발동 여러 타를 막아도 반응 1번",
    run: () => {
      const s = L.scene(["윤건", "카일", "루리", "에이스", "루디"], ["아리스", "리나", "유리", "제이브", "쥬리"], 5);
      L.stripSide(s, "enemy");
      const yg = s.U("ally", "윤건");
      yg.nullifyHitsRemaining = 10; noCrit(s, yg);
      for (const n of ["리나", "유리", "제이브", "쥬리"]) s.U("enemy", n).hp = 1;
      const ar = s.U("enemy", "아리스");
      ar.awakeningPassiveActive = true; tanky(ar); block(s, ar);
      const ls = L.castSkill(s, yg, "skill2");
      return { lines: ls, verdict: L.all(L.inOrder(ls, [/\[추가 행동: 연속 발동\] 윤건/]), countIs(ls, /\[추가 행동: 막기 반응\] 아리스/, 1, "막기 반응")) };
    },
  },
  {
    id: "C11",
    title: "윤건 연속 발동을 아리스가 막음 → 막기 반응 O",
    source: "사용자 2026-12-07 11:29Z (연속 발동 = 적중)",
    expect: "연속 발동(막힘) → 아리스 막기 반응",
    run: () => {
      const s = L.scene(["윤건", "카일", "루리", "에이스", "루디"], ["아리스", "리나", "유리", "제이브", "쥬리"], 5);
      L.stripSide(s, "enemy");
      const yg = s.U("ally", "윤건");
      yg.nullifyHitsRemaining = 10; noCrit(s, yg);
      for (const n of ["리나", "유리", "제이브", "쥬리"]) s.U("enemy", n).hp = 1;
      const ar = s.U("enemy", "아리스");
      ar.awakeningPassiveActive = true; tanky(ar); block(s, ar);
      blockOnlyOn(s, ["chain"]);
      const ls = L.castSkill(s, yg, "skill2");
      return { lines: ls, verdict: L.inOrder(ls, [/\[추가 행동: 연속 발동\] 윤건/, /\[추가 행동: 막기 반응\] 아리스/]) };
    },
  },
  {
    id: "C12",
    title: "윤건 추가타를 아리스가 막음 → 막기 반응 X",
    source: "사용자 2026-12-07 (추가타 = 조건 발동, 적중 없음)",
    expect: "평타는 안 막힘, 추가타만 막힘 → 반응 없음",
    run: () => {
      const s = L.scene(["윤건", "파이", "여포"], ["아리스"], 3);
      L.stripSide(s, "enemy");
      const yg = s.U("ally", "윤건");
      noCrit(s, yg);
      const ar = s.U("enemy", "아리스");
      tanky(ar); block(s, ar);
      L.basicTurn(s, yg);
      ar.awakeningPassiveActive = true;
      blockOnlyOn(s, ["passive"]);
      const ls = L.basicTurn(s, yg);
      return { lines: ls, verdict: L.all(L.inOrder(ls, [/↳ 윤건 \[신지의 관료\]/]), L.absent(ls, /막기 반응/)) };
    },
  },
  {
    id: "C13",
    title: "아군 리·아리스 vs 상대 아리스 막기 반응",
    source: "사용자 2026-12-07 (반격 = 적중 순간 판정)",
    expect: "상대 아리스 반응 → 리 반격 → 우리 아리스 반응 → 상대 아리스는 다시 반응 X",
    run: () => {
      const s = L.scene(["카일", "리", "아리스"], ["아리스"], 5);
      L.stripSide(s, "enemy"); L.stripSide(s, "ally");
      for (const u of s.ctx.units) { tanky(u); noCrit(s, u); }
      for (const side of ["ally", "enemy"] as const) { const a = s.U(side, "아리스"); a.awakeningPassiveActive = true; block(s, a); }
      s.ctx.addPermMod(s.U("ally", "리"), { key: "ctr", groupKey: "ctr", label: "검사용 반격", stat: "counter_rate_pct", value: 300 });
      const ls = L.basicTurn(s, s.U("ally", "아리스"));
      return { lines: ls, verdict: L.all(
        L.inOrder(ls, [/\[적\] \[추가 행동: 막기 반응\] 아리스/, /\[아\] \[추가 행동: 반격\] 리/, /\[아\] \[추가 행동: 막기 반응\] 아리스/]),
        countIs(ls, /\[적\] \[추가 행동: 막기 반응\] 아리스/, 1, "상대 아리스 반응"),
      ) };
    },
  },
  {
    id: "C14",
    title: "파이 각성기 → 하연 권능·아군 부활 → 아리스 막기 반응",
    source: "사용자 2026-12-08 05:26Z·05:52Z",
    expect: "하연 권능 → 부활 → 하연 50% → 생명력 교환 → 아리스 각성 막기 반응 피해(맨 끝)",
    run: () => {
      const s = L.scene(["파이", "카일", "루리", "에이스", "루디"], ["하연", "아리스", "선란", "유리", "제이브"], 5);
      L.stripSide(s, "enemy");
      const fa = s.U("ally", "파이");
      noCrit(s, fa); L.boost(s, fa, 300);
      for (const n of ["선란", "유리"]) s.U("enemy", n).hp = 1;
      s.U("enemy", "하연").hp = 10;
      const ar = s.U("enemy", "아리스");
      ar.awakeningPassiveActive = true; tanky(ar); block(s, ar);
      const ls = L.castSkill(s, fa, "awakening");
      return { lines: ls, verdict: L.inOrder(ls, [/하연 권능 발동!/, /선란 부활 발동!/, /유리 부활 발동!/, /하연 .*자신의 생명력이 N% 이하/, /하연 생명력 교환/, /\[추가 행동: 막기 반응\] 아리스/]) };
    },
  },
  {
    id: "C15",
    title: "스파이크 1스 첫 묶음에서 권능 → 같은 열 피해로 사망 (사례 a)",
    source: "사용자 2026-12-08 08:16Z 인게임 (HP N% 이하·권능 후속은 항상 행동 끝 ③, 같은 열 피해는 주 대상 포함)",
    expect: "팔라누스 권능 발동 → 같은 열 피해(팔라누스 포함) → 팔라누스 사망. 그 사이 디버프 해제·생명력 교환 없음",
    run: () => {
      const s = L.scene(["스파이크", "카일", "루리"], ["팔라누스", "리나", "유리"], 7);
      L.stripSide(s, "enemy");
      const sp = s.U("ally", "스파이크");
      L.boost(s, sp, 800);
      for (const u of s.ctx.units.filter((u: any) => u.spec.side === "enemy")) u.hp = 100;
      const ls = L.castSkill(s, sp, "skill1");
      const dead = ls.find((l) => /팔라누스 사망/.test(l.text));
      const between = dead ? ls.filter((l) => l.i < dead.i && /N% 이하가 되면 ::.*해제|생명력 교환/.test(l.text)) : [];
      return { lines: ls, verdict: L.all(
        L.inOrder(ls, [/-데미지 :: 팔라누스/, /팔라누스 권능 발동!/, /-데미지 \(같은 열\) :: .*팔라누스/, /팔라누스 사망/]),
        between.length ? { ok: false, trail: [], notes: [`사망 전에 나감: ${between.map((l) => l.text).join(" / ")}`] } : { ok: true, trail: ["사망 전 디버프 해제·교환 없음"], notes: [] },
        L.absent(ls, /팔라누스 생명력 교환/),
      ) };
    },
  },
  {
    id: "C16",
    title: "HP N% 위에서 한 번에 사망 → 'N% 이하' 발동 X",
    source: "사용자 2026-12-07",
    expect: "리 한 방에 사망 → '자신의 생명력이 N% 이하' 줄 없음",
    run: () => {
      const s = L.scene(["카일", "루리", "유리"], ["리"], 3);
      L.stripSide(s, "enemy");
      const ky = s.U("ally", "카일");
      L.boost(s, ky, 5000);
      const ls = L.basicTurn(s, ky);
      return { lines: ls, verdict: L.all(L.inOrder(ls, [/리 사망/]), L.absent(ls, /N% 이하/)) };
    },
  },
  {
    id: "C17",
    title: "HP N% 아래로 내려감 (마지막 피해 묶음) → 행동 정산 ③",
    source: "사용자 2026-12-07·12-08",
    expect: "피해 → 행동 정산 ③ 리 '50% 이하' → 턴 종료",
    run: () => {
      const s = L.scene(["카일", "루리", "유리"], ["리"], 3);
      L.stripSide(s, "enemy");
      const ri = s.U("enemy", "리");
      ri.hp = Math.floor(ri.maxHp * 0.52);
      const ls = L.basicTurn(s, s.U("ally", "카일"));
      return { lines: ls, verdict: L.inOrder(ls, [/카일 기본 공격 -데미지/, /\[행동 정산\] :: ③/, /리 \[응보의 진언\] 자신의 생명력이 N% 이하/, /\[턴 종료\]/]) };
    },
  },
  {
    id: "C18",
    title: "추가타로 처치 → 그 추가타 끝나자마자 정산",
    source: "사용자 2026-12-06 (추가타 = 각자 한 행동)",
    expect: "윤건 추가타로 아리스 사망 → 바로 정산 ① 부활 → 턴 종료",
    run: () => {
      const ls = yunBasic2(4242, "extra");
      return { lines: ls, verdict: L.inOrder(ls, [/↳ 윤건 \[신지의 관료\].*아리스/, /아리스: 부활 발동/, /\[행동 정산\] :: ① 아리스 부활/, /아리스 부활 발동!/, /\[턴 종료\] 윤건/]) };
    },
  },
  {
    id: "C19",
    title: "쥬다스 각성 2스(생명력 전환 + 피해)로 하연 권능",
    source: "사용자 인게임 2026-12-08 07:20Z (생명력 전환·피해는 macro 1개)",
    expect: "생명력 전환 → 피해 → 하연 권능·권능 보호막 → 하연 50% 회복 → 생명력 교환",
    run: () => {
      const s = L.scene(["쥬다스", "카일", "루리"], ["하연", "리나", "유리"], 5);
      L.stripSide(s, "enemy");
      const j = s.U("ally", "쥬다스");
      L.boost(s, j, 1500);
      const hy = s.U("enemy", "하연");
      hy.spec.maxHp = 99_999; hy.maxHp = 99_999; hy.hp = 99_999; // 최대 생명력 최고 → 생명력 전환 대상
      const ls = L.castSkill(s, j, "skill2");
      return { lines: ls, verdict: L.inOrder(ls, [/-생명력 전환/, /쥬다스 .*-데미지 :: .*하연/, /하연 권능 발동! :: .*보호막/, /하연 .*자신의 생명력이 N% 이하/, /하연 생명력 교환/]) };
    },
  },
  {
    id: "C20",
    title: "빙결 중 평타로 권능 + 빙극 → HP 30% 이하 디버프 해제가 빙극을 풀어 사망 (사례 b)",
    source: "사용자 2026-12-08 08:16Z 인게임",
    expect: "빙결 해제 피해·평타로 팔라누스 권능 → 빙극 → 정산 ③ HP 30% 이하 디버프 해제 → 빙극 해제 피해로 사망 → 생명력 교환 없음",
    run: () => {
      const s = L.scene(["스파이크", "겔리두스", "루리"], ["팔라누스"], 7);
      L.stripSide(s, "enemy");
      L.castSkill(s, s.U("ally", "스파이크"), "skill1"); // 빙결 100%
      const pal = s.U("enemy", "팔라누스");
      L.stripSide(s, "enemy");
      pal.hp = Math.floor(pal.maxHp * 0.45);
      const gel = s.U("ally", "겔리두스");
      L.boost(s, gel, 3000);
      const ls = L.basicTurn(s, gel);
      return { lines: ls, verdict: L.all(
        L.inOrder(ls, [/빙결 해제 피해\] 팔라누스/, /팔라누스: 권능 발동/, /팔라누스: 빙극/, /팔라누스 권능 발동!/, /팔라누스 .*N% 이하가 되면 :: 조건 충족/, /팔라누스 사망/]),
        L.absent(ls, /팔라누스 생명력 교환/),
      ) };
    },
  },
  {
    id: "C21",
    title: "자기 권능 영웅(팔라누스)이 권능 반지 → 반지 보호막 없음",
    source: "사용자 2026-12-08 08:23Z (반지 원문 '영웅의 패시브와 중복 적용 불가')",
    expect: "팔라누스 권능 발동! = 생명력 1로 생존, 보호막 없음",
    run: () => {
      const s = L.scene(["카일", "루리", "유리"], ["팔라누스:각성:6:권능의 반지"], 3);
      L.stripSide(s, "enemy");
      const ky = s.U("ally", "카일");
      L.boost(s, ky, 5000);
      const ls = L.basicTurn(s, ky);
      return { lines: ls, verdict: L.all(L.inOrder(ls, [/팔라누스 권능 발동! :: 생명력 1로 생존$/]), L.absent(ls, /권능 보호막|보호막 .*획득/)) };
    },
  },
  {
    id: "C22",
    title: "권능 보호막만 있는 영웅(실베스타)이 권능 반지 → 반지 보호막으로 덮어씀",
    source: "사용자 2026-12-08 08:42Z (권능 패시브가 보호막뿐이면 반지 보호막 수치·턴·해제 불가로 덮어씀)",
    expect: "실베스타 권능 발동! + 보호막 = 공격력 150%, 4턴, 해제 불가 (고급 권능의 반지)",
    run: () => {
      const s = L.scene(["카일", "루리", "유리"], ["실베스타:각성:6:권능의 반지"], 3);
      L.stripSide(s, "enemy");
      const sv = s.U("enemy", "실베스타");
      const ring = sv.spec.survival.authority;
      sv.hp = 100;
      L.boost(s, s.U("ally", "카일"), 5000);
      const ls = L.basicTurn(s, s.U("ally", "카일"));
      const sh = sv.fifoMods.find((m: any) => m.stat === "active_shield" || /보호막/.test(m.label ?? ""));
      const ok = ring?.shieldAtkRatio === 1.5 && ring?.shieldTurns === 4 && ring?.shieldUndispellable === true;
      return { lines: ls, verdict: L.all(
        L.inOrder(ls, [/실베스타 권능 발동! :: 생명력 1로 생존 \+ 보호막/]),
        ok ? { ok: true, trail: [`반지 권능 150%·4턴·해제 불가, 걸린 보호막 ${JSON.stringify({ turns: sh?.turnsRemaining ?? sh?.turns, label: sh?.label })}`], notes: [] }
           : { ok: false, trail: [], notes: [`권능 칸 ${JSON.stringify(ring)}`] },
      ) };
    },
  },
  {
    id: "C23",
    title: "사례 b 변형: 평타로는 안 죽고 빙결 해제 피해로 권능",
    source: "사용자 2026-12-08 08:45Z (평타 피해 → 빙결 해제+피해 → 권능 발동 → 빙극 → 디버프 해제 → 빙극 해제 피해 → 사망 → 교환 취소)",
    expect: "평타 피해 → 빙결 해제 피해 → 권능 → 빙극 → HP 30% 이하 해제 → 사망, 생명력 교환 없음",
    run: () => {
      const s = L.scene(["스파이크", "겔리두스", "루리"], ["팔라누스"], 7);
      L.stripSide(s, "enemy");
      L.castSkill(s, s.U("ally", "스파이크"), "skill1");
      const pal = s.U("enemy", "팔라누스");
      L.stripSide(s, "enemy");
      pal.hp = Math.max(Math.floor(pal.maxHp * 0.31), 1700);
      const gel = s.U("ally", "겔리두스");
      L.boost(s, gel, 300);
      const ls = L.basicTurn(s, gel);
      return { lines: ls, verdict: L.all(
        L.inOrder(ls, [/겔리두스 기본 공격 -데미지 :: 팔라누스/, /빙결 해제 피해\] 팔라누스: [\d,]+ \(실피해 [1-9]/, /팔라누스: 권능 발동/, /팔라누스: 빙극/, /팔라누스 권능 발동!/, /팔라누스 .*N% 이하가 되면 :: 조건 충족/, /팔라누스 사망/]),
        L.absent(ls, /팔라누스 생명력 교환/),
      ) };
    },
  },
  // ---------- 장신구 반지 덮어쓰기 (사용자 2026-12-08 09:19Z): 컴파일된 생존 칸·감시 묶음 확인 ----------
  ...([
    ["C24", "하연 + 권능 반지 → 안 덮어씀 (생명력 교환 등 있음)", "하연:각성:6:권능의 반지", { auth: "hero" }, ["on_authority"], []],
    ["C25", "브란즈&브란셀(강화) + 권능 반지 → 안 덮어씀 (피해 면역 있음)", "브란즈&브란셀:6성:6:권능의 반지", { auth: "hero" }, ["on_authority"], []],
    ["C26", "미호 + 권능 반지 → 덮어씀 (회복만 있음, 유일한 예외)", "미호:6성:6:권능의 반지", { auth: "ring" }, [], ["on_authority"]],
    ["C27", "레긴레이프 + 6성 불사 반지 → 덮어씀, 최후의 심판 X", "레긴레이프:6성:6:불사의 반지", { imm: 3 }, [], ["on_immortal"]],
    ["C28", "레긴레이프 + 4성 불사 반지 → 안 덮어씀, 최후의 심판 O", "레긴레이프:6성:6:불사의 반지@4", { immHero: true }, ["on_immortal"], []],
    ["C29", "시노부 + 6성 부활·뒷세공 불사 → 위장·독 축적 X", "코쵸우 시노부:각성:6:부활의 반지:불사의 반지", { revive: 1 }, [], ["on_revive"]],
    ["C30", "선란 + 6성 부활 반지 → '부활 시 우위' 유지", "선란:각성:6:부활의 반지", { revive: 1 }, ["on_revive"], []],
  ] as Array<[string, string, string, any, string[], string[]]>).map(([id, title, who, want, keep, gone]): Case => ({
    id, title, source: "사용자 2026-12-08 09:19Z 장신구 규칙", expect: title,
    run: () => {
      const [w, grade] = who.split("@");
      const s = L.scene([w], ["카일"], 3, grade ? Number(grade) : undefined);
      const u = s.ctx.units.find((x: any) => x.spec.side === "ally");
      const sv = u.spec.survival;
      const codes = (u.spec.watchGroups ?? []).map((g: any) => g.trigger);
      const notes: string[] = [];
      if (want.auth === "ring" && !sv.ringOverride?.authority) notes.push(`권능 덮어쓰기 안 됨 ${JSON.stringify(sv.authority)}`);
      if (want.auth === "hero" && sv.ringOverride?.authority) notes.push(`권능이 반지로 덮어써짐 ${JSON.stringify(sv.authority)}`);
      if (want.imm && !(sv.ringOverride?.immortality && sv.immortality?.turns === want.imm)) notes.push(`불사 ${JSON.stringify(sv.immortality)} ${JSON.stringify(sv.ringOverride)}`);
      if (want.immHero && sv.ringOverride?.immortality) notes.push(`불사가 반지로 덮어써짐 ${JSON.stringify(sv.immortality)}`);
      if (want.revive && !(sv.ringOverride?.revive && sv.revive?.hpRatio === want.revive)) notes.push(`부활 ${JSON.stringify(sv.revive)} ${JSON.stringify(sv.ringOverride)}`);
      for (const k of keep) if (!codes.includes(k)) notes.push(`${k} 묶음이 없어짐`);
      for (const k of gone) if (codes.includes(k)) notes.push(`${k} 묶음이 남아 있음`);
      return { lines: [], verdict: notes.length ? { ok: false, trail: [], notes } : { ok: true, trail: [`생존 ${JSON.stringify({ a: sv.authority, r: sv.revive, i: sv.immortality, o: sv.ringOverride })} 묶음 ${codes.join(",")}`], notes: [] } };
    },
  })),
  {
    id: "C31",
    title: "파이(각성) + 6성 부활 반지: 같은 편 사망 무효화는 연속 발동 뒤, 자신 부활 시·부활 발동 시 효과 없음",
    source: "사용자 2026-12-08 09:36Z (부활에 딸린 '자신 부활 시'·'부활 발동 시' 전부 없어짐) + 10:39Z (같은 편 사망 무효화 +2 는 연속 발동 뒤, 인게임)",
    expect: "윤건 2스로 공격형 둘 처치 → 연속 발동으로 파이 사망 → 부활 → 같은 편 사망 무효화 +1 +1 = 2회, 게이지 증가 없음",
    run: () => {
      const s = L.scene(["윤건", "카일", "루리"], ["파이:각성:6:부활의 반지", "라이언", "여포"], 11);
      L.stripSide(s, "enemy");
      const yg = s.U("ally", "윤건");
      L.boost(s, yg, 150);
      for (const n of ["라이언", "여포"]) { const u = s.U("enemy", n); u.hp = 1; u.reviveAvailable = false; }
      const pai = s.U("enemy", "파이");
      pai.nullifyHitsRemaining = 3; // 개전 무효화 3회(공격형 3명) → 2스는 다 막고 연속 발동에 사망
      pai.hp = 300;
      const ls = L.castSkill(s, yg, "skill2");
      return { lines: ls, verdict: L.all(
        L.inOrder(ls, [/↳ 윤건 연속 발동 \[십연자포\]/, /파이 부활 발동!/, /파이 아군, 적군 사망 시 :: 파이: 피해 무효화 → 남은 1회/, /파이 아군, 적군 사망 시 :: 파이: 피해 무효화 → 남은 2회/]),
        L.absent(ls, /파이 각성 게이지 증가/),
        pai.nullifyHitsRemaining === 2 ? { ok: true, trail: ["부활 뒤 무효화 2"], notes: [] } : { ok: false, trail: [], notes: [`부활 뒤 무효화 ${pai.nullifyHitsRemaining}`] },
      ) };
    },
  },
  {
    id: "C32",
    title: "윤건 2스로 파이 편 3명 사망 → 연속 발동 → 파이 무효화 +3 → 바엘 검은 밤의 탄식",
    source: "사용자 인게임 2026-12-08 11:25Z (같은 편 사망 반응·카운터 스킬 호출 둘 다 연속 발동 뒤)",
    expect: "윤건 평타로 1명 사망 → 파이 +1 / 윤건 2스로 3명 사망 → 윤건 연속 발동 → 파이 무효화 +3 → 바엘 [검은 밤의 탄식]",
    run: () => {
      const s = L.scene(["윤건", "바엘", "루리"], ["파이", "라이언", "여포", "유리", "아멜리아"], 11);
      L.stripSide(s, "enemy");
      for (const u of s.ctx.units.filter((u: any) => u.spec.side === "enemy")) u.reviveAvailable = false;
      const yg = s.U("ally", "윤건");
      const pai = s.U("enemy", "파이");
      // 1) 윤건 평타로 1명 사망 → 파이 +1 (평타 대상이 누구든 체력 1)
      for (const n of ["라이언", "여포", "유리", "아멜리아"]) s.U("enemy", n).hp = 1;
      pai.nullifyHitsRemaining = 99;
      const first = L.basicTurn(s, yg);
      L.stripSide(s, "enemy");
      // 남은 기본 공격 차례는 상대 전원 무효화로 넘김 → 스킬 차례에서 윤건 2스로 남은 3명 사망
      for (let i = 0; i < 8 && /^basic/.test((s.b as any).phase); i++) {
        for (const u of s.ctx.units.filter((u: any) => u.spec.side === "enemy")) u.nullifyHitsRemaining = 99;
        L.basicTurn(s, s.U("ally", "루리"));
      }
      L.stripSide(s, "enemy");
      for (const n of ["라이언", "여포", "유리", "아멜리아"]) { const u = s.U("enemy", n); if (u.alive) u.hp = 1; }
      pai.nullifyHitsRemaining = 50;
      L.boost(s, yg, 150);
      const ls = L.castSkill(s, yg, "skill2");
      const plus = ls.filter((l) => /파이 아군, 적군 사망 시 :: 파이: 피해 무효화/.test(l.text)).length;
      return { lines: [...first, ...ls], verdict: L.all(
        L.inOrder(first, [/사망 ::/, /파이 아군, 적군 사망 시 :: 파이: 피해 무효화/]),
        L.inOrder(ls, [/\[추가 행동: 연속 발동\] 윤건/, /파이 아군, 적군 사망 시 :: 파이: 피해 무효화/, /바엘 \[.*\] 적군 4명 사망 시/, /↳ 바엘 \[검은 밤의 탄식\]/]),
        plus === 3 ? { ok: true, trail: ["파이 +3"], notes: [] } : { ok: false, trail: [], notes: [`파이 무효화 +${plus}`] },
      ) };
    },
  },
  // ---------- 타임오버·평타 대기열 (사용자 2026-12-08 14:36Z) ----------
  {
    id: "C34",
    title: "타임오버 1초 전 윤건 2스 → 스킬·연속 발동·부활까지 다 끝난 뒤 시간 초과 판정",
    source: "사용자 2026-12-08 14:36Z (타임오버 전에 나간 스킬은 시전 시간·후속 처리 다 진행 후 결과 계산)",
    expect: "209초에 2스 → 피해·사망 → 연속 발동 → 부활 → (214초) 시간 초과 판정",
    run: () => {
      const s = L.scene(["윤건", "카일", "루리"], ["파이:각성:6:부활의 반지", "라이언", "여포"], 11);
      L.stripSide(s, "enemy");
      const yg = s.U("ally", "윤건");
      L.boost(s, yg, 1500);
      for (const u of s.ctx.units.filter((u: any) => u.spec.side === "enemy")) u.hp = 1;
      s.ctx.elapsedSec = s.ctx.tuning.timeoutSec - 1;
      const ls = L.castSkill(s, yg, "skill2");
      const end = L.lines(s.b.step().newLogs);
      const all = [...ls, ...end].map((l, i) => ({ ...l, i }));
      return { lines: all, verdict: L.all(
        L.inOrder(all, [/윤건 스킬 선언 \[/, /사망/, /연속 발동/, /파이 부활 발동!/, /(승리|무승부) :: 시간 초과/]),
        s.ctx.elapsedSec > s.ctx.tuning.timeoutSec ? { ok: true, trail: [`끝 ${s.ctx.elapsedSec}초`], notes: [] } : { ok: false, trail: [], notes: [`끝 ${s.ctx.elapsedSec}초`] },
      ) };
    },
  },
  ...(() => {
    const ids = (s: L.Scene) => s.ctx.basicQueue.map((id: string) => s.ctx.units.find((u: any) => u.spec.unitId === id).spec.name as string);
    const bySpeed = (s: L.Scene, us: any[]) => {
      const sp = (u: any) => computeUnitCombatSnapshot(u).speed;
      return us.slice().sort((a, b) => sp(b) - sp(a) || a.spec.slot - b.spec.slot || s.ctx.sideOrder.indexOf(a.spec.side) - s.ctx.sideOrder.indexOf(b.spec.side));
    };
    const eq = (got: string[], want: string[], what: string): L.Verdict =>
      got.join(",") === want.join(",") ? { ok: true, trail: [`${what}: ${got.join(" → ")}`], notes: [] } : { ok: false, trail: [], notes: [`${what}: ${got.join(" → ")} (기대 ${want.join(" → ")})`] };
    /** 스킬 차례를 넘기고 다음 기본 공격 차례를 queue 순서 그대로 돌린다 */
    const basicStep = (s: L.Scene) => {
      const orig = s.ctx.pickSkillForSide;
      s.ctx.pickSkillForSide = () => null;
      for (let g = 0; g < 4; g++) {
        const r = s.b.step();
        if (r.kind === "basic") { s.ctx.pickSkillForSide = orig; return L.lines(r.newLogs); }
      }
      throw new Error("기본 공격 차례를 못 만남");
    };
    const setup = () => L.scene(["윤건", "카일", "루리"], ["라이언", "여포", "유리"], 5);
    return [
      {
        id: "C35",
        title: "평타로 처치 → 평타 친 영웅이 먼저 맨 뒤, 그 뒤에 죽은 영웅",
        source: "사용자 2026-12-08 14:36Z (평타 턴: 사망 시 큐에서 빠져 맨 뒤로, 평타로 죽으면 친 사람 먼저)",
        expect: "대기열 [윤건, 라이언, 여포, 카일, 유리, 루리] → 윤건 평타로 처치 → [남은 순서 그대로, 윤건, 죽은 영웅(속공 순)]",
        run: () => {
          const s = setup();
          L.stripSide(s, "enemy");
          const yg = s.U("ally", "윤건");
          L.boost(s, yg, 1500);
          const yuri = s.U("enemy", "유리");
          yuri.spec.maxHp = 9_999_999; yuri.hp = 9_999_999;
          for (const n of ["라이언", "여포"]) { const u = s.U("enemy", n); u.hp = 1; u.reviveAvailable = false; }
          const order = ["윤건", "라이언", "여포", "카일", "유리", "루리"];
          s.ctx.basicQueue = order.map((n) => s.ctx.units.find((u: any) => u.spec.name === n).spec.unitId);
          const ls = basicStep(s);
          const dead = s.ctx.units.filter((u: any) => !u.alive);
          const want = [...order.filter((n) => n !== "윤건" && !dead.some((d: any) => d.spec.name === n)), "윤건", ...bySpeed(s, dead).map((u: any) => u.spec.name)];
          return { lines: ls, verdict: L.all(
            L.inOrder(ls, [/윤건 기본 공격 선언/, /(라이언|여포) 사망/]),
            eq(ids(s), want, "대기열"),
          ) };
        },
      },
      {
        id: "C36",
        title: "한 스킬에 여러 명 동시 사망 → 속공 순으로 맨 뒤 (부활해도)",
        source: "사용자 2026-12-08 14:36Z (여러 명이 동시에 죽으면 속공 순서대로 queue)",
        expect: "윤건 2스로 적 3명 동시 사망(파이는 부활) → 죽은 3명이 속공 순으로 대기열 맨 뒤",
        run: () => {
          const s = L.scene(["윤건", "카일", "루리"], ["파이:각성:6:부활의 반지", "라이언", "여포"], 11);
          L.stripSide(s, "enemy");
          const yg = s.U("ally", "윤건");
          L.boost(s, yg, 1500);
          const dead = s.ctx.units.filter((u: any) => u.spec.side === "enemy");
          for (const u of dead) u.hp = 1;
          const ls = L.castSkill(s, yg, "skill2");
          // 죽기 전에 버프가 지워져 기본 속공 기준
          const want = bySpeed(s, dead).map((u: any) => u.spec.name);
          const got = ids(s);
          return { lines: ls, verdict: L.all(
            L.inOrder(ls, [/파이 부활 발동!/]),
            eq(got.slice(-3), want, "대기열 끝 3명"),
          ) };
        },
      },
      {
        id: "C37",
        title: "죽어 있는 영웅 차례 → 건너뛰고 맨 뒤로, 다음 영웅이 평타",
        source: "사용자 2026-12-08 14:36Z (사망 시 맨 뒤로 다시 queue) — 죽은 채 차례가 오면 건너뜀(Claude 해석)",
        expect: "대기열 [라이언(사망), 윤건, ...] → 라이언 건너뛰고 윤건 평타 → [..., 라이언, 윤건]",
        run: () => {
          const s = setup();
          const ly = s.U("enemy", "라이언");
          ly.alive = false; ly.hp = 0;
          const order = ["라이언", "윤건", "여포", "카일", "유리", "루리"];
          s.ctx.basicQueue = order.map((n) => s.ctx.units.find((u: any) => u.spec.name === n).spec.unitId);
          for (const u of s.ctx.units.filter((u: any) => u.spec.side === "enemy")) u.nullifyHitsRemaining = 99;
          const ls = basicStep(s);
          return { lines: ls, verdict: L.all(
            L.inOrder(ls, [/윤건 기본 공격 선언/]),
            eq(ids(s), ["여포", "카일", "유리", "루리", "라이언", "윤건"], "대기열"),
          ) };
        },
      },
    ] as Case[];
  })(),
];
