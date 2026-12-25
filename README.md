# KanColle Korean Patch (KCCP)

칸코레 게임 화면의 글과 그림을 한국어로 바꾸는 패치입니다. [KanColle English Patch](https://github.com/Oradimi/KanColle-English-Patch-KCCP) 와 같은 KCCacheProxy 모드 형식입니다.

- 글: 함선 · 장비 · 임무 이름과 설명, 메뉴와 안내문, 새 함선을 얻었을 때의 대사
- 그림: 모항 · 편성 · 보급 · 개장 · 입거 · 공창 · 출격 · 전투 · 임무 · 아이템 화면 등의 글자가 든 그림
- 글꼴: 한글은 Pretendard 로, 숫자 · 영문 · 일본어는 게임 글꼴 그대로

아직 번역이 없는 글과 게임이 새로 바꾼 그림은 일본어 원본 그대로 나옵니다.

## 쓰는 법

- KCCacheProxy: 이 저장소를 받아 `KR-patch.mod.json` 을 모드로 추가합니다.

## 구성

- `KR-patch.mod.json` — 이름과 버전
- `KR-patch/kcs2/js/main.js/` — 글 사전(`ignore-raw_text_translations`, `ignore-raw_text_translations_regex`)과 게임 안에서 도는 스크립트
- `KR-patch/kcs2/img/`, `KR-patch/kcs2/resources/` — 그림. 폴더 이름이 게임 파일 경로이고, 그 안의 `original` 과 같은 그림을 `patched` 로 바꿉니다.

함선 · 장비 · 임무 번역은 KC3改 의 한국어 번역을 바탕으로 했습니다. 스크립트는 KanColle English Patch 의 것을 바탕으로 했습니다.
