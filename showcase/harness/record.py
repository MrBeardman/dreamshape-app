# Showcase clips with mocked data.  python record.py [clip ...]   (default: all)
import json, os, re, sys, time, uuid
import harness
from playwright.sync_api import sync_playwright

OUT = os.environ.get("DS_OUT") or os.path.join(os.path.dirname(harness.HERE), "showcase")
os.makedirs(OUT, exist_ok=True)

# Harness-only overlay: a cursor on desktop, a touch ripple on phones. Injected by Playwright, not part of the app.
OVERLAY = r"""
(() => {
  const mobile = %s;
  if (document.documentElement) document.documentElement.style.background = '#0B0C0E';  // no white frame while the stylesheet loads
  const css = `
  .sync-indicator{display:none!important}
  .wordmark{visibility:hidden!important}  /* the website case runs without the app name (Honza, Dec 6 2026) */
  #ds-demo-cursor{position:fixed;left:0;top:0;width:22px;height:22px;margin:-3px 0 0 -3px;z-index:2147483647;pointer-events:none;
    transition:transform 80ms ease-out;filter:drop-shadow(0 1px 2px rgba(0,0,0,.6))}
  .ds-demo-touch{position:fixed;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%%;z-index:2147483647;pointer-events:none;
    background:rgba(255,255,255,.28);box-shadow:0 0 0 1.5px rgba(255,255,255,.55);animation:dsTouch 520ms ease-out forwards}
  @keyframes dsTouch{0%%{transform:scale(.55);opacity:1}100%%{transform:scale(1.25);opacity:0}}
  `;
  const add = () => {
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    if (!mobile) {
      const c = document.createElement('div'); c.id = 'ds-demo-cursor';
      c.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24"><path d="M4 2l15 9.5-6.6 1.3 3.9 7.4-2.6 1.4-3.9-7.5L4 19z" fill="#fff" stroke="#111" stroke-width="1.2" stroke-linejoin="round"/></svg>';
      c.style.transform = 'translate(-100px,-100px)';
      document.body.appendChild(c);
      addEventListener('mousemove', e => { c.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; }, true);
    } else {
      addEventListener('pointerdown', e => {
        const t = document.createElement('div'); t.className = 'ds-demo-touch';
        t.style.left = e.clientX + 'px'; t.style.top = e.clientY + 'px';
        document.body.appendChild(t); setTimeout(() => t.remove(), 600);
      }, true);
    }
  };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', add); else add();
})();
"""


