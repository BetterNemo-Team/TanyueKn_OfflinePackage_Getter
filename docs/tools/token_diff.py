#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""对指定模块对做「token 差集」：只看压缩器不会改的标识（属性名 + 字符串字面量）。

用法：
    python docs/tools/token_diff.py OLD.js NEW.js 18941:18941 56767:56767 32764:87020

每对写成 旧id:新id。适合在 split_modules.py 配对出改动模块后，逐个确认
「这个模块到底多了什么」。输出是新增/消失的属性名与字符串（去重、按字母序），
变量重命名的噪声在这里不存在。
"""
import re
import sys
import collections

BND = re.compile(r'[,{](\d{1,7}(?:e\d{1,3})?):function\(\s*e\s*,\s*t\s*,\s*n\s*\)\{')
PROP = re.compile(r'\.([A-Za-z_$][\w$]{2,})')
STR = re.compile(r'"((?:[^"\\]|\\.){0,200})"')


def modules(path):
    s = open(path, encoding='utf8', errors='replace').read()
    s = re.sub(r'\\u([0-9a-fA-F]{4})', lambda m: chr(int(m.group(1), 16)), s)
    raw = [(m.group(1), m.start()) for m in BND.finditer(s)]
    bounds = [p for _, p in raw] + [len(s)]
    out = {}
    for i, (mid, pos) in enumerate(raw):
        nid = str(int(float(mid))) if 'e' in mid else mid
        out[nid] = s[pos:bounds[i + 1]]
    return out


def toks(body):
    return ['P:' + x for x in PROP.findall(body)] + ['S:' + x for x in STR.findall(body)]


def main():
    if len(sys.argv) < 4:
        print(__doc__)
        return 1
    O = modules(sys.argv[1])
    N = modules(sys.argv[2])
    for pair in sys.argv[3:]:
        a, _, b = pair.partition(':')
        b = b or a
        if a not in O:
            print(f'{pair}: OLD 无模块 {a}')
            continue
        if b not in N:
            print(f'{pair}: NEW 无模块 {b}')
            continue
        ca = collections.Counter(toks(O[a]))
        cb = collections.Counter(toks(N[b]))
        new = sorted(set(cb - ca))
        gone = sorted(set(ca - cb))
        print(f'==== {a} -> {b}  体积 {len(O[a])} -> {len(N[b])} ({len(N[b]) - len(O[a]):+d})')
        print(f'  新增 {len(new)}:', new[:60])
        print(f'  消失 {len(gone)}:', gone[:60])
    return 0


if __name__ == '__main__':
    sys.exit(main())
