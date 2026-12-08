# climate-explorers — 기후 탐사대 (6학년 사회 서·논술형 평가 게임)

## 무엇
6학년 사회 「세계의 기후와 다양한 생활모습」 서·논술형 평가를 학생이 게임처럼 푸는 웹앱. 9월 평가연수 산출물.
꼬꼬(sahoe-seonsul)처럼 다른 선생님이 시트 사본으로 자기 반 서버를 만들어 쓰게 바꿨다 (12/1 시작, 12/8 배포).

## 지금 상태 (2026-12-08)
- **배포됨**: 게임 https://skyang9838-hue.github.io/climate-explorers/ · 선생님 안내 `…/setup.html`. 공개 저장소 skyang9838-hue/climate-explorers (main).
- 템플릿 시트 「기후 탐사대 (우리 반용 사본)」 시트 `13pojh-KRt8zKiikW6dSEe_cK-fkTlobSufV18CvpVdo`, scriptId `1GFL4SLBJ-…TOh3okIe5ZVBYRd2`. `.clasp.json` 사본 = `2026 일지\…\평가연수 산출물\웹앱\템플릿 시트 clasp\`. 서버 코드(12/8 판) push 끝, 배포는 없음(사본용).
- 12/8 검증: 시험 전부 통과(`npm test -- --pw <playwright 폴더>`), Codex 2회 검토 지적 반영(Enter 두 번·제출 재시도·초안 복원·옛 탭이 제출 덮기·창 떠날 때 beacon 등).
- **남은 것 (사용자 손 필요)**:
  1. 템플릿 시트 공유 → "링크가 있는 모든 사용자: 뷰어" (안 하면 다른 선생님이 사본을 못 만듦)
  2. 안내대로 사본 하나 만들어 실제 설치 → 진짜 구글 서버로 등록·저장 확인 (clasp 임시 배포는 권한 허용 전이라 "액세스 거부됨"이었음)
  3. 안내 캡처 중 `i01-copy`(제목이 꼬꼬)·`a1-warning`·`a2-continue`(꼬꼬 권한 화면)는 실제 설치 때 다시 찍기. `i05-done`은 12/8 기후판으로 바꿈
  4. 개인 사이트 data.js 등록

## 배포 방법
- Pages = `gh-pages` 브랜치(= `web/` 폴더). gh 토큰에 workflow 권한이 없어 Actions(pages.yml)는 뺐다. 화면을 고치면:
  `git push origin main && git subtree split --prefix web -b gh-pages && git push -f origin gh-pages` (split 전에 `git branch -D gh-pages`)
- 서버를 고치면 템플릿에 `clasp push`만 (새 배포 만들지 말 것). 이미 사본을 만든 선생님 서버는 안 바뀐다.
- 알고 둔 빈틈: 같은 1초 안에 두 기기가 저장하거나, 저장 확인과 쓰기 사이(밀리초)에 선생님이 정렬하면 드물게 꼬일 수 있음 (락 없이 쓰는 설계라 감수).

## 주의
- **평가 원문(문항·자료·조건·반응지시어)은 한 글자도 바꾸지 않는다.** `tools/verify_text.py`로 대조. 기준본 = `G:\내 드라이브\2026 일지\5 사이드 프로젝트\9 초등 평가 전문가 양성 연수(끝)\평가연수 산출물\평가 연수 산출물_작성본.hwpx`.
- `src/` = 이미 수업에 쓴 옛 GAS 앱(학생 주소 `AKfycby-…ITNraQ`, 3개 학교 탭). **손대지 않는다.** 옛 시트도 그대로.
- `.clasp.json`·`배포 안내.md`(시트 ID·이메일)는 깃에 넣지 않는다. 원본은 `2026 일지\…\평가연수 산출물\`.
- 템플릿에 서버 코드를 고쳐 올릴 때 새 배포를 만들면 주소가 바뀐다 — 템플릿은 사본용이라 배포 없이 push만.