class Clip:
    def __init__(self, browser, name, kind="m", signed_in=True, init=None, api_delay=None):
        self.kind = kind
        self.ctx, self.state = harness.new_context(browser, kind, signed_in, api_delay=api_delay)
        self.ctx.add_init_script(OVERLAY % ("true" if kind == "m" else "false"))
        if init:
            self.ctx.add_init_script(init)
        self.pg = self.ctx.new_page()
        self.errors = []
        self.pg.on("pageerror", lambda e: self.errors.append(str(e)))
        self.pg.on("console", lambda m: self.errors.append("console: " + m.text) if m.type == "error" else None)
        size = (780, 1688) if kind == "m" else (2880, 1800)
        self.rec = harness.Recorder(self.pg, name, OUT, size)
        self.name = name
        self.mx, self.my = (720, 450) if kind == "d" else (195, 600)

    def wait(self, ms):
        self.pg.wait_for_timeout(ms)

    def move_to(self, loc, steps=None):
        box = loc.bounding_box()
        x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
        if self.kind == "d":
            n = steps or 22
            for i in range(1, n + 1):
                t = i / n
                e = 1 - (1 - t) ** 3
                self.pg.mouse.move(self.mx + (x - self.mx) * e, self.my + (y - self.my) * e)
                self.pg.wait_for_timeout(14)
        else:
            self.pg.mouse.move(x, y)
        self.mx, self.my = x, y
        return x, y

    def tap(self, loc, after=700):
        loc.scroll_into_view_if_needed()
        x, y = self.move_to(loc)
        if self.kind == "d":
            self.wait(120)
        self.pg.mouse.down(); self.wait(70); self.pg.mouse.up()
        self.wait(after)

    def drag(self, loc, dx, dy, ms=420, hold=60):
        box = loc.bounding_box()
        x, y = box["x"] + box["width"] / 2, box["y"] + min(box["height"] / 2, 20)
        self.pg.mouse.move(x, y); self.pg.mouse.down(); self.wait(hold)
        n = max(8, ms // 16)
        for i in range(1, n + 1):
            t = i / n
            e = t * t * (3 - 2 * t)
            self.pg.mouse.move(x + dx * e, y + dy * e)
            self.pg.wait_for_timeout(16)
        self.pg.mouse.up()

    def finish(self):
        mp4 = self.rec.stop()
        print(self.name, "frames:", len(self.rec.frames), "dur: %.1fs" % (self.rec.t_end - self.rec.t0),
              "errors:", self.errors[:4], flush=True)
        self.ctx.close()
        return mp4


def goto(c):
    c.pg.goto(harness.URL, wait_until="networkidle")


def ready(c):
    goto(c)
    c.pg.wait_for_selector(".bottom-nav, .sidebar-nav-item", state="attached", timeout=20000)
    c.wait(2200)  # let sync settle and the "synced" pill fade before recording


def smooth_scroll(c, dy, ms=900):
    """Scroll the view's scroll container smoothly (wheel events jump in headless Chromium)."""
    c.pg.evaluate("""([dy, ms]) => new Promise(done => {
      const cands = [document.querySelector('.desktop-content'), document.querySelector('.desktop-main'), document.scrollingElement];
      const el = cands.find(e => e && e.scrollHeight > e.clientHeight + 4 && getComputedStyle(e).overflowY !== 'hidden') || document.scrollingElement;
      const y0 = el.scrollTop, t0 = performance.now();
      const step = now => { const t = Math.min(1, (now - t0) / ms); const e = 1 - Math.pow(1 - t, 3);
        el.scrollTop = y0 + dy * e; if (t < 1) requestAnimationFrame(step); else done(); };
      requestAnimationFrame(step);
    })""", [dy, ms])


NAV_LABELS = {"food": ("Food", "Nutrition")}  # mobile label, desktop label when they differ


def nav(c, name):
    """A nav item by its label (positions shift when a tab is added)."""
    sel = ".bottom-nav .nav-item" if c.kind == "m" else ".sidebar-nav-item"
    m, d = NAV_LABELS.get(name.lower(), (name, name))
    label = m if c.kind == "m" else d
    return c.pg.locator(sel).filter(has_text=re.compile(r"^\s*" + re.escape(label) + r"\s*$")).first


# ─── clips ──────────────────────────────────────────────────────────────────
def clip1_login(b):
    c = Clip(b, "01-login-to-home-mobile", "m", signed_in=False)
    goto(c)  # warm-up: modules and web fonts into the cache, so the take has no font swap
    c.pg.evaluate("document.fonts.ready.then(() => true)"); c.wait(800)
    c.pg.set_content("<body style='margin:0;background:#0B0C0E'></body>")
    c.rec.start()
    goto(c)
    c.pg.wait_for_selector("input[type=email]")
    c.wait(1400)
    c.tap(c.pg.locator("input[type=email]"), after=200)
    c.pg.keyboard.type("alex@example.com", delay=55)
    c.wait(250)
    c.tap(c.pg.locator("input[type=password]"), after=200)
    c.pg.keyboard.type("demo-pass", delay=60)
    c.wait(500)
    c.tap(c.pg.locator("button[type=submit]"), after=0)
    c.pg.wait_for_selector(".today-panel", timeout=15000)
    c.wait(3200)
    return c.finish()


def clip2_habits(b):
    c = Clip(b, "02-habit-ticks-mobile", "m")
    ready(c)
    c.rec.start()
    c.wait(900)
    rows = c.pg.locator(".today-habit-hit")
    for i in (0, 3, 1):
        c.tap(rows.nth(i), after=1250)
    c.wait(600)
    c.tap(rows.nth(4), after=1500)
    c.wait(800)
    return c.finish()


def clip3_nav(b):
    c = Clip(b, "03-tabs-history-calendar-mobile", "m")
    ready(c)
    c.rec.start()
    c.wait(700)
    c.tap(nav(c, "Exercises"), after=1100)                     # Exercises
    c.tap(nav(c, "History"), after=1100)                     # History
    c.tap(c.pg.get_by_role("tab", name="Runs"), after=1300)
    c.tap(c.pg.get_by_role("tab", name="Workouts"), after=1000)
    grid = c.pg.locator(".month-cal-grid")
    grid.scroll_into_view_if_needed(); c.wait(500)
    c.drag(grid, 170, 0, ms=360)                     # swipe right: previous month
    c.wait(1100)
    c.drag(c.pg.locator(".month-cal-grid"), -170, 0, ms=360)   # back to this month
    c.wait(1000)
    c.tap(c.pg.locator(".month-cal-cell.active").last, after=1800)  # day detail
    c.tap(c.pg.locator(".month-cal-cell.active").nth(-2), after=1500)
    return c.finish()


def clip4_sheet_mobile(b):
    c = Clip(b, "04a-sheet-drag-dismiss-mobile", "m")
    ready(c)
    c.rec.start()
    c.wait(700)
    c.tap(c.pg.get_by_role("button", name="Log run"), after=1500)
    head = c.pg.locator(".ds-sheet-head")
    c.drag(head, 0, 95, ms=520, hold=120)            # not far enough: snaps back
    c.wait(1100)
    c.drag(c.pg.locator(".ds-sheet-head"), 0, 420, ms=380, hold=80)   # dismiss
    c.wait(1100)
    c.tap(c.pg.locator(".today-panel").get_by_role("button", name="Manage"), after=1400)
    c.wait(300)
    return c.finish()


def clip4_dialog_desktop(b):
    c = Clip(b, "04b-dialog-desktop", "d")
    ready(c)
    c.rec.start()
    c.wait(700)
    c.tap(c.pg.get_by_role("button", name="Log run"), after=1700)
    c.tap(c.pg.locator(".ds-sheet-close"), after=1100)
    c.tap(c.pg.locator(".ds-list-row", has_text="Push day").first, after=1800)
    c.tap(c.pg.locator(".ds-sheet-close"), after=1000)
    return c.finish()


def active_workout_init():
    d = harness.FIX["data"]
    push = next(t for t in d["templates"] if t["name"] == "Push day")
    last = next(w for w in d["workouts"] if w["templateName"] == "Push day")
    exs = []
    for e in push["exercises"]:
        log = next(x for x in last["exercises"] if x["exerciseName"] == e["name"])
        sets = []
        for s in log["sets"]:
            done = e["name"] != "Bench Press (Barbell)"
            sets.append({"id": str(uuid.uuid4()), "weight": s["weight"], "reps": s["reps"], "completed": False, "type": s.get("type")})
        exs.append({"exerciseId": e["id"], "exerciseName": e["name"], "sets": sets})
    aw = {"templateName": "Push day", "originalTemplateId": push["id"], "exercises": exs,
          "startTime": int(time.time() * 1000) - 47 * 60 * 1000 - 23 * 1000}
    return ("localStorage.setItem('dreamshape_active_workout', %s);"
            "localStorage.setItem('dreamshape_original_exercises', %s);") % (json.dumps(json.dumps(aw)), json.dumps(json.dumps(push["exercises"])))


def clip5_workout(b):
    init = active_workout_init()
    # only seed once: the app removes the key when the workout is saved
    init = "if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded','1');" + init + "}"
    c = Clip(b, "05-workout-pr-rank-up-mobile", "m", init=init)
    ready(c)
    c.tap(c.pg.get_by_role("button", name="Resume"), after=1500)
    c.wait(600)
    c.rec.start()
    c.wait(800)
    card = c.pg.locator(".workout-exercise").first
    checks = card.locator(".check-btn")
    n = checks.count()
    for i in range(n - 1):
        c.tap(checks.nth(i), after=900)
    # last set: two and a half kilos more than ever before
    w = card.locator(".set-row").nth(n - 1).locator("input.set-input").first
    cur = float(w.input_value())
    c.tap(w, after=250)
    c.pg.keyboard.press("Control+A")
    c.pg.keyboard.type(f"{cur + 2.5:g}", delay=140)
    c.wait(500)
    c.tap(checks.nth(n - 1), after=2600)              # sheen + "New PR"
    c.tap(c.pg.get_by_role("button", name="Finish workout"), after=4200)  # count-up, XP bar, medallion flip
    return c.finish()


def clip6_desktop(b):
    c = Clip(b, "06-desktop-tour", "d")
    ready(c)
    c.rec.start()
    c.wait(900)
    c.tap(nav(c, "Exercises"), after=1100)                     # Exercises table
    c.move_to(c.pg.locator(".exercises-view h2, .view-title").first)
    smooth_scroll(c, 520, 1100); c.wait(700)
    c.tap(nav(c, "Food"), after=1300)                  # Nutrition
    smooth_scroll(c, 420, 1000); c.wait(600)
    c.tap(nav(c, "History"), after=1100)                     # History
    c.tap(c.pg.locator(".month-cal-cell.active").last, after=1400)
    c.tap(nav(c, "Profile"), after=1200)                     # Profile
    c.move_to(c.pg.locator(".rank-card").first)
    smooth_scroll(c, 640, 1600); c.wait(1000)
    return c.finish()


def clip_tick(b):
    """Just the habit tick: one tick, a pause, then the last ones for the all-done moment."""
    c = Clip(b, "07-habit-tick-mobile", "m")
    ready(c)
    c.pg.evaluate("window.scrollTo(0, 0)")
    c.rec.start()
    c.wait(700)
    rows = c.pg.locator(".today-habit-hit")
    c.tap(rows.nth(0), after=1500)
    for i in (1, 2, 3):
        c.tap(rows.nth(i), after=700)
    c.tap(rows.nth(4), after=2400)                   # last habit: sentence morphs, panel shimmer
    return c.finish()


def clip_cold(b):
    """Cold load on a new device: signed in, nothing cached, the API answers 700 ms late."""
    c = Clip(b, "08-cold-load-home-mobile", "m", api_delay="650-750")
    goto(c); c.pg.evaluate("document.fonts.ready.then(() => true)"); c.wait(600)   # warm the module/font cache
    c.pg.evaluate("localStorage.clear()")
    c.pg.set_content("<body style='margin:0;background:#0B0C0E'></body>")
    c.rec.start()
    goto(c)
    c.pg.wait_for_selector(".dashboard-view:not(.boot-skel) .today-panel", timeout=15000)
    c.wait(2600)
    return c.finish()


def clip_tabs_check(b, kind="m"):
    """QA: every tab with the API 300-800 ms late, plus a scrolled tab switch."""
    c = Clip(b, f"qa-tabs-{kind}", kind, api_delay="300-800")
    ready(c)
    c.rec.start()
    c.wait(500)
    for name in ("Exercises", "Food", "History", "Profile"):
        c.tap(nav(c, name), after=1300)
    smooth_scroll(c, 500, 600); c.wait(300)
    c.tap(nav(c, "Home"), after=1400)                     # from a scrolled Profile back to Home
    if kind == "m":
        c.tap(nav(c, "History"), after=900)
        c.tap(c.pg.get_by_role("tab", name="Runs").or_(c.pg.get_by_role("radio", name="Runs")).first, after=1400)
    return c.finish()


def clip9_food(b):
    """Food log: today's totals, add the saved dinner meal in two taps, the totals update."""
    c = Clip(b, "09-food-log-mobile", "m")
    ready(c)
    c.tap(nav(c, "Food"), after=1200)
    c.pg.evaluate("window.scrollTo(0, 0)")
    c.wait(500)
    c.rec.start()
    c.wait(1100)
    dinner = c.pg.locator(".nut-slot", has=c.pg.locator(".nut-slot-title", has_text="Dinner"))
    dinner.scroll_into_view_if_needed(); c.wait(700)
    c.tap(dinner.get_by_role("button", name="Add"), after=1100)
    sheet = c.pg.locator(".ds-sheet")
    c.tap(sheet.get_by_text("Meals", exact=True).first, after=800)
    c.tap(sheet.locator(".ds-list-row", has_text="Salmon and sweet potato").first, after=1300)
    c.tap(sheet.get_by_role("button", name="Add", exact=True).last, after=1300)
    smooth_scroll(c, -2000, 900); c.wait(1800)        # back up: the day's totals now include dinner
    return c.finish()


CLIPS = {"qa-m": lambda b: clip_tabs_check(b, "m"), "qa-d": lambda b: clip_tabs_check(b, "d"), "tick": clip_tick, "cold": clip_cold, "1": clip1_login, "2": clip2_habits, "3": clip3_nav, "4a": clip4_sheet_mobile, "4b": clip4_dialog_desktop,
         "5": clip5_workout, "6": clip6_desktop, "9": clip9_food}

if __name__ == "__main__":
    want = sys.argv[1:] or list(CLIPS)
    with sync_playwright() as p:
        b = p.chromium.launch()
        for k in want:
            try:
                print("->", CLIPS[k](b), flush=True)
            except Exception as e:
                print("FAIL", k, repr(e)[:400], flush=True)
        b.close()
