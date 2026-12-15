"""Build the static Spotlight search index (site/search-index.json) from live Study Hub pages.

    python site/tools/build_search_index.py

Scans every clean route in _redirects that points to a Study Hub shell HTML page
(lesson chapters, Graph Labs, Top Twelve Takeaways), extracts every top-level
<section id="..."> inside <main>, and writes compact JSON to site/search-index.json.
Chapters, courses, and interactive tools are merged at runtime from window.HUB_SITE
by site/search.js so courses.js stays the single source of truth.
"""
from html.parser import HTMLParser
import json
import pathlib
import re

WEB = pathlib.Path(__file__).resolve().parents[2]
OUT = WEB / "site" / "search-index.json"

CH_RE = re.compile(r"^/(?P<code>[0-9A-Z]{4})/ch(?P<n>\d+)$")
COURSE_RE = re.compile(r"^/(?P<code>[0-9A-Z]{4})/")
WS_RE = re.compile(r"\s+")

# Max chars stored per section so the full-site JSON stays fast (~500 KB raw, ~160 KB gzipped)
MAX_HEADS = 420
MAX_BODY = 750


def norm(text):
    return WS_RE.sub(" ", text).strip()


def load_redirects():
    """Return list of (clean_url, html_path) from _redirects."""
    routes = []
    seen = set()
    for raw in (WEB / "_redirects").read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        parts = line.split()
        if len(parts) < 2:
            continue
        clean, target = parts[0], parts[1]
        if clean in seen or not target.endswith(".html"):
            continue
        p = WEB / target.lstrip("/")
        if p.exists():
            seen.add(clean)
            routes.append((clean, p))
    return routes


def load_chapter_meta():
    """Extract {(code, n): (title, week)} from site/courses.js."""
    src = (WEB / "site" / "courses.js").read_text(encoding="utf-8")
    meta = {}
    for cm in re.finditer(r"code:\s*'([0-9A-Z]{4})'.*?chapters:\s*\[(.*?)\]", src, re.S):
        code, block = cm.group(1), cm.group(2)
        for m in re.finditer(r"\{\s*n:\s*(\d+)\s*,\s*title:\s*'([^']*)'(?:\s*,\s*week:\s*(\d+))?", block):
            meta[(code, int(m.group(1)))] = (m.group(2), int(m.group(3)) if m.group(3) else None)
    return meta


class PageExtractor(HTMLParser):
    """Stream-parse <main> sections from a Study Hub shell HTML page."""

    SKIP_TAGS = {"script", "style", "noscript", "svg", "template"}
    VOID_TAGS = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.page_title = ""
        self.in_h1 = False
        self.in_main = False
        self.main_depth = 0
        self.skip_depth = 0
        self.sec = None
        self.sec_depth = 0
        self.cap_tag = None
        self.cap_buf = []
        self.sections = []

    def handle_starttag(self, tag, attrs):
        t = tag.lower()
        attr = dict(attrs)
        if t in self.SKIP_TAGS:
            self.skip_depth += 1
            return
        if self.skip_depth:
            return
        if t == "main":
            self.in_main = True
            return
        if t == "h1" and self.in_main and not self.page_title:
            self.in_h1 = True
            return
        if not self.in_main:
            return
        # Top-level <section id="..."> inside <main>
        if t == "section":
            if self.sec is None and attr.get("id") and attr["id"] != "footer":
                self.sec = {
                    "id": attr["id"],
                    "num": "",
                    "title": "",
                    "heads": [],
                    "terms": [],
                    "body": [],
                }
                self.sec_depth = 1
            elif self.sec is not None:
                self.sec_depth += 1
            return
        if self.sec is not None:
            cls = attr.get("class", "")
            if t == "div" and "section-number" in cls.split():
                self.cap_tag, self.cap_buf = "num", []
            elif t == "h2" and not self.sec["title"]:
                self.cap_tag, self.cap_buf = "title", []
            elif t in ("h3", "h4"):
                self.cap_tag, self.cap_buf = "head", []
            elif t == "div" and "example-label" in cls.split():
                self.cap_tag, self.cap_buf = "head", []
            elif t in ("strong", "b") and self.cap_tag is None:
                self.cap_tag, self.cap_buf = "term", []
            elif t in ("p", "li", "tr", "br", "blockquote", "pre", "div", "td", "th"):
                self.sec["body"].append(" ")

    def handle_endtag(self, tag):
        t = tag.lower()
        if t in self.SKIP_TAGS:
            self.skip_depth = max(0, self.skip_depth - 1)
            return
        if self.skip_depth:
            return
        if t == "h1" and self.in_h1:
            self.in_h1 = False
        if self.sec is not None:
            if self.cap_tag == "num" and t == "div":
                self.sec["num"] = norm("".join(self.cap_buf))
                self.cap_tag = None
            elif self.cap_tag == "title" and t == "h2":
                self.sec["title"] = norm("".join(self.cap_buf))
                self.cap_tag = None
            elif self.cap_tag == "head" and t in ("h3", "h4", "div"):
                txt = norm("".join(self.cap_buf))
                if txt:
                    self.sec["heads"].append(txt)
                self.cap_tag = None
            elif self.cap_tag == "term" and t in ("strong", "b"):
                txt = norm("".join(self.cap_buf))
                if 2 <= len(txt) <= 64:
                    self.sec["terms"].append(txt)
                self.cap_tag = None
            if t == "section":
                self.sec_depth -= 1
                if self.sec_depth == 0:
                    self.sections.append(self.sec)
                    self.sec = None
        if t == "main" and self.in_main:
            self.in_main = False

    def handle_data(self, data):
        if self.skip_depth:
            return
        if self.in_h1:
            self.page_title += data
            return
        if self.sec is None:
            return
        if self.cap_tag is not None:
            self.cap_buf.append(data)
        if self.cap_tag not in ("num", "title"):
            self.sec["body"].append(data)


