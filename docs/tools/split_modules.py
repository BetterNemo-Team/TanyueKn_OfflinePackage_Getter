#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""按 webpack 模块切包、配对、定位真正改动/新增的模块。

用法：
    python docs/tools/split_modules.py OLD.js NEW.js [--dump ID ...]

输出：
  1. 模块总数、正文完全相同数
  2. 只在 OLD / 只在 NEW 出现的 id（按体积降序）
  3. 用内容相似度（属性名 + 字符串的 Jaccard）配对「重编号 / 被复用」的模块
  4. 判定为「真新增」的模块清单

两个必须注意的点（都是 1.8.57 踩出来的）：
  * 模块 id 可能写成科学计数法（48000 → 48e3）。正则只写 \\d+ 会把它的正文
    并进前一个模块，导致改动归错模块。这里统一归一成十进制。
  * 模块 id 会被复用（旧 86322 的内容搬去 868，86322 被新模块占用），
    所以「同 id 体积变化」不能当改动判据，要按内容配对。
"""
import re
import sys
import collections

BND = re.compile(r'[,{](\d{1,7}(?:e\d{1,3})?):function\(\s*e\s*,\s*t\s*,\s*n\s*\)\{')
PROP = re.compile(r'\.([A-Za-z_$][\w$]{2,})')
STR = re.compile(r'"((?:[^"\\]|\\.){0,200})"')


def norm_id(raw):
    return str(int(float(raw))) if 'e' in raw else raw


def read(path):
    s = open(path, encoding='utf8', errors='replace').read()
    # 中文是 \uXXXX，解出来再做字符串差集；解码不改变长度语义，位置仍可用
    return re.sub(r'\\u([0-9a-fA-F]{4})', lambda m: chr(int(m.group(1), 16)), s)


def modules(path):
    s = read(path)
    starts = [(norm_id(m.group(1)), m.start()) for m in BND.finditer(s)]
    bounds = [p for _, p in starts] + [len(s)]
    return {starts[i][0]: s[starts[i][1]:bounds[i + 1]] for i in range(len(starts))}


def tokens(body):
    return collections.Counter(PROP.findall(body) + STR.findall(body))


def jaccard(a, b):
    ka, kb = set(a), set(b)
    if not ka or not kb:
        return 0.0
    return len(ka & kb) / len(ka | kb)


def main():
    args = [x for x in sys.argv[1:] if not x.startswith('--')]
    if len(args) < 2:
        print(__doc__)
        return 1
    old_path, new_path = args[0], args[1]
    O = modules(old_path)
    N = modules(new_path)
    print(f'模块数: OLD {len(O)} / NEW {len(N)}')

    # 1. 正文完全相同
    by_body = collections.defaultdict(list)
    for mid, body in N.items():
        by_body[body].append(mid)
    pairs = {}
    used_new = set()
    for mid, body in O.items():
        cand = [x for x in by_body.get(body, []) if x not in used_new]
        if cand:
            pairs[mid] = cand[0]
            used_new.add(cand[0])
    print(f'正文完全相同: {len(pairs)} 对')

    rest_old = [m for m in O if m not in pairs]
    rest_new = [m for m in N if m not in used_new]
    print(f'未配对: OLD {len(rest_old)} / NEW {len(rest_new)}')

    # 2. 只在单侧出现的 id
    only_old = [m for m in rest_old if m not in N]
    only_new = [m for m in rest_new if m not in O]
    print('\n=== 只在 OLD 出现（被重编号/删除）')
    for m in sorted(only_old, key=lambda x: -len(O[x])):
        print(f'  - {m}  {len(O[m])} B')
    print('=== 只在 NEW 出现（新增/承接重编号）')
    for m in sorted(only_new, key=lambda x: -len(N[x])):
        print(f'  + {m}  {len(N[m])} B')

    # 3. 内容相似度配对
    ot = {m: tokens(O[m]) for m in rest_old}
    nt = {m: tokens(N[m]) for m in rest_new}
    print('\n=== 相似度配对（Jaccard > 0.5）')
    claimed = set()
    for m in sorted(rest_old, key=lambda x: -len(O[x])):
        best = None
        for nm in rest_new:
            if nm in claimed:
                continue
            score = jaccard(ot[m], nt[nm])
            if best is None or score > best[1]:
                best = (nm, score)
        if best and best[1] > 0.5:
            claimed.add(best[0])
            print(f'  OLD {m}({len(O[m])}) ~ NEW {best[0]}({len(N[best[0]])}) '
                  f'jac={best[1]:.2f} delta={len(N[best[0]]) - len(O[m]):+d}')
        else:
            print(f'  OLD {m}({len(O[m])}) -> 未匹配到（真删除或整体重写）')

    # 4. 真新增
    fresh = [m for m in rest_new if m not in claimed]
    print(f'\n=== 真新增 {len(fresh)} 个（未配对且与任何旧模块相似度 <= 0.5）')
    for m in sorted(fresh, key=lambda x: -len(N[x])):
        body = N[m]
        zh = [x for x in STR.findall(body) if re.search(r'[\u4e00-\u9fff]', x)]
        exps = re.findall(r'([A-Za-z_$][\w$]{2,}):function\(\)\{return', body)
        print(f'  + {m}  {len(N[m])} B  exports={exps[:6]}')
        if zh:
            print('      文案:', zh[:4])
    return 0


if __name__ == '__main__':
    sys.exit(main())
