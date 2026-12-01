# 인게임 영웅 목록 화면 ↔ 드라이브 파일 매핑

기준 캡처: 영웅 목록/정보 화면 (사용자 제공, 2026-12-01). 드라이브: 04_UI 폴더 (https://drive.google.com/drive/folders/1EPRNEeo_sokNWfL68HNQGikEgLQGEbx5).

- 경로는 `04_UI/` 아래 기준. 그림 미리보기는 같은 폴더의 `ui-mapping/preview.html` 을 브라우저로 열면 나란히 보입니다.
- 흰색 아이콘은 게임에서 색을 입혀 쓰는 조각이라 웹에서는 CSS로 색을 입힙니다.
- 영웅/스킬 그림 이름 규칙: `Tex_HeroIcon_{영웅번호}Card.png`, `Tex_Skill_{영웅번호 앞 5자리}{01~04}.png` (포털 영웅 번호와 같은 체계). 최근 영웅(선란, 하연, 겔리두스, 밀리아 등)은 드라이브에 없음.

| 화면 요소 | 인게임 | 드라이브 파일 | 확신도 | 메모 |
|---|---|---|---|---|
| 영웅 초상화 (칸 안 그림) | <img src="ui-mapping/shot_card.png" width="140"> | `02_Icon/PCPortrait/Card/Tex_HeroIcon_101216Card.png`<br><img src="https://lh3.googleusercontent.com/d/10DMFF4dxHHjAbXRPVSLACkifJlt812gH=w120" width="48"> | 확실 | 파이(101216) 그림이 캡처와 똑같음. 파일명 = Tex_HeroIcon_{영웅번호}Card. 선란·하연·겔리두스·밀리아 등 최근 영웅은 드라이브에 없음 → 포털에 있는 기존 초상화로 대체 |
| 칸 배경색 (전설·전설 스페셜·(구)세븐나이츠 = 주황) | <img src="ui-mapping/shot_card_selected.png" width="140"> | `Atlas/Icon/Textures/Item/BG/Hero_L2_Grade04.png`<br><img src="https://lh3.googleusercontent.com/d/1So_Hc1YVhLmANBnRVgOFpqYMQoYkFmM1=w120" width="48"> | 확실 | 주황 체크무늬 세로 카드 배경 |
| 칸 배경색 (희귀=파랑) | - | `Atlas/Icon/Textures/Item/BG/Hero_L2_Grade03.png`<br><img src="https://lh3.googleusercontent.com/d/1IGgpP4pGEcNJUdPcr-1dRCuEFGNgzDeU=w120" width="48"> | 추정 | 캡처엔 없음. 같은 세트 중 파란색은 Grade03 하나. 00 회갈색, 01 회색, 02 초록, 05 무지개도 있음 |
| 칸 배경색 ((구)세븐나이츠 = 금색/주황, 전설과 같음) | <img src="ui-mapping/shot_card.png" width="140"> | `Atlas/Icon/Textures/Item/BG/Hero_L2_Grade04.png`<br><img src="https://lh3.googleusercontent.com/d/1So_Hc1YVhLmANBnRVgOFpqYMQoYkFmM1=w120" width="48"> | 확실 (사용자 확인) | (구)세븐나이츠·전설 스페셜·전설 모두 Grade04. 캡처에서 보라로 보이는 건 오른쪽 위 보라 반짝이(Hero_L2_SP2)의 빛 번짐과 일러스트 색 때문으로 보임 |
| 칸 아래 이름 띠 | - | `Atlas/Icon/Textures/Item/BG/Hero_L2_Grade00_bottom.png`<br><img src="https://lh3.googleusercontent.com/d/1NO0kd1sfo_OL_B5Mq_ikrO3Ha3Q7qOA7=w120" width="48"> | 추정 | 카드 아래쪽 어두운 곡선 띠 |
| 오른쪽 위 반짝이 (보라 = (구)세븐나이츠) | <img src="ui-mapping/shot_corner_purple.png" width="140"> | `Atlas/Icon/Textures/Item/BG/Hero_L2_SP2.png`<br><img src="https://lh3.googleusercontent.com/d/1aUW1dN-SkDwFR840ASiVAw7eB7jHNmRJ=w120" width="48"> | 확실 | 보라 모서리 장식 |
| 오른쪽 위 반짝이 (빨강 = 전설 스페셜) | <img src="ui-mapping/shot_corner_red.png" width="140"> | `Atlas/Icon/Textures/Item/BG/Hero_L2_SP1.png`<br><img src="https://lh3.googleusercontent.com/d/1hL_EGBhPfVbs-qK74fMGEP0ZSiFyoExe=w120" width="48"> | 확실 | 빨강/주황 모서리 장식 |
| 선택된 영웅 금색 테두리 | <img src="ui-mapping/shot_card_selected.png" width="140"> | `Atlas/Icon/Textures/Item/BG/Atl_UI_Grade_Select.png`<br><img src="https://lh3.googleusercontent.com/d/1t9xpSgVQli-g6MEkvbq1qo8tTC4268nh=w120" width="48"> | 확실 | 카드와 같은 잎사귀 모양 금색 테두리 |
| 칸 안 역할 아이콘 (네모) | <img src="ui-mapping/shot_role.png" width="140"> | `Atlas/Icon/Textures/CharacterRoleType/RoleIcon_01.png`<br><img src="https://lh3.googleusercontent.com/d/1DjClN7upWFpAverWxfOBTblaj5GnNc7S=w120" width="48"><br>`Atlas/Icon/Textures/CharacterRoleType/RoleIcon_02.png`<br><img src="https://lh3.googleusercontent.com/d/1AmvuqQy4j-UHRM6zDBJiPAT70PM14-oF=w120" width="48"><br>`Atlas/Icon/Textures/CharacterRoleType/RoleIcon_03.png`<br><img src="https://lh3.googleusercontent.com/d/1m_g_pAyX5z-8nVd_7yS3_yVxt1WrMtmY=w120" width="48"><br>`Atlas/Icon/Textures/CharacterRoleType/RoleIcon_04.png`<br><img src="https://lh3.googleusercontent.com/d/17fBcntcwBNsq0IbbLjzm8nrvt3LGXWNN=w120" width="48"><br>`Atlas/Icon/Textures/CharacterRoleType/RoleIcon_05.png`<br><img src="https://lh3.googleusercontent.com/d/1nVEqfkAs9IDj5TQPUGVvYBzBPwkEgD2F=w120" width="48"> | 확실 | 01 공격(빨강 칼), 02 마법(파랑), 03 방어(갈색 방패), 04 지원(노랑 십자), 05 만능(보라 별). 07~11은 같은 색의 동그라미 버전 |
| 칸 안 잠금 | <img src="ui-mapping/shot_lock.png" width="140"> | `Atlas/Icon/Textures/Item/BG/ItemDetail_Lock.png`<br><img src="https://lh3.googleusercontent.com/d/1E1wYvEedZfav8axL_eZuI-VnZHbcfn4b=w120" width="48"> | 추정 | 작은 자물쇠. UI-Kit 폴더에도 Lock01~03 있음 |
| 별 (성급) | <img src="ui-mapping/shot_stars.png" width="140"> | `Atlas/Icon/Textures/Stars/Atl_Symbol_Star_S01.png`<br><img src="https://lh3.googleusercontent.com/d/1JpsWUCYX0WgTZOOWgDE7thEIoULLE0bw=w120" width="48"><br>`Atlas/Icon/Textures/Stars/Atl_Symbol_Star_S03.png`<br><img src="https://lh3.googleusercontent.com/d/1hsmzfmATicLr-6Rtwlv8ipgL4vwkJS-R=w120" width="48"><br>`Atlas/Icon/Textures/Stars/Atl_Symbol_Star_S05.png`<br><img src="https://lh3.googleusercontent.com/d/1jkdAHu1ilzDDArGF9lyBddY-9UUFRT-C=w120" width="48"> | 확실(색 단계는 추정) | S=작은 별(카드용), M=큰 별(정보 화면용). 00 빈 별, 01 노랑, 02~05 색 단계 |
| 각성 별 (보라) | <img src="ui-mapping/shot_awaken_stars.png" width="140"> | `Atlas/Icon/Textures/Stars/Atl_Symbol_Star_S01.png`<br><img src="https://lh3.googleusercontent.com/d/1JpsWUCYX0WgTZOOWgDE7thEIoULLE0bw=w120" width="48"><br>`Atl_Symbol_Star_S05.png`(분홍 테두리)<br><img src="https://lh3.googleusercontent.com/d/1jkdAHu1ilzDDArGF9lyBddY-9UUFRT-C=w120" width="48"><br>`Atl_Symbol_Star_S04.png`(파랑 테두리)<br><img src="https://lh3.googleusercontent.com/d/1eK2uFiH729s4u6arKnG1ey7XDUJ8HhqY=w120" width="48"> | 추정 (보라 파일 자체는 없음) | 보라로 칠해진 별 파일은 드라이브 어디에도 없음. 모양은 같고 안쪽만 노랑→보라로 바뀐 것이라 게임이 색을 입히는 것으로 보임. 웹에서는 S01(노랑 별)에 CSS `filter: hue-rotate(200deg) saturate(1.6) brightness(.88)` 로 보라를 만들고, 테두리 있는 별은 S05(분홍 테두리)·S04(파랑 테두리) 위에 그 보라 별을 82% 크기로 겹치면 캡처와 비슷함 (목업에서 확인함). 큰 별은 M01/M04/M05 로 같은 방식 |
| +5 강화, LV.30, 이름 글자 | - | - | 못 찾음 | 그림이 아니라 글자. 초록 글자/흰 글자 테두리를 CSS로 재현 |
| 스킬 아이콘 | <img src="ui-mapping/shot_skill.png" width="140"> | `02_Icon/SkillIcon_PC/Tex_Skill_1012101.png`<br><img src="https://lh3.googleusercontent.com/d/1pCLCZxalGu0595giJMJuvhf9J9G0Lwh0=w120" width="48"> | 확실 | 파일명 = Tex_Skill_{영웅번호 앞 5자리}{01~04}. 예시는 파이 스킬1 |
| 스킬 강화 표시 (왼쪽 위 초록 원) | <img src="ui-mapping/shot_skill.png" width="140"> | `Atlas/UI-Kit/Textures/Tex_Icon_Enchance_On.png`<br><img src="https://lh3.googleusercontent.com/d/1TL4T9GTGCuNUiQb4e_ObyR_RYQKp58vI=w120" width="48"><br>`Atlas/UI-Kit/Textures/Tex_Icon_Enchance_Off.png`<br><img src="https://lh3.googleusercontent.com/d/1tEZLoeWAecEWyPihDzISOKaQA7QbCcOs=w120" width="48"> | 확실 | On=강화됨(초록), Off=미강화(회색) |
| 선택된 스킬 보라 테두리 (각성) | - | `Atlas/Icon/Textures/Item/BG/Atl_UI-Item_SelectChange02.png`<br><img src="https://lh3.googleusercontent.com/d/1_ja-jp9ujubnxxOSmSlJ1xIIgZAm-wDP=w120" width="48"> | 추정 | 파랑/보라 네모 테두리. 색은 CSS로 맞춰야 할 수 있음 |
| 스탯 아이콘 (물공/방어/생명/속공/치확/치피) | <img src="ui-mapping/shot_stats.png" width="140"> | `Atlas/Icon/Textures/StatIcon/Tex_StatIcon_01.png`<br><img src="https://lh3.googleusercontent.com/d/1oFKSRywyozxTx8RYAkjzrwYu25HkeO_-=w120" width="48"><br>`Atlas/Icon/Textures/StatIcon/Tex_StatIcon_05.png`<br><img src="https://lh3.googleusercontent.com/d/1aDTDPB-pHhP_ua3OygYBfNfhpLaffyGV=w120" width="48"><br>`Atlas/Icon/Textures/StatIcon/Tex_StatIcon_07.png`<br><img src="https://lh3.googleusercontent.com/d/15jtGncbShYw_3u1vm40N6ymKCrZM-ksF=w120" width="48"><br>`Atlas/Icon/Textures/StatIcon/Tex_StatIcon_09.png`<br><img src="https://lh3.googleusercontent.com/d/17T3IBvXuE54gYrD7hUmZtoUb1zijLAK2=w120" width="48"><br>`Atlas/Icon/Textures/StatIcon/Tex_StatIcon_10.png`<br><img src="https://lh3.googleusercontent.com/d/1rJ_SWVJaaZ3aBNeVOWvmU0x6WsUw_m-T=w120" width="48"><br>`Atlas/Icon/Textures/StatIcon/Tex_StatIcon_11.png`<br><img src="https://lh3.googleusercontent.com/d/1k7XtOe3V9UgfMH8WRrc8AMpCbtmYzgU_=w120" width="48"> | 확실 | 순서대로 물공·방어·생명·속공·치확·치피. 03은 마법 공격력으로 보임 |
| 스킬/장비 탭 | <img src="ui-mapping/shot_tabs.png" width="140"> | `Atlas/UI-Kit/Textures/Atl_UI-Kit_01_Sprite_175.png`<br><img src="https://lh3.googleusercontent.com/d/11QUgcR410XkcPoD4drd2VdhUOE4uK4Y9=w120" width="48"><br>`Atlas/UI-Kit/Textures/Atl_UI-Kit_01_Sprite_207.png`<br><img src="https://lh3.googleusercontent.com/d/1zE0VDTRzfvSiaQwQyG_cdlcefCh7mFzt=w120" width="48"> | 추정 | 175=선택된 베이지 탭, 207=선택 안 된 어두운 탭. 작은 조각이라 늘려 써야 함 |
| 좌측 메뉴 아이콘 (성장/도감/코스튬/일러스트) | <img src="ui-mapping/shot_leftmenu.png" width="140"> | `Atlas/Contents/Textures/HeroInformation/Atl_HeroInfoMain_01_Sprite_11.png`<br><img src="https://lh3.googleusercontent.com/d/1_fGQhihA8DnaJN7MzZMZvpOXDRnmF0QB=w120" width="48"><br>`Atlas/Contents/Textures/HeroInformation/Atl_HeroInfoMain_01_Sprite_12.png`<br><img src="https://lh3.googleusercontent.com/d/1czdO231XH2LjdB1uZ6FA2q2wruBCfvcq=w120" width="48"><br>`Atlas/Contents/Textures/HeroInformation/Atl_HeroInfoMain_01_Sprite_26.png`<br><img src="https://lh3.googleusercontent.com/d/1N-M_iY-k9Kfedp1x7aIyvxT67Q5Tc9Y3=w120" width="48"><br>`Atlas/Contents/Textures/HeroInformation/Atl_HeroInfoMain_01_Sprite_14.png`<br><img src="https://lh3.googleusercontent.com/d/1Cl9rHd6Jova6bPg6iX7H3wdGuSeZYPJ4=w120" width="48"> | 확실 | 확대보기 아이콘은 못 찾음 |
| 동그란 버튼 바탕 | <img src="ui-mapping/shot_buttons.png" width="140"> | `Atlas/Contents/Textures/HeroInformation/Atl_HeroInfoMain_01_Sprite_27.png`<br><img src="https://lh3.googleusercontent.com/d/1vpIyTlF-OPNJxjszcjzvkSy6syedub7Z=w120" width="48"><br>`Atlas/Contents/Textures/HeroInformation/Atl_HeroInfoMain_01_Sprite_27_Pressed.png`<br><img src="https://lh3.googleusercontent.com/d/122LwndMQDgs5w_udeeUC73GLtAje6BI7=w120" width="48"><br>`Atlas/Contents/Textures/HeroInformation/Atl_HeroInfoMain_01_Sprite_44.png`<br><img src="https://lh3.googleusercontent.com/d/1iig13QBNPNfrylSnyuVVJp5bM0sK1Ulj=w120" width="48"> | 확실 | 27=기본(어두움), 27_Pressed=켜짐(금색, 잠금 버튼), 44=파란 통계 버튼 |
| 버튼 안 아이콘 (별/잠금/공유/통계) | <img src="ui-mapping/shot_buttons.png" width="140"> | `Atlas/Contents/Textures/HeroInformation/Atl_HeroInfoMain_01_Sprite_24.png`<br><img src="https://lh3.googleusercontent.com/d/1981GL0Q_4ZNgI87ddX6rljFbz7NHslWq=w120" width="48"><br>`Atlas/Contents/Textures/HeroInformation/Atl_HeroInfoMain_01_Sprite_19.png`<br><img src="https://lh3.googleusercontent.com/d/1-7Hm8MuJdn1NjueOMfPC6CYFElaL_ayY=w120" width="48"><br>`Atlas/Contents/Textures/HeroInformation/Atl_HeroInfoMain_01_Sprite_13.png`<br><img src="https://lh3.googleusercontent.com/d/13nvY7jsq-ZKa-jQ6fPhIsyO5udJOcmQC=w120" width="48"><br>`Atlas/Contents/Textures/HeroInformation/Atl_HeroInfoMain_01_Sprite_46.png`<br><img src="https://lh3.googleusercontent.com/d/1dxTyuvwv8W9o4FQRJCuYBhA6PMGCiURJ=w120" width="48"> | 확실 | 흰색 아이콘이라 색은 CSS로 |
| 이름판 장식 (좌우 다이아, 아래 날개) | <img src="ui-mapping/shot_nameplate.png" width="140"> | `Atlas/Contents/Textures/HeroInformation/Atl_HeroInfoMain_01_Sprite_0.png`<br><img src="https://lh3.googleusercontent.com/d/10veAqFYxeUM3GMJL75R0UI3jPzRmucs1=w120" width="48"><br>`Atlas/Contents/Textures/HeroInformation/Atl_HeroInfoMain_01_Sprite_1.png`<br><img src="https://lh3.googleusercontent.com/d/1KK8vdILf9jgUKW-Y3w8CG2VV8r5d7utG=w120" width="48"><br>`Atlas/Contents/Textures/HeroInformation/Atl_HeroInfoMain_01_Sprite_30.png`<br><img src="https://lh3.googleusercontent.com/d/19v_w9-4286n_oLOI7rwx-yQ_qMo1WLgm=w120" width="48"><br>`Atlas/Contents/Textures/HeroInformation/Atl_HeroInfoMain_01_Sprite_31.png`<br><img src="https://lh3.googleusercontent.com/d/1TFCvpBlLLadYdqeiVAWfEFt3AhoMFOqX=w120" width="48"> | 추정 | 0/1=이름판 테두리 선(양 끝 다이아), 30=반짝이, 31=천검 아래 날개 장식. 이름판 가운데 어두운 바탕과 '전설' 주황 라벨은 못 찾음 → CSS |
| A 검색 / 필터 / 보기 전환 버튼 | <img src="ui-mapping/shot_sort.png" width="140"> | `Atlas/Contents/Textures/HeroInformation/Atl_HeroInfoMain_01_Sprite_23.png`<br><img src="https://lh3.googleusercontent.com/d/1gMgLn_V1GbIyIAsHmbI3RQ-zUjA53KKF=w120" width="48"><br>`Atlas/UI-Kit/Textures/Atl_Filter_01_Check02.png`<br><img src="https://lh3.googleusercontent.com/d/1-nhHc9wSebD6WYXK8t6bLhFTqeqGVHrt=w120" width="48"><br>`Atlas/UI-Kit/Textures/Atl_common2_06.png`<br><img src="https://lh3.googleusercontent.com/d/11veoKFHO6Pz0gx7uc5t8UdVM3gP-vvbC=w120" width="48"> | 확실(필터는 추정) | 23=A+돋보기, Filter_01_*=깔때기, common2_06=네모 4칸 |
| 정렬 버튼 (등급/성급/레벨) | <img src="ui-mapping/shot_sort.png" width="140"> | `Atlas/UI-Kit/Textures/Atl_UI-Kit_01_Sprite_192.png`<br><img src="https://lh3.googleusercontent.com/d/1bcA3esiRQp6FIXaOBZJaPJ5vU91yIjrF=w120" width="48"> | 추정 | 어두운 둥근 막대. 화살표·글자는 CSS |
| 상단 뒤로가기 / ? 도움말 | <img src="ui-mapping/shot_back.png" width="140"> | `Atlas/UI-Kit/Textures/TopBar/Atl_UI-Kit_Top01_Sprite_10.png`<br><img src="https://lh3.googleusercontent.com/d/14fsRMRsj0ciUpnrh9HrLRVH2zVViXUAz=w120" width="48"><br>`Atlas/UI-Kit/Textures/Atl_UI-Kit_01_Sprite_116.png`<br><img src="https://lh3.googleusercontent.com/d/1p_PRQmiUqSA7JA2xvaHJY9S0hoh0MY_v=w120" width="48"> | 확실(? 는 추정) | Top01_10=다이아 뒤로가기. ? 는 흰색이라 금색은 CSS로 |
| 상단 재화 / 홈 / 더하기 | <img src="ui-mapping/shot_topright.png" width="140"> | `Atlas/Icon/Textures/Currency/Currency_502.png`<br><img src="https://lh3.googleusercontent.com/d/1bYsX2_cPlCE_9z1RjZV3UUhA7gD3zrYm=w120" width="48"><br>`Atlas/Icon/Textures/Currency/Currency_500.png`<br><img src="https://lh3.googleusercontent.com/d/1qpAOhOqj_k4TlptwYADGniR5bzmK97dU=w120" width="48"><br>`Atlas/UI-Kit/Textures/TopBar/Atl_UI-Kit_Top01_Sprite_12.png`<br><img src="https://lh3.googleusercontent.com/d/1R0ufCaWc1H0xIq2E2sAT2j-6lF-SB3NF=w120" width="48"><br>`Atlas/UI-Kit/Textures/TopBar/Atl_UI-Kit_Top01_Sprite_1.png`<br><img src="https://lh3.googleusercontent.com/d/1mbDD5VzU9wdOedDWddzU-GKpZSYIGHPL=w120" width="48"> | 확실(종 알림은 못 찾음) | 502=금화, 500=루비, Top01_12=홈, Top01_1=더하기 |
| 영웅 수 / 보관함 칸 (520/670, 88/500) | <img src="ui-mapping/shot_counters.png" width="140"> | - | 못 찾음 | 체크무늬 바탕과 사람·도끼 아이콘은 안 보임. CSS로 재현 |
| 레벨 바 (Max) | <img src="ui-mapping/shot_levelbar.png" width="140"> | - | 못 찾음 | UI-Kit 폴더 Atl_UI-Progress_01_* 가 후보지만 확인 못 함 |
| 배경 | - | `01_Common/BGA/Tex_BGA06.png`<br><img src="https://lh3.googleusercontent.com/d/1tjNdrhYPV3xFkuAfrxfAVQ8OMtqDhZCF=w120" width="48"> | 추정 | 캡처 배경은 3D 장면이라 그림이 없음. 비슷한 보라 그라데이션 |

## 못 찾은 것 (CSS로 재현 추천)
- 이름판 가운데 어두운 바탕, "전설" 주황 라벨, +5 / LV.30 / 이름 글자, 영웅 수·보관함 칸(체크무늬, 사람·도끼 아이콘), 종(알림) 아이콘, 확대보기 아이콘, 레벨 바(후보: `Atlas/UI-Kit/Textures/Atl_UI-Progress_01_*`), 3D 배경

## 확인된 것
- (구)세븐나이츠 칸 배경도 Grade04(금색/주황) 사용 (사용자 확인, 2026-12-01).

## 드라이브에 없는 최근 영웅: 포털 그림으로 대체할 때 차이 (2026-12-01 확인)

| 구분 | 드라이브 (게임 원본) | 포털 기존 그림 (`app/public/image/{영웅번호}.png`, 나무위키 파싱으로 추정) |
|---|---|---|
| 초상화 크기 | Card 256×256, Big 512×512 | 512×512 |
| 구도 | 얼굴 위주로 확대된 카드용 구도, 배경이 그림에 포함됨 | 상반신 전신 일러스트, 배경 투명 |
| 그림체 | 공식 일러스트 | 같은 공식 일러스트 (화질 충분, 흐림 없음) |
| 스킬 아이콘 | `Tex_Skill_*.png` 128×128 | **이미 게임 원본과 같은 파일** (`app/public/image/skills/Tex_Skill_*.png`, 128×128). 선란·하연 스킬도 있음 → 차이 없음 |

대체 방법 메모:
- 화질은 문제 없음. 차이는 **구도와 배경**뿐임.
- 카드 칸에 넣을 때는 포털 그림을 얼굴 쪽으로 확대·위치 조정(CSS `object-fit: cover` + `object-position: 50% 15%` 정도)하고, 뒤에 등급 배경(`Hero_L2_Grade04` 등)을 깔면 게임 카드와 비슷해짐. 영웅마다 얼굴 위치가 달라 일부는 위치값을 따로 줘야 할 수 있음.
- 드라이브에 있는 영웅도 한 가지 방식으로 통일하려면, 전부 포털 그림 + 위 방식으로 쓰는 편이 섞여 보이지 않음 (드라이브 카드는 배경이 그림에 박혀 있어서 등급 배경과 겹침).

## 영웅 카드 실측 (캡처 원본 3120×1440 기준, 2026-12-01)

로지·쥬리 카드로 잼. 영웅 그림은 드라이브 카드 그림을 캡처에 자동으로 겹쳐 맞춰서 배율과 위치를 구함(일치도 0.85).

| 항목 | 측정값 (원본 px) | 카드 너비 대비 | 목업 적용 |
|---|---|---|---|
| 카드 크기 | 202 × 254 (가로:세로 = 0.80) | 100% | 202×254로 그린 뒤 화면 배율 0.641로 축소 |
| 카드 간격 | 왼쪽 끝끼리 221.4 (틈 약 19) | 109.6% | 같음 |
| 바깥 얇은 테두리 | 카드보다 왼쪽 7, 오른쪽 9~12, 아래 8 바깥 / 약 2px, 연분홍 반투명 | | CSS 선 |
| 카드 배경 (층 나눔) | `Hero_L2_Grade04` (211×430) 한 장 안에 ① 바깥 금색 고리(2px) ② 5px 빈틈 ③ 안쪽 주황 배경 + 아래 검은 이름 띠(나침반 무늬)가 다 들어 있음. 카드 둘레 전체의 얇은 금색 선은 이 그림의 바깥 고리. 반짝이(SP1/SP2, 128×129)에도 오른쪽 위 모서리 부분만 더 밝은 금색 선 조각이 들어 있음(왼쪽·아래 선은 없음). 드라이브 Item/BG 폴더에 테두리만 따로 있는 파일은 없음(`Hero_L2_GradeEmpty01`의 테두리는 G04와 같은 픽셀). 캡처(선택 안 된 카드): 고리 선 중심 x -8.5~199.5, y 0.5~264 / 안쪽 배경 x 0.5~192.5, y 7.5~255 (사방 여백 약 7~9px, 가운데 정렬) | | G04를 금색 고리 / 안쪽(주황 배경+검은 띠) 두 장으로 나눔(고리 픽셀만 골라 지워서 나눔). 두 장 모두 원본과 같은 방법으로 늘림: 가로는 원본 그대로(211), 세로는 위 70·아래 62줄은 그대로 두고 가운데만 줄여 267.5로. 그래서 모서리 곡선이 서로 평행하고 여백이 사방 같음. 9분할 대신 미리 늘린 그림을 써서 조각 이음새 줄이 안 생김. 위치 (-10,-1). 영웅 그림은 안쪽 배경 그림(G04innerC)을 마스크로 써서 똑같은 모양으로 잘림 + 위에서 207 아래는 잘라 냄. (예전처럼 둥글기 숫자로 자르면 배경 곡선과 어긋나, 모서리에 그림이 있는 영웅(파이·겔리두스·델론즈·데이지)만 배경 밖으로 삐져나옴. 비교: `ui-mapping/compare_clip.jpg`) |
| 모서리 | 왼쪽 위 약 43, 오른쪽 아래 약 33, 오른쪽 위 약 14, 왼쪽 아래 약 20 | | 같음 |
| 영웅 그림 원본 | 드라이브 Card(256×256) = 포털 그림(512×512)의 x 128~384, y 47~303 을 그대로 자른 것 (3명 확인, 일치도 0.97~0.99) | | 포털 그림을 같은 영역으로 잘라 씀 |
| 영웅 그림 배율 | 0.96배 → 246 × 246 | 121.7% | 같음 |
| 영웅 그림 위치 | 카드 왼쪽 위 기준 x −25, y −39 (왼쪽 25, 위 39, 오른쪽 약 19가 카드 밖으로 나가 잘림) | | 같음 |
| 영웅 그림 아래 끝 | 카드 위에서 207 (= 그림 정사각형의 아래 끝). 그 아래는 검은 이름 띠 | 81.4% (높이 대비) | 경계 흐림 없이 자르고, 그 아래는 G04 원래 검은 띠 그림(나침반 무늬 포함) |
| 오른쪽 위 반짝이 | `Hero_L2_SP1/SP2` (129×128)를 1.32배 → 170 × 169, 카드 오른쪽 위에 딱 붙임 | 84% | 같음 |
| 반짝이 빛 | 사용자 결정: 빛은 오른쪽 위 반짝이 아이콘 주변 작은 영역에만. 일러스트와 배경은 원래 색 그대로 | | 반짝이 그림(SP)을 아이콘 중심(가로 87%, 세로 12%)에서 원형으로 잘라 바깥 안개 부분을 지움 + 아이콘 둘레에 작은 빛(카드의 약 22% 반경) (비교: `ui-mapping/compare_glow.jpg`) |
| 잠금 | 카드 x 8, y 107, 30 크기 | | 사용자 요청으로 목업에서 뺌 |
| 역할 아이콘 | 카드 x 3, y 150, 50 크기 | | 같음 |
| 이름 | 글자 위 끝 y 218, 아래 끝 y 244 (글자 높이 약 27), 가운데 정렬 | | 글자 크기 31, y 215에서 시작 → 실제 글자 217~245 (오차 1px). 가로는 안쪽 배경(0.5~192.5) 기준 가운데 |
| 선택 표시 | 캡처: 카드 둘레에 밝은 금색 선 + 바깥 빛 | | 사용자 요청: 별도 노란 테두리(`Atl_UI_Grade_Select`) 대신 카드 금색 고리 자체를 밝게 하고 바깥으로 빛 번짐(CSS filter: brightness + drop-shadow 4겹) |

남은 차이:
- 카드 세로 길이는 다시 재보니 캡처와 1~2px 차이 (검은 띠 아래 끝 캡처 255, 목업 253). 예전에 적은 8px 차이는 이름·띠 수정 후 없어짐.
- 캡처의 파이·밀리아·선란은 코스튬 등 다른 그림이라 포털 기본 그림과 얼굴이 다름. 배율·위치는 같음.
- 별, +5, LV, 잠금 아이콘은 요청대로 뺌.
- 금색 선과 안쪽 사이 여백(목업 실측, 카드 px): 왼쪽 5.5 / 오른쪽 5.5 / 위 5.5 / 아래 4.5 / 왼쪽 위 곡선 5.7 / 오른쪽 아래 곡선 5.1 (원본 G04 자체가 아래만 1px 좁음).

## 목업
- `ui-mapping/mockup-hero.html`: 캡처한 영웅 정보 화면 전체를 드라이브 조각 + 포털 영웅 그림 + CSS로 다시 만든 페이지. 그림이 모두 파일 안에 들어 있어 인터넷 없이 열림. 수치는 캡처 값을 그대로 씀. 가운데 캐릭터는 3D 대신 포털 일러스트.
- 캡처와 나란히 비교: `ui-mapping/compare_full.jpg`, `ui-mapping/compare_cards.jpg` (카드 2배 확대: 파이·로지·선란)

## 초월 표시 (pill)

- 게임 규칙(사용자 설명): 별을 둘러싼 테두리 = 초월. 1~6초월은 별 테두리가 하나씩 생기고(파랑), 6초월 이상은 초월 1당 별 테두리 하나가 붉게 바뀜. 최대 12초월.
- 캡처에서 읽은 값: 파이 0, 겔리두스 2, 쥬리 1, 로지 1, 밀리아 0, 선란 10, 코쵸우 시노부 7, 하연 7, 카마도 탄지로 6, 아가츠마 젠이츠 6 (로지·시노부·선란은 사용자 확인).
- 목업: 별 대신 카드 오른쪽 아래에 "N초" pill. 높이는 역할 아이콘의 보이는 네모(42.5px)와 같고 같은 줄(카드 기준 top 153.75)에 놓음, right 10, 글자 28. 각성 전 = 노란 별 색(캡처 실측 #FBCD20), 각성 후 = 보라 각성 별 색(캡처 실측 #A674F6). 0초도 표시(사용자 요청). 비교: `ui-mapping/compare_trans2.jpg`
- 목업 예시 값(캡처에 없는 영웅): 델론즈 12초, 녹스 3초(각성 전), 데이지 6초. 비교: `ui-mapping/compare_trans.jpg`

## 글꼴

- 목업 전체 글꼴: Pretendard (사용자 요청). npm `pretendard@1.3.9` 의 PretendardVariable.woff2 에서 목업에 쓰인 글자만 골라 파일 안에 넣음(약 +30KB) → 인터넷·설치 없이도 같은 글꼴. 비교: `ui-mapping/compare_font.jpg`
