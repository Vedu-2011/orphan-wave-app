"""Build data/published_arrivals.csv from raw/published only. Run: python3 -I scripts/published/build_published.py
(PDF .txt files come from pdf2txt.py, PyMuPDF get_text(sort=True).)"""
import csv, re, os, collections, importlib.util
from datetime import datetime, timedelta
B = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sp = importlib.util.spec_from_file_location('ntwc_rows', B + '/scripts/published/ntwc_rows.py')
N = importlib.util.module_from_spec(sp); sp.loader.exec_module(N)
R = B + '/raw/published/'
out = []; skipped = []
Z = '%Y-%m-%dT%H:%M:%SZ'

EV = {'06-23-01': 'Southern Peru 2001', '12-26-04': 'Sumatra (Indian Ocean) 2004', '05-03-06': 'Tonga 2006', '11-15-06': 'Kuril Islands 2006',
      '01-13-07': 'Kuril Islands 2007', '04-01-07': 'Solomon Islands 2007', '10-07-09': 'Vanuatu (Torres Is.) 2009',
      '03-09-11': 'Honshu foreshock 2011-03-09', '10-28-12': 'Haida Gwaii 2012', '02-06-13': 'Santa Cruz Is. (Lata) 2013', '04-01-14': 'Iquique 2014'}
for k, name in EV.items():
    f = f'{R}ntwc/{k}.html'
    mo, d, y = map(int, k.split('-')); day = datetime(2000 + y, mo, d)
    t = N.text(f); i = t.find('National Tsunami Warning Center, NOAA/NWS')
    m = re.search(r'(?:occurred at|magnitude 7\.7 at|Origin Time:) ?(\d\d):?(\d\d)(?::(\d\d))?(?: ?UTC|,)', t[i:] if i >= 0 else t)
    origin = day + timedelta(hours=int(m[1]), minutes=int(m[2]), seconds=int(m[3] or 0)) if m else None
    print(k, 'origin', origin, '|', m and m[0])
    col = None
    for r in N.rows(f):
        h = [i for i, c in enumerate(r) if re.search(r'^(Observed.*)?Arrival time', c, re.I) and len(c) < 80]
        if len(r) >= 4 and re.match('tide gage', r[0], re.I):
            col = h[0]; hdr = r[col]; continue
        if col is None or len(r) <= col or not r[0]: continue
        c = r[col]; row = ' | '.join(r)
        m = re.fullmatch(r'(?:(\d+)/(\d+) )?[~≈]?(\d\d):?(\d\d)(?: \?)?(?: ?\((\d{3})\)| (\d+)/(\d+))?', c)
        if not m:
            if re.search(r'\d{4}', c): skipped.append((k, row))
            continue
        hh, mm = int(m[3]), int(m[4])
        if m[5]: base = datetime(day.year, 1, 1) + timedelta(days=int(m[5]) - 1)
        elif m[1] or m[6]: base = datetime(day.year, int(m[1] or m[6]), int(m[2] or m[7]))
        else:
            base = day
            if origin and hh * 60 + mm < origin.hour * 60 + origin.minute: base += timedelta(days=1)
        a = base + timedelta(hours=hh, minutes=mm)
        if origin and not timedelta(0) <= a - origin < timedelta(hours=30): print('  CHECK', k, row, a - origin)
        out.append(['ntwc_' + k, day.date(), name, r[0], '', '', a.strftime(Z), '', origin.strftime(Z) if origin else '', row])

# Bressan & Tinti 2012: Table 1 gives names, Table 2 gives TTT in decimal hours
L = [' '.join(l.split()) for l in open(R + 'bressan2012/a.txt', encoding='utf-8')]
a = next(i for i, l in enumerate(L) if l.startswith('Table 1. List')); b = next(i for i, l in enumerate(L) if l.startswith('Table 2. Tsunami'))
names = {}
for l in L[a:b]:
    m = re.match(r'([a-z]+\d?) ([A-Z].*?) d1: ?', l)
    if m: names[m[1]] = m[2]
e = next(i for i, l in enumerate(L) if '=====PAGE 10' in l)
nmiss = set()
for l in L[b:e]:
    m = re.match(r'([a-z]+\d?)(?: (d\d))? ([−-]?\d+\.\d\d)(\*?) -?\d', l)
    if not m: continue
    h = float(m[3].replace('−', '-'))
    if m[1] not in names: nmiss.add(m[1])
    out.append(['bressan_tinti_2012', '2011-03-11', 'Tohoku 2011', f"{names.get(m[1], '')} [{m[1]}{' ' + m[2] if m[2] else ''}]".strip(), '', '', '',
                round(h * 60, 1), '2011-03-11T05:46:00Z', l])
print('bressan no name', nmiss, 'codes in T1 not T2', set(names) - {re.search(r'\[(\w+)', r[3])[1] for r in out if r[0].startswith('bres')})

# Merrifield et al. 2005 Table 1
L = [' '.join(l.split()) for l in open(R + 'ifremer34356/a.txt', encoding='utf-8')]
a = next(i for i, l in enumerate(L) if l.startswith('Table 1.')); b = next(i for i, l in enumerate(L) if l.startswith('aTravel'))
for l in L[a:b]:
    m = re.match(r'(.+?) (\d\d):(\d\d)(\S*) ', l)
    if not m: continue
    if m[4]: skipped.append(('merrifield', l)); continue
    out.append(['merrifield_2005', '2004-12-26', 'Sumatra (Indian Ocean) 2004', m[1], '', '', '', int(m[2]) * 60 + int(m[3]), '2004-12-26T00:59:00Z', l])

with open(B + '/data/published_arrivals.csv', 'w', newline='', encoding='utf-8') as f:
    w = csv.writer(f); w.writerow('source_key,event_date_utc,event_name,station,lat,lon,arrival_utc,travel_minutes,origin_utc_in_source,quote_or_row'.split(',')); w.writerows(out)
print(len(out), collections.Counter(r[0] for r in out)); print('SKIPPED', *skipped, sep='\n ')
print('approx/uncertain', sum(bool(re.search(r'[~≈]\d{4} \(|\d{4} \? \(', r[9])) for r in out))
