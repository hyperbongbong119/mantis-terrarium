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

## 고치기 쉬운 곳
- 밸런스(가격·확률·보상): `game/js/data.js`의 `PREY`, `EGGS`, `STAGES`, `DECOR`
- 사마귀 추가: `game/js/data.js`의 `SPECIES`에 한 줄 추가하면 그림이 자동으로 생겨요
- 처음부터 다시: 게임 안 `?` → `처음부터 다시 하기`

## 라이선스
- 글꼴: 갈무리(Galmuri) — SIL Open Font License 1.1 (`game/assets/Galmuri-OFL.md`)
- 나머지 그림·소리는 코드로 직접 생성
- 그림 기법·연출 참고: [Codixel](https://github.com/mankidev/codixel) (MIT), [pixelfx](https://github.com/patch-gg/pixelfx) (MIT) → 자세한 내용은 `docs/참고출처.md`
