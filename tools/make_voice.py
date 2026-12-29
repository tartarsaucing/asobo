#!/usr/bin/env python3
"""アプリのセリフを VOICEVOX（ずんだもん）で音声ファイルにする。
使い方: VOICEVOX を起動して `python3 tools/make_voice.py`
アクセントを直すときは voice/fix.json に {"セリフ": "VOICEVOXのカナ記法"} を足して作り直す。
新しいセリフをゲームに足したら、下の phrases() にも足す（無いセリフは端末の声になる）。"""
import hashlib, io, json, os, subprocess, tempfile, urllib.parse, urllib.request, wave

BASE = 'http://127.0.0.1:50021'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def phrases():
    """(分類, アプリが読み上げる文字列, VOICEVOXに渡す文字列)"""
    for t, v in [('せいかい！', '正解！'), ('もういっかい', 'もう一回'), ('じょうず！', 'じょうず！'), ('やったね！', 'やったね！'),
                 ('ここから書いてね', 'ここから書いてね'), ('全部でいくつ？', '全部でいくつ？'), ('これは何時？', 'これは何時？'), ('これは何日？', 'これは何日？'),
                 ('おなじ どうぶつを つなごう', '同じ動物をつなごう'), ('どれを かく？', 'どれを書く？'), ('とけい', '時計'), ('カレンダー', 'カレンダー'),
                 ('はりを ぐるぐる まわしてね', '針をぐるぐる回してね'), ('すきな ところを さわってね', '好きな所を触ってね')]:
        yield 'あいさつ・案内', t, v
    units = {'個': ['いっこ', 'にこ', 'さんこ', 'よんこ', 'ごこ'], '本': ['いっぽん', 'にほん', 'さんぼん', 'よんほん', 'ごほん'],
             '匹': ['いっぴき', 'にひき', 'さんびき', 'よんひき', 'ごひき'], '台': ['いちだい', 'にだい', 'さんだい', 'よんだい', 'ごだい']}
    for n in ['みかん', 'りんご', 'えんぴつ', 'にんじん', 'いぬ', 'ねこ', 'くるま', 'バス', 'うさぎ', 'ぞう', 'らいおん', 'ぱんだ', 'かえる', 'ぺんぎん']:
        yield 'なまえ', n, n
    for u, reads in units.items():
        for n, r in enumerate(reads, 1):
            yield 'かず', r, f'{n}{u}'
    for u, reads in units.items():
        for a in (1, 2, 3):
            for b in range(1, min(3, 5 - a) + 1):
                yield 'たしざん', f'{a}たす{reads[b - 1]}', f'{a}たす{b}{u}'
    data = open(os.path.join(ROOT, 'games/hiragana-data.js'), encoding='utf-8').read()
    for c in json.loads(data[data.index('{'):data.rindex('}') + 1]):
        yield 'ひらがな', c, chr(ord(c) + 0x60)  # カタカナで渡す（「は」が「わ」にならないように）
    for n, r in enumerate(['ゼロ', 'イチ', 'ニ', 'サン', 'ヨン', 'ゴ', 'ロク', 'ナナ', 'ハチ', 'キュウ']):
        yield 'すうじ', str(n), r
    hours = ['じゅうにじ', 'いちじ', 'にじ', 'さんじ', 'よじ', 'ごじ', 'ろくじ', 'しちじ', 'はちじ', 'くじ', 'じゅうじ', 'じゅういちじ']
    mins = ['', 'ごふん', 'じゅっぷん', 'じゅうごふん', 'にじゅっぷん', 'にじゅうごふん', 'はん', 'さんじゅうごふん', 'よんじゅっぷん', 'よんじゅうごふん', 'ごじゅっぷん', 'ごじゅうごふん']
    for h, hr in enumerate(hours):
        for i, mr in enumerate(mins):
            yield 'とけい', hr + mr, f'{h or 12}時' + ('' if i == 0 else '半' if i == 6 else f'{i * 5}分')
    months = ['いちがつ', 'にがつ', 'さんがつ', 'しがつ', 'ごがつ', 'ろくがつ', 'しちがつ', 'はちがつ', 'くがつ', 'じゅうがつ', 'じゅういちがつ', 'じゅうにがつ']
    for i, m in enumerate(months, 1):
        yield 'カレンダー', m, f'{i}月'
    days = ('ついたち ふつか みっか よっか いつか むいか なのか ようか ここのか とおか じゅういちにち じゅうににち じゅうさんにち じゅうよっか じゅうごにち '
            'じゅうろくにち じゅうしちにち じゅうはちにち じゅうくにち はつか にじゅういちにち にじゅうににち にじゅうさんにち にじゅうよっか にじゅうごにち '
            'にじゅうろくにち にじゅうしちにち にじゅうはちにち にじゅうくにち さんじゅうにち さんじゅういちにち').split()
    for d in days:
        yield 'カレンダー', d, d
    for w, k in zip(['にち', 'げつ', 'か', 'すい', 'もく', 'きん', 'ど'], '日月火水木金土'):
        yield 'カレンダー', w + 'ようび', k + '曜日'

def post(path, body=None, **params):
    req = urllib.request.Request(f'{BASE}{path}?{urllib.parse.urlencode(params)}', method='POST',
                                 data=None if body is None else json.dumps(body).encode(), headers={'Content-Type': 'application/json'})
    return urllib.request.urlopen(req).read()

def main():
    speakers = json.load(urllib.request.urlopen(BASE + '/speakers'))
    sid = next(st['id'] for s in speakers if s['name'] == 'ずんだもん' for st in s['styles'] if st['name'] == 'ノーマル')
    fix_path = os.path.join(ROOT, 'voice/fix.json')
    fix = json.load(open(fix_path, encoding='utf-8')) if os.path.exists(fix_path) else {}
    table, listing = {}, []
    for group, key, text in phrases():
        if key in table:
            continue
        q = json.loads(post('/audio_query', text=text, speaker=sid))
        if key in fix:
            q['accent_phrases'] = json.loads(post('/accent_phrases', text=fix[key], speaker=sid, is_kana='true'))
        q.update(prePhonemeLength=0.05, postPhonemeLength=0.15, speedScale=0.95)
        name = hashlib.sha1(f'{sid} {key} {text} {fix.get(key, "")}'.encode()).hexdigest()[:10] + '.m4a'
        out = os.path.join(ROOT, 'voice', name)
        if not os.path.exists(out):
            with tempfile.NamedTemporaryFile(suffix='.wav') as tmp:
                tmp.write(post('/synthesis', q, speaker=sid)); tmp.flush()
                subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aac', tmp.name, out], check=True)
        table[key] = name
        kana = '/'.join(''.join(m['text'] + ("'" if i + 1 == p['accent'] else '') for i, m in enumerate(p['moras'])) for p in q['accent_phrases'])
        listing.append([group, key, kana])
    for f in os.listdir(os.path.join(ROOT, 'voice')):
        if f.endswith('.m4a') and f not in table.values():
            os.remove(os.path.join(ROOT, 'voice', f))
    with open(os.path.join(ROOT, 'common/voice.js'), 'w', encoding='utf-8') as f:
        f.write('// tools/make_voice.py が作るファイル。手で直さない\n// 音声: VOICEVOX:ずんだもん\n')
        f.write('window.VOICE = ' + json.dumps(table, ensure_ascii=False) + ';\n')
        f.write('window.VOICE_LIST = ' + json.dumps(listing, ensure_ascii=False) + ';\n')
    print(len(table), 'phrases')

main()
