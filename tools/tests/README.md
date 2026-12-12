# v3.2 핀셋 먹이주기 테스트 (Playwright)

```bash
npm i -D playwright && npx playwright install chromium   # 처음 한 번
cd game && python3 -m http.server 8765 &                  # 이 브랜치 게임
node tools/tests/tw.js       # 데스크톱: 마우스 끌기·탭 유도·놓기 버튼·키보드·Esc/취소 무과금·성공 1회 과금·하트 비충돌·배부름/잠금/동전 부족·자동 낚아채기·사진기 강조·새로고침 유지
node tools/tests/twm.js      # 아이폰 13 터치 에뮬레이션: 탭 시작·탭 유도·끝 탭 놓기·터치 드래그 후 손 떼기·엉뚱한 곳 떼기·취소
node tools/tests/rm.js       # 움직임 줄이기: 흔들림·번쩍임·버튼 깜빡임 꺼짐
# v3.1 저장 호환: main(96e43ea)을 다른 폴더에 받아 8766 포트로 띄운 뒤
git worktree add ../mantis-main 96e43ea && (cd ../mantis-main/game && python3 -m http.server 8766 &)
node tools/tests/save31.js   # v3.1에서 저장 → v3.2에서 불러오기·핀셋 먹이·다시 저장 → v3.1로 되돌려 열기
```
스크린샷은 `OUT` 폴더(기본: 임시 폴더)에 저장돼요. 테스트는 브라우저 localStorage를 지우므로 실제 플레이 브라우저가 아닌 Playwright 브라우저에서만 돌려요.

## v3.3
```bash
node tools/tests/snd.js      # 첫 제스처 전 무음, OGG 적용, 중복 루프 없음, 음소거/음악/효과 따로, 슬라이더, 탭 숨김, 낮↔밤 전환·루프 이음새 음량, 사냥 소리 순서, 에셋 차단 시 합성
node tools/tests/v33.js      # 낮/밤 캡처, 초파리 프레임, 움직임 줄이기에서 새 효과 꺼짐, 핀셋 첫 안내
git worktree add ../mantis-v32 9506905 && (cd ../mantis-v32/game && python3 -m http.server 8766 &)
node tools/tests/save32.js   # v3.2 저장 → v3.3 → 다시 저장 → v3.2로 되돌려 열기
```
