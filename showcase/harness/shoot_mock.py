# Screenshots of Home and Profile with mocked demo data.  python shoot_mock.py <outdir> [variant]
# variant "noprs": strips recent workouts so Profile shows the no-PR state.
import os, sys, json, copy
from datetime import datetime, timedelta, timezone
import harness
from playwright.sync_api import sync_playwright

out = sys.argv[1]
variant = sys.argv[2] if len(sys.argv) > 2 else ""
os.makedirs(out, exist_ok=True)
if variant == "noprs":
    cut = (datetime.now(timezone.utc) - timedelta(days=35)).isoformat()
    harness.FIX = copy.deepcopy(harness.FIX)
    harness.FIX["data"]["workouts"] = [w for w in harness.FIX["data"]["workouts"] if w["date"] < cut]
suffix = f"-{variant}" if variant else ""

with sync_playwright() as p:
    b = p.chromium.launch()
    for kind in ("m", "d"):
        ctx, st = harness.new_context(b, kind)
        pg, errors = harness.open_app(ctx)
        nav = ".bottom-nav .nav-item" if kind == "m" else ".sidebar-nav-item"
        pg.screenshot(path=f"{out}/{kind}-02-home{suffix}.png")
        pg.screenshot(path=f"{out}/{kind}-02-home-full{suffix}.png", full_page=True)
        pg.locator(nav).nth(4).click(); pg.wait_for_timeout(1500)
        pg.screenshot(path=f"{out}/{kind}-13-profile{suffix}.png")
        pg.screenshot(path=f"{out}/{kind}-13-profile-full{suffix}.png", full_page=True)
        print(kind, "errors:", errors[:5], "calls:", sorted(set(st["calls"])))
        ctx.close()
    b.close()
