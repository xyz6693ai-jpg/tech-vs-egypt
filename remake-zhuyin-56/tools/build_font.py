"""把粉圓體（Huninn，SIL OFL 1.1）縮成遊戲用到的字，存成 src/font.b64。
用法：npm pack @fontsource/huninn 解開後，python3 tools/build_font.py <package/files 資料夾>；需要 fonttools、brotli。"""
import sys, base64, io
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools import subset, merge
src = Path(__file__).parent.parent / 'src'
need = {ord(c) for f in ('data', 'art', 'ui', 'game', 'parent', 'audio', 'state') for c in (src / f'{f}.js').read_text('utf8') if ord(c) > 31}
need |= {ord(c) for c in '球寶弟妹哥姊小大安樂心平樂米豆妞皮阿美文宇軒恩希晴語悅子涵宸睿品翔'} | set(range(0x20, 0x7f))
tmp, got, parts = Path(sys.argv[2] if len(sys.argv) > 2 else '/tmp'), set(), []
for i, p in enumerate(sorted(Path(sys.argv[1]).glob('*.woff2'))):
    f = TTFont(p); want = (set(f.getBestCmap()) & need) - got
    if not want: continue
    o = subset.Options(); o.layout_features = []; o.hinting = False; o.drop_tables += ['GSUB', 'GPOS', 'GDEF', 'vhea', 'vmtx', 'BASE', 'DSIG', 'STAT', 'gasp']
    s = subset.Subsetter(o); s.populate(unicodes=want); s.subset(f); f.flavor = None
    q = tmp / f'part{i}.ttf'; f.save(q); parts.append(str(q)); got |= want
m = merge.Merger().merge(parts); m.flavor = 'woff2'; b = io.BytesIO(); m.save(b)
(src / 'font.b64').write_text(base64.b64encode(b.getvalue()).decode())
print(len(got), 'glyphs', len(b.getvalue()) // 1024, 'KB; missing:', ''.join(chr(c) for c in sorted(need - got)))
