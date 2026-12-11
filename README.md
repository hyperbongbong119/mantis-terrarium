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
