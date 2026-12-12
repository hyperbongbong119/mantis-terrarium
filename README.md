# 사마귀 테라리움

픽셀 아트 사마귀 키우기 + 사마귀 52종 수집 게임 (초등학생용, 웹 브라우저).

## 실행하기
```bash
cd game
python3 -m http.server 8000
# 브라우저에서 http://localhost:8000 열기
```
(`index.html`을 그냥 더블클릭해도 대부분 돌아가지만, 글꼴까지 제대로 보려면 위처럼 여는 게 좋아요.)

## 폴더
- `game/` — 게임 (index.html + js + 글꼴)
- `docs/기획서.md` — 전체 기획·밸런스·화면 구성·다음 할 일
- `docs/에셋요청서.md` — 그림/소리를 외부에서 만들 때 넘겨줄 주문서
- `docs/참고출처.md` — 참고한 오픈소스와 라이선스
- `game/assets/sprites.png`, `game/assets/bg/` — 받은 픽셀 에셋에서 잘라 줄인 스프라이트·배경 (만드는 법은 아래)
- `tools/` — 에셋 아틀라스를 게임용으로 자르는 스크립트

## 고치기 쉬운 곳
- 밸런스(가격·확률·보상): `game/js/data.js`의 `PREY`, `EGGS`, `STAGES`, `DECOR`
- 사마귀 추가: `game/js/data.js`의 `SPECIES`에 한 줄 추가하면 그림이 자동으로 생겨요
- 처음부터 다시: 게임 안 `?` → `처음부터 다시 하기`

## 먹이 주는 법 (v3.2)
- 먹이 선반 맨 앞에서 `간편`(톡 떨어뜨리기) / `핀셋`(직접 먹여 주기)을 골라요.
- 핀셋: 테라리움을 눌러 먹이를 집고 → 사마귀 앞까지 끌거나 톡톡 눌러 옮기고 → 노랗게 반짝하면 손을 떼요 (또는 `놓기` 버튼·스페이스). 키보드: Enter 집기, 화살표 이동, Esc 내려놓기.
- 동전은 놓는 순간 한 번만 나가요. 취소하거나 엉뚱한 곳에서 떼면 그대로예요.

## 테스트 (v3.2에서 실제로 돌린 것)
Playwright 스크립트(`tools/tests/`)로 데스크톱 마우스·키보드, 아이폰 터치 에뮬레이션, 움직임 줄이기, v3.1 저장 불러오기→다시 저장을 확인했어요. 결과는 브랜치 커밋 메시지와 `docs/기획서.md` 6-4 참고.

## v3.3 소리·빛
- 숲 낮/밤 조명, 낮·밤 배경 음악(첫 터치 뒤부터), 사냥 소리 리듬. `?` → **소리 듣기**에서 음악/효과 크기, 소리·음악 미리 듣기, 장면 낮/밤 고르기.
- 음악·효과음을 WAV로 뽑아 듣기: `node tools/export_audio.js <폴더>` (서버 8765 실행 중일 때)
- 테스트: `tools/tests/snd.js`(소리), `tools/tests/save32.js`(v3.2 저장 호환), 나머지는 `tools/tests/README.md`

## 받은 에셋 다시 만들기
```bash
pip install pillow numpy scipy
python3 tools/unzip_numbered.py Downloads.zip assets_in   # a00.png ~ a30.png
# 두 번째로 받은 시트: 사마귀 동작 → assets_in/b00.png, 효과 → assets_in/b01.png 로 복사
python3 tools/build_assets.py assets_in                    # sprites.png, js/sprites.js, assets/bg/*.png 생성
```
원본 zip(약 100MB)은 저장소에 넣지 않았어요.

## 라이선스
- 글꼴: 갈무리(Galmuri) — SIL Open Font License 1.1 (`game/assets/Galmuri-OFL.md`)
- 사마귀·대부분의 그림·소리는 코드로 직접 생성
- `game/assets/sprites.png`, `game/assets/bg/*`: 프로젝트 주인이 제공한 AI 생성 픽셀 에셋(Gemini)을 줄여서 사용
- 그림 기법·연출 참고: [Codixel](https://github.com/mankidev/codixel) (MIT), [pixelfx](https://github.com/patch-gg/pixelfx) (MIT) → 자세한 내용은 `docs/참고출처.md`
