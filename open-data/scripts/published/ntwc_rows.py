"""Parse table rows of saved NTWC event pages. Usage: python3 -I ntwc_rows.py file..."""
import re, html, sys
from html.parser import HTMLParser


def clean(path):
    s = open(path, encoding='utf-8', errors='replace').read()
    for a, b in (('<script', '</script>'), ('<style', '</style>'), ('<!--', '-->')):
        out, i = [], 0
        while True:
            j = s.find(a, i)
            if j < 0:
                out.append(s[i:]); break
            out.append(s[i:j])
            k = s.find(b, j)
            if k < 0:  # malformed, never-closed tag (03-09-11 page): drop only the marker
                i = j + len(a); out.append('<x' if a != '<!--' else ''); continue
            i = k + len(b)
        s = ''.join(out)
    return s


class P(HTMLParser):
    # tolerates unclosed td/tr and nested tables
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.rows = []; self.st = []

    def handle_starttag(self, t, a):
        if t == 'table': self.st.append(None)
        elif t == 'tr' and self.st:
            self.st[-1] = []; self.rows.append(self.st[-1])
        elif t in ('td', 'th') and self.st and self.st[-1] is not None:
            self.st[-1].append('')

    def handle_endtag(self, t):
        if t == 'table' and self.st: self.st.pop()

    def handle_data(self, d):
        for r in reversed(self.st):
            if r:
                r[-1] += d; return


def rows(path):
    p = P(); p.feed(clean(path)); p.close()
    return [[' '.join(c.split()) for c in r] for r in p.rows]


def text(path):
    return ' '.join(html.unescape(re.sub('<[^>]+>', ' ', clean(path))).split())


if __name__ == '__main__':
    for f in sys.argv[1:]:
        t = text(f); i = t.find('National Tsunami Warning Center, NOAA/NWS')
        print('##', f); print(t[i:i + 1500])
        for r in rows(f):
            if len(r) >= 4: print(' | '.join(x[:60] for x in r))
