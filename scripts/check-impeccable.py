#!/usr/bin/env python3
"""
Fail CI if impeccable reports any findings outside waived rules.
Waivers are declared in .impeccable.json.
"""
import json, sys, os

out_path = '/tmp/imp.json'
waiver_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), '.impeccable.json')

try:
    with open(out_path) as f:
        raw = f.read().strip()
    # Impeccable prints [] when clean. Empty output means it never ran.
    findings = json.loads(raw)
except (FileNotFoundError, json.JSONDecodeError) as e:
    print(f'check-impeccable: could not read findings: {e}')
    sys.exit(1)

# Load waived rules
waived_rules = set()
try:
    with open(waiver_path) as f:
        config = json.load(f)
    for w in config.get('waivers', []):
        waived_rules.add(w['rule'])
except FileNotFoundError:
    pass

from collections import Counter
all_counts = Counter(f['antipattern'] for f in findings)
failing = {k: v for k, v in all_counts.items() if k not in waived_rules}
waived  = {k: v for k, v in all_counts.items() if k in waived_rules}

if waived:
    print(f'  waived: {dict(waived)}')

if failing:
    print(f'FAIL: {sum(failing.values())} impeccable findings (non-waived):')
    for rule, count in sorted(failing.items(), key=lambda x: -x[1]):
        print(f'  {count:4d}  {rule}')
    sys.exit(1)

total = sum(all_counts.values())
print(f'  impeccable: {total} total findings, {sum(waived.values())} waived, 0 failing')