def section_tag(sec_id, num_text):
    m = re.search(r"\d+[A-Za-z]?", num_text)
    if m:
        return "§" + m.group(0)
    low = (num_text + " " + sec_id).lower()
    if "practice" in low:
        return "✎"
    if "summary" in low:
        return "Σ"
    if "appendix" in low:
        return "App"
    return "•"


def dedupe_join(items, limit):
    seen = set()
    out = []
    total = 0
    for item in items:
        key = item.lower().rstrip(":.,;")
        if not key or key in seen:
            continue
        seen.add(key)
        if total and total + len(item) + 3 > limit:
            break
        out.append(item)
        total += len(item) + 3
    return " · ".join(out)


def build_index():
    routes = load_redirects()
    ch_meta = load_chapter_meta()
    entries = []

    for clean, path in routes:
        html = path.read_text(encoding="utf-8", errors="ignore")
        # Only index shell pages that carry <main class="page" ...>
        if '<main class="page"' not in html:
            continue
        cm = COURSE_RE.match(clean)
        if not cm:
            continue
        code = cm.group("code")
        ch_m = CH_RE.match(clean)

        parser = PageExtractor()
        parser.feed(html)
        if not parser.sections:
            continue

        if ch_m:
            ch_n = int(ch_m.group("n"))
            ch_title, week = ch_meta.get((code, ch_n), (norm(parser.page_title), None))
            kind = "sec"
            parent = f"Ch. {ch_n} · {ch_title}"
        elif "graphs" in clean:
            ch_n, week, kind = None, None, "lab"
            parent = "Graph Lab"
        elif "takeaways" in clean:
            ch_n, week, kind = None, None, "takeaway"
            parent = "Top Twelve Takeaways"
        else:
            ch_n, week, kind = None, None, "page"
            parent = norm(parser.page_title) or clean

        for s in parser.sections:
            title = s["title"] or s["id"]
            if s["id"] in ("footer",):
                continue
            body = norm("".join(s["body"]))
            if len(body) > MAX_BODY:
                body = body[:MAX_BODY].rsplit(" ", 1)[0]
            heads = dedupe_join(s["heads"] + s["terms"], MAX_HEADS)
            entry = {
                "u": f"{clean}#{s['id']}",
                "c": code,
                "k": kind,
                "t": title,
                "p": parent,
                "n": section_tag(s["id"], s["num"]) if kind == "sec" else ("Lab" if kind == "lab" else "✓"),
            }
            if ch_n is not None:
                entry["ch"] = ch_n
            if week is not None:
                entry["w"] = week
            if heads:
                entry["h"] = heads
            if body:
                entry["b"] = body
            entries.append(entry)

    payload = {"v": 1, "items": entries}
    raw = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    OUT.write_text(raw, encoding="utf-8")
    print(f"Wrote {len(entries)} indexed sections to {OUT.relative_to(WEB)} ({len(raw.encode('utf-8')) / 1024:.1f} KB)")


if __name__ == "__main__":
    build_index()
