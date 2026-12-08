"use client";

import React, { useState } from "react";

/** 행동 한 번이 지나가는 단계 전체 (engine-action-settle 확정 구조). 스킬 상세의 단계 번호가 이 표의 번호 */
export const STAGE_ROWS: Array<{ no: string; name: string; when: string; what: string }> = [
  { no: "·", name: "개전·상시", when: "전투 시작 때 한 번 (행동 흐름 밖)", what: "[상시] 효과, 전투 시작 시 N턴 버프, 편성 조건 효과" },
  { no: "0", name: "턴 시작", when: "자기 기본 공격 차례 시작", what: "지속 피해 틱 (타격 1번짜리 작은 행동: 발동·적중 X, 방호·링크 X, 무효화·불굴 1회 차감)" },
  { no: "1", name: "선언", when: "기본 공격·스킬을 쓴다고 선언한 순간, 피해 전", what: "쿨타임 설정, 자기 공격 '1회 발동 시' 효과 (예: 윤건 무효화 +1). 엔진 공통: 각성 패시브 영웅(아리스)은 스킬 각성 게이지 +45 를 여기서 (켜지면 [상시] 효과가 이 스킬부터)" },
  { no: "2", name: "macro 실행", when: "macro op 마다 원문 순서대로 (M1 → M2 …)", what: "피해·효과 부여. 피해 때 생존 판정만 (권능이 남은 타 막기, 부활·불사·불굴은 사망 처리만)" },
  { no: "3", name: "macro 끝", when: "그 macro op 가 끝난 직후, 다음 macro 전", what: "맞은 쪽 권능 발동(생명력 1)·권능 보호막, 같은 열 처형 확장. '권능 발동 시' 후속(생명력 교환 등)은 4③" },
  { no: "4①", name: "행동 정산 ① 생존 후속", when: "행동이 끝나자마자, IRQ 맨 위", what: "부활 실행(부활+위장 → 부활 → 불사 → 불굴, 같은 종류는 진형 순), 부활·불사·불굴 시 효과, 자신 사망 시, CC 걸릴 시 (해제 등)" },
  { no: "4②", name: "행동 정산 ② 사망·상태 반응", when: "① 다음", what: "사망 시 반응 (부활·불사·불굴도 사망, 예: 파이 무효화 증가), 디버프 해제 시. 사망 시 스킬 호출(태오·바엘)은 6 EQ" },
  { no: "4③", name: "행동 정산 ③ HP N% 이하·권능 후속", when: "② 다음 (같은 행동에 피해 macro 가 더 남았으면 그 macro 끝에 바로)", what: "HP N% 이하 (하연 50% 회복·보호막, 꺼낼 때 생존·HP 재확인) → '권능 발동 시' 후속 (생명력 교환·회복 불가·버프 차단)" },
  { no: "4④", name: "행동 정산 ④ 공격 후속", when: "③ 다음", what: "연속 발동, 처치 시 (쿨 초기화·감소 = M1 처치만)" },
  { no: "5", name: "IRQ 실행", when: "IRQ 맨 위부터 꺼내 실행", what: "꺼낸 반응도 각자 하나의 행동 → 다시 1~4 를 거침 (파생 IRQ 는 맨 위). 같은 칸은 속공 → 진형 순" },
  { no: "6", name: "EQ", when: "차례 전체 IRQ 가 다 빈 뒤", what: "N회 발동·적중당할 시, 반격·엄호·협공, '~발동 시 아래 효과 부여'" },
  { no: "·", name: "스킬 차례 끝", when: "스킬 차례의 IRQ·EQ 가 다 끝난 뒤", what: "엔진 공통: 각성 게이지 +45 (각성 패시브 영웅 제외)" },
  { no: "7", name: "턴 종료", when: "기본 공격 차례 끝", what: "턴제 효과 1턴 감소. 만료로 죽으면 다시 4 정산. 엔진 공통: 각성 게이지 +15 (각성 패시브가 켜진 영웅은 증가 없이 감소, 아리스 −25)" },
];

export function ActionStagesTable() {
  const [open, setOpen] = useState(false);
  return (
    <section className="bg-white border border-[#cfd8e3] rounded-xl shadow-[0_1px_4px_rgba(23,38,61,.10)] overflow-hidden">
      <button onClick={() => setOpen(!open)} className="w-full px-4 py-2 flex items-center gap-2 text-left text-[13.5px] font-extrabold bg-[#f6f8fa]">
        <span>행동 단계 전체 (한 번의 기본 공격·스킬이 지나가는 순서)</span>
        <span className="ml-auto text-[12px] font-semibold">{open ? "접기 ▲" : "펼치기 ▼"}</span>
      </button>
      {open && (
        <table className="w-full text-[12.5px] border-t border-[#e3e8ef]">
          <thead>
            <tr className="bg-[#fafbfc] text-left">
              <th className="px-3 py-1.5 w-[52px]">단계</th>
              <th className="px-2 py-1.5 w-[190px]">이름</th>
              <th className="px-2 py-1.5 w-[280px]">언제</th>
              <th className="px-2 py-1.5">여기서 실행되는 것</th>
            </tr>
          </thead>
          <tbody>
            {STAGE_ROWS.map((r) => (
              <tr key={r.no + r.name} className="border-t border-[#eef1f4] align-top">
                <td className="px-3 py-1.5">
                  <span className="inline-flex items-center justify-center min-w-[24px] h-6 px-1 rounded-full bg-[#2f6fed] text-white text-[12px] font-bold">{r.no}</span>
                </td>
                <td className="px-2 py-1.5 font-bold">{r.name}</td>
                <td className="px-2 py-1.5">{r.when}</td>
                <td className="px-2 py-1.5">{r.what}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
