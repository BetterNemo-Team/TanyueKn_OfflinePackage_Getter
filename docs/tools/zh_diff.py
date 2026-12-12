#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""中文（以及全部双引号）字面量差集：判断「有没有新文案」。

用法：
    python docs/tools/zh_diff.py OLD.js NEW.js [--all]

默认只统计含中文的字面量（压缩包里的中文是 \\uXXXX，先解码再比）。
--all 时不限中文，输出全部字符串差集（容易被 contenthash、版本号污染，
一般只在上一步确认没有中文变化之后才用）。

注意：只匹配双引号，不要加单引号分支。压缩代码里字符串可能含撇号
（don't、'))），单引号正则会跨几十万字符乱配，产出大量假条目。
"""
import re
import sys
import collections


def decode(path):
    s = open(path, encoding='utf8', errors='replace').read()
    return re.sub(r'\\u([0-9a-fA-F]{4})', lambda m: chr(int(m.group(1), 16)), s)


def literals(path, zh_only=True):
    s = decode(path)
    c = collections.Counter()
    for m in re.finditer(r'"((?:[^"\\]|\\.){0,400})"', s):
        v = m.group(1)
        if zh_only and not re.search(r'[\u4e00-\u9fff]', v):
            continue
        c[v] += 1
    return c


def main():
    if len(sys.argv) < 3:
        print(__doc__)
        return 1
    zh_only = '--all' not in sys.argv[1:]
    a = literals(sys.argv[1], zh_only)
    b = literals(sys.argv[2], zh_only)
    label = '中文字面量' if zh_only else '字面量'
    print(f'{label}: OLD 条数 {sum(a.values())} / 唯一 {len(a)}    NEW 条数 {sum(b.values())} / 唯一 {len(b)}')
    new = [k for k in b if k not in a]
    gone = [k for k in a if k not in b]
    print(f'=== 新增 {len(new)}')
    for k in new[:200]:
        print('  +', k[:150])
    print(f'=== 消失 {len(gone)}')
    for k in gone[:200]:
        print('  -', k[:150])
    return 0


if __name__ == '__main__':
    sys.exit(main())
