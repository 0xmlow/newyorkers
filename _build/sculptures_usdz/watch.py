import os, time, subprocess, sys
OUT, DST = sys.argv[1], sys.argv[2]; os.makedirs(DST, exist_ok=True)
seen = set()
while True:
    log = open(os.path.join(OUT, '_log.txt')).read() if os.path.exists(os.path.join(OUT, '_log.txt')) else ''
    done = 'DONE' in log
    oks = [l.split()[0] for l in log.splitlines() if ' ok ' in l]
    for i in oks:
        if i in seen: continue
        r = subprocess.run([sys.executable, 'pack.py', os.path.join(OUT, i + '.usdz'), os.path.join(DST, i + '.usdz')], capture_output=True, text=True)
        print(r.stdout.strip().splitlines()[-1] if r.stdout.strip() else 'PACKFAIL ' + i + ' ' + r.stderr[-300:], flush=True); seen.add(i)
    if done and all(i in seen for i in oks): print('ALLDONE', flush=True); break
    time.sleep(2)
