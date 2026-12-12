#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""定位某个字符串落在哪个 webpack 模块里。

用法：
    python docs/tools/locate_string.py BUNDLE.js "关键词模型初始化中" "关闭更新公告"

适合「先看到新文案，再反查功能位置」这类最省事的起点。
注意模块 id 的科学计数法（48e3）必须一并归一，否则会把后面的模块并进前一个，
定位结果会指向错误的 id。
"""
import re
import sys

BND = re.compile(r'[,{](\d{1,7}(?:e\d{1,3})?):function\(\s*e\s*,\s*t\s*,\s*n\s*\)\{')


def main():
    if len(sys.argv) < 3:
        print(__doc__)
        return 1
    path = sys.argv[1]
    s = open(path, encoding='utf8', errors='replace').read()
    s = re.sub(r'\\u([0-9a-fA-F]{4})', lambda m: chr(int(m.group(1), 16)), s)
    raw = [(m.group(1), m.start()) for m in BND.finditer(s)]
    bounds = [p for _, p in raw] + [len(s)]
    mods = []
    for i, (mid, pos) in enumerate(raw):
        nid = str(int(float(mid))) if 'e' in mid else mid
        mods.append((nid, s[pos:bounds[i + 1]]))
    for key in sys.argv[2:]:
        hits = [(mid, body.count(key)) for mid, body in mods if key in body]
        print(repr(key), '->', hits[:12] or '未命中')
    return 0


if __name__ == '__main__':
    sys.exit(main())
