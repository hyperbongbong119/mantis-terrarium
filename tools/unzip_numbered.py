# Downloads.zip 안의 PNG를 압축 목록 순서대로 a00.png, a01.png ... 로 풀기 (한글 파일 이름 깨짐 방지)
# 사용법: python3 tools/unzip_numbered.py Downloads.zip assets_in
import sys, os, zipfile
z = zipfile.ZipFile(sys.argv[1]); out = sys.argv[2]; os.makedirs(out, exist_ok=True)
for i, info in enumerate(z.infolist()):
    try: name = info.filename.encode('cp437').decode('utf-8')
    except Exception: name = info.filename
    open(os.path.join(out, f'a{i:02d}.png'), 'wb').write(z.read(info))
    print(f'a{i:02d}.png <- {name}')
