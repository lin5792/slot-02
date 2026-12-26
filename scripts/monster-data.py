# 몬스터 정본 md → 앱 데이터 JSON.
# 사용: python3 scripts/monster-data.py <habit-quest-art 폴더>   (결과: src/monster/data.json)
# 정본: monster-trees.md(종족 진화 별), monster-fusions.md(혼혈 별), mapgen/hex.json(종족 배치)
import json, re, sys, os

ART = sys.argv[1]
OUT = os.path.join(os.path.dirname(__file__), '..', 'src', 'monster', 'data.json')

def parse_trees(path):
    races = []; cur = None; ind = None; stack = []
    for line in open(path, encoding='utf-8'):
        line = line.rstrip('\n')
        if line.startswith('### '):
            cur = {'race': line[4:].strip(), 'inds': []}; races.append(cur); continue
        if line.startswith('#### '):
            nm, mo, rk = [x.strip() for x in line[5:].split('|')]
            ind = {'st': 1, 'n': nm, 'm': mo, 'r': rk, 'c': '', 'k': [], 't': '', 'f': ''}
            cur['inds'].append(ind); stack = [ind]; continue
        m = re.match(r'^( *)- (\d+) (.+)$', line)
        if m and ind:
            depth = len(m.group(1)) // 2 + 1
            f = [x.strip() for x in m.group(3).split('|')] + ['', '']
            nm, mo, c, tt, fm = f[:5]
            node = {'st': int(m.group(2)), 'n': nm, 'm': mo, 'c': c, 't': tt, 'f': fm, 'k': []}
            stack = stack[:depth]; stack[-1]['k'].append(node); stack.append(node)
    return races

def parse_fusions(path):
    out = []; cur = None; sec = ''
    for ln in open(path, encoding='utf-8'):
        ln = ln.rstrip('\n')
        if ln.startswith('## '): sec = {'이웃': 'n', '먼 다리': 'l'}.get(ln[3:].strip(), '')
        elif ln.startswith('### '):
            a, b = [x.strip() for x in ln[4:].split('×')]; cur = [a, b, sec, []]; out.append(cur)
        elif ln.startswith('- ') and cur:
            parts = [x.strip() for x in ln[2:].split('|')]; st, nm = parts[0].split(' ', 1)
            parts += [''] * (5 - len(parts))
            cur[3].append([int(st), nm, parts[1], parts[2], parts[3], parts[4]])
    return out

def cmp(n):
    return [n['st'], n['n'], n['m'], n['c'], [cmp(k) for k in n['k']], n.get('t', ''), n.get('f', '')]

TR = parse_trees(os.path.join(ART, 'monster-trees.md'))
FU = parse_fusions(os.path.join(ART, 'monster-fusions.md'))
HEX = json.load(open(os.path.join(ART, 'mapgen', 'hex.json'), encoding='utf-8'))
D = [[r['race'], [[i['r']] + cmp(i) for i in r['inds']]] for r in TR]

# 극한 진화: 규칙 생성 (monster-starmap-design.md 4-1, monster-extremes.md와 같은 규칙)
XC = {'최고': '정점에 선', '아침': '새벽을 여는', '밤': '달을 삼킨', '연속': '끝나지 않는', '복귀': '몇 번이고 일어서는',
      '갱신': '한계를 부순', '메모': '모든 것을 새긴', '기본': '흔들림 없는'}
XN = {1: '신성', 4: '투사', 7: '용사'}
RB = lambda st: 1 if st <= 3 else 4 if st <= 6 else 7 if st <= 9 else 10 if st <= 12 else 13
def ext(st, c, tt):
    k, _, v = (c or '기본').partition(' ')
    title = f"{XC[k]} {tt}" if tt else f"{XC[k]} {XN.get(RB(st), '')}".strip()
    cond = f"{k} {int(v) * 2}" if v else f"연속 {st * 3}"
    return [title, cond]
EXT = {}
def walk(n):
    EXT[n['n']] = ext(n['st'], n['c'], n['t']); [walk(k) for k in n['k']]
for r in TR:
    for i in r['inds']: walk(i)
for a, b, t, fs in FU:
    for f in fs: EXT[f[1]] = ext(f[0], f[3], f[4])

json.dump({'races': D, 'fusions': FU, 'hex': HEX, 'ext': EXT}, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('races', len(D), 'inds', sum(len(r[1]) for r in D), 'fusions', sum(len(x[3]) for x in FU), 'ext', len(EXT), 'bytes', os.path.getsize(OUT))
