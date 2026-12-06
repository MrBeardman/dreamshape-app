# Mocked DreamShape session for screenshots and showcase recordings.
# Every /api/* request is answered from fixtures.json; nothing reaches a real server
# (Vite runs with API_PORT=9, so an unmocked call would just fail).
import base64, json, os, re, shutil, subprocess, time
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
URL = os.environ.get("DS_URL", "http://localhost:5182/")  # vite preview of the built app
FIX = json.load(open(os.path.join(HERE, "fixtures.json"), encoding="utf-8"))
MOBILE = dict(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
DESKTOP = dict(viewport={"width": 1440, "height": 900}, device_scale_factor=2)


_font_cache = {}


def _fonts(route, request):
    # Playwright turns the HTTP cache off once routes are set, so keep Google Fonts in memory:
    # every take then gets them instantly and shows no fallback-font swap.
    hit = _font_cache.get(request.url)
    if hit is None:
        r = route.fetch()
        hit = _font_cache[request.url] = (r.status, dict(r.headers), r.body())
    status, headers, body = hit
    route.fulfill(status=status, headers=headers, body=body)


def api_delay_script(lo_ms, hi_ms):
    # Slow network, simulated in the page (a sleep in the route handler would stall the
    # screencast): every /api/* fetch resolves lo..hi ms late, deterministic per call order.
    return """(() => {
      const f = window.fetch.bind(window); let n = 0;
      window.fetch = async (input, init) => {
        const url = typeof input === 'string' ? input : input.url;
        if (url.includes('/api/')) { const t = %d + ((n++ * 137) %% (%d - %d + 1)); await new Promise(r => setTimeout(r, t)); }
        return f(input, init);
      };
    })();""" % (lo_ms, hi_ms, lo_ms)


def new_context(browser, kind="m", signed_in=True, api_delay=None):
    ctx = browser.new_context(**(MOBILE if kind == "m" else DESKTOP), service_workers="block",
                              color_scheme="dark", reduced_motion="no-preference", locale="en-US")
    api_delay = api_delay or os.environ.get("DS_API_DELAY")  # "300-800"
    if api_delay:
        lo, hi = (int(x) for x in str(api_delay).split("-"))
        ctx.add_init_script(api_delay_script(lo, hi))
    state = {"signed_in": signed_in, "calls": []}

    def handle(route, request):
        path = re.sub(r"^https?://[^/]+", "", request.url).split("?")[0]
        m = request.method
        state["calls"].append(f"{m} {path}")
        body, status = {"ok": True}, 200
        if path == "/api/auth/session":
            body = {"user": FIX["user"] if state["signed_in"] else None}
        elif path in ("/api/auth/login", "/api/auth"):
            state["signed_in"] = True
            time.sleep(0.35)  # a believable round trip so the button state is visible
            body = {"user": FIX["user"]}
        elif path == "/api/auth/logout":
            state["signed_in"] = False
        elif path == "/api/data":
            body = FIX["data"]
        elif m == "POST":
            status = 201
        route.fulfill(status=status, content_type="application/json", body=json.dumps(body))

    ctx.route(re.compile(r".*/api/.*"), handle)
    ctx.route(re.compile(r"https://fonts\.(googleapis|gstatic)\.com/.*"), _fonts)
    ctx.route(re.compile(r".*/\.well-known/.*"), lambda r, q: r.fulfill(status=404, body=""))
    return ctx, state


def open_app(ctx, wait_home=True):
    pg = ctx.new_page()
    errors = []
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.on("console", lambda msg: errors.append("console: " + msg.text) if msg.type == "error" else None)
    pg.goto(URL, wait_until="networkidle")
    if wait_home:
        pg.wait_for_selector(".bottom-nav, .sidebar-nav-item", state="attached", timeout=20000)
        pg.wait_for_timeout(1200)
    return pg, errors


class Recorder:
    """CDP screencast -> frames with timestamps -> constant-rate H.264 via ffmpeg (crisper than Playwright's VP8)."""

    def __init__(self, page, name, out_dir, size):
        self.page, self.name, self.out_dir, self.size = page, name, out_dir, size
        self.frames_dir = os.path.join(HERE, "frames", name)
        shutil.rmtree(self.frames_dir, ignore_errors=True)
        os.makedirs(self.frames_dir)
        self.frames = []  # (path, ts)
        self.cdp = page.context.new_cdp_session(page)
        self.cdp.on("Page.screencastFrame", self._on_frame)

    def _on_frame(self, ev):
        i = len(self.frames)
        p = os.path.join(self.frames_dir, f"f{i:05d}.jpg")
        with open(p, "wb") as f:
            f.write(base64.b64decode(ev["data"]))
        self.frames.append((p, ev["metadata"]["timestamp"]))
        try:
            self.cdp.send("Page.screencastFrameAck", {"sessionId": ev["sessionId"]})
        except Exception:
            pass

    def start(self):
        w, h = self.size
        self.cdp.send("Page.startScreencast", {"format": "jpeg", "quality": 95, "maxWidth": w, "maxHeight": h, "everyNthFrame": 1})
        self.t0 = time.time()

    def stop(self):
        self.page.wait_for_timeout(50)
        self.cdp.send("Page.stopScreencast")
        self.t_end = time.time()
        return self.encode()

    def encode(self, fps=60):
        if not self.frames:
            raise RuntimeError("no frames")
        lst = os.path.join(self.frames_dir, "list.txt")
        with open(lst, "w") as f:
            for i, (p, ts) in enumerate(self.frames):
                nxt = self.frames[i + 1][1] if i + 1 < len(self.frames) else max(ts + 0.04, self.t_end)
                f.write(f"file '{os.path.basename(p)}'\nduration {max(0.001, nxt - ts):.4f}\n")
            f.write(f"file '{os.path.basename(self.frames[-1][0])}'\n")
        mp4 = os.path.join(self.out_dir, self.name + ".mp4")
        w, h = self.size
        vf = f"scale={w}:{h}:force_original_aspect_ratio=decrease,pad=ceil(iw/2)*2:ceil(ih/2)*2,fps={fps}"
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", lst,
                        "-vf", vf, "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-pix_fmt", "yuv420p",
                        "-movflags", "+faststart", mp4], check=True, cwd=self.frames_dir)
        return mp4
