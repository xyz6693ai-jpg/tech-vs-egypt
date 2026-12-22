"""產生 src/homophones.js：常用字 → 注音，用來判斷語音辨識結果「聽起來像不像」。
需要：pip install pypinyin。字的範圍取 Big5 常用字區（5401 字）。"""
from collections import defaultdict
from pathlib import Path
from pypinyin import pinyin, Style
chars = []
for hi in range(0xA4, 0xC7):
    for lo in list(range(0x40, 0x7F)) + list(range(0xA1, 0xFF)):
        if hi == 0xC6 and lo > 0x7E: continue
        try: chars.append(bytes([hi, lo]).decode('big5'))
        except UnicodeDecodeError: pass
chars += list('媽嬤喔欸冇蝟')
ZH = set('ㄅㄆㄇㄈㄉㄊㄋㄌㄍㄎㄏㄐㄑㄒㄓㄔㄕㄖㄗㄘㄙㄚㄛㄜㄝㄞㄟㄠㄡㄢㄣㄤㄥㄦㄧㄨㄩˊˇˋ˙')
table = defaultdict(list)
for c in dict.fromkeys(chars):
    for r in pinyin(c, style=Style.BOPOMOFO, heteronym=True)[0]:
        r = r.replace('ㄭ', '')
        if r and set(r) <= ZH and r != c:
            table[r.replace('˙', '')].append(c)
out = ' '.join(f"{k}{''.join(dict.fromkeys(v))}" for k, v in sorted(table.items()))
Path(__file__).parent.parent.joinpath('src/homophones.js').write_text(
    '// 由 tools/gen_homophones.py 產生：每段「注音＋所有唸這個音的常用字」\nconst HOMOPHONES = `' + out + '`;\n', encoding='utf8')
print(len(chars), 'chars', len(table), 'syllables', len(out.encode()), 'bytes')
