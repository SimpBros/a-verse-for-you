"""Pull paid Stripe Checkout Sessions for the wall's Payment Link, moderate dedications,
and write dedications.json (newest first).

Env: STRIPE_KEY (restricted key, read-only Checkout Sessions), PAYMENT_LINK_ID (plink_...).
Overrides: overrides.json {"approve": {"cs_...": {"n": "Name", "v": "Psalm 23:1", "note": ""}}, "block": ["cs_..."]}
An approve value may also be a string, which replaces only the honoree name.
Held dedications are never written to the public repo; only a count. Review them in the Stripe
Dashboard (the payment's custom fields) and add an approve/block override.
"""
import json, os, sys, urllib.parse, urllib.request, base64, datetime, unicodedata
from zoneinfo import ZoneInfo

TZ = ZoneInfo("America/Chicago")
from moderation import approve_dedication, verse_set

API = "https://api.stripe.com/v1/checkout/sessions"


def fetch_sessions(key, plink):
    out, after = [], None
    while True:
        q = {"payment_link": plink, "status": "complete", "limit": 100}
        if after:
            q["starting_after"] = after
        req = urllib.request.Request(API + "?" + urllib.parse.urlencode(q))
        req.add_header("Authorization", "Basic " + base64.b64encode((key + ":").encode()).decode())
        with urllib.request.urlopen(req, timeout=30) as r:
            data = json.load(r)
        out += data["data"]
        if not data.get("has_more"):
            return out
        after = data["data"][-1]["id"]


def field(s, key):
    for f in s.get("custom_fields") or []:
        if f.get("key") != key:
            continue
        if f.get("type") == "dropdown" or f.get("dropdown"):
            return (f.get("dropdown") or {}).get("value") or ""
        return (f.get("text") or {}).get("value") or ""
    return ""


def name_key(name):
    s = unicodedata.normalize("NFKD", (name or "").lower())
    s = "".join(ch for ch in s if not unicodedata.combining(ch))
    return "".join(ch for ch in s if ch.isalnum())


def build(sessions, overrides, now=None, allowed=None):
    held, dollars, paid = [], 0.0, 0
    blocked = set(overrides.get("block", []))
    manual = overrides.get("approve", {})
    allowed = allowed if allowed is not None else verse_set()
    rows = []
    for s in sorted(sessions, key=lambda s: (s["created"], s["id"])):
        if s.get("payment_status") != "paid":
            continue
        paid += 1
        cents = s.get("amount_total") or 0
        dollars += cents / 100
        qty = max(1, cents // 100)
        sid = s["id"]
        if sid in blocked:
            continue
        name = field(s, "honoree")
        verse = field(s, "verseref")
        note = field(s, "note")
        if sid in manual:
            val = manual[sid]
            if isinstance(val, str):
                name, verse, note = val, verse, note
            elif isinstance(val, dict):
                name = val.get("n", name)
                verse = val.get("v", verse)
                note = val.get("note", note)
            ok, payload = approve_dedication(name, verse, note, allowed)
            # Manual approve of the name/verse/note still has to be on the verse list
            # and pass filters, unless the override includes a valid verse.
            if not ok and isinstance(val, dict) and val.get("v") in allowed:
                # If filters still fail, hold.
                pass
        else:
            ok, payload = approve_dedication(name, verse, note, allowed)
        if not ok:
            held.append({"id": sid, "reason": payload, "qty": qty})
            continue
        rows.append({
            "n": payload["n"],
            "v": payload["v"],
            "note": payload["note"],
            "q": qty,
            "t": s["created"],
            "sid": sid,
        })
    dedications = []
    for i, x in enumerate(rows, start=1):
        dedications.append({"i": i, "n": x["n"], "v": x["v"], "note": x["note"], "q": x["q"], "t": x["t"]})
    newest = sorted(dedications, key=lambda x: (x["t"], x["i"]), reverse=True)
    people = {name_key(x["n"]) for x in dedications if name_key(x["n"])}
    now = now or datetime.datetime.now(datetime.timezone.utc)
    return {
        "updated": now.astimezone(datetime.timezone.utc).isoformat(timespec="seconds"),
        "paid_count": paid,
        "dollars": round(dollars, 2),
        "dedication_count": sum(x["q"] for x in dedications),
        "people_honored": len(people),
        "held": len(held),
        "dedications": newest,
    }, held


def main():
    key, plink = os.environ.get("STRIPE_KEY"), os.environ.get("PAYMENT_LINK_ID")
    if not key or not plink:
        print("STRIPE_KEY or PAYMENT_LINK_ID not set; nothing to do.")
        return 0
    overrides = json.load(open("overrides.json")) if os.path.exists("overrides.json") else {}
    data, held = build(fetch_sessions(key, plink), overrides)
    old = json.load(open("dedications.json")) if os.path.exists("dedications.json") else {}
    if {k: v for k, v in old.items() if k != "updated"} == {k: v for k, v in data.items() if k != "updated"}:
        print("No change.")
        return 0
    json.dump(data, open("dedications.json", "w"), ensure_ascii=False, separators=(",", ":"))
    print(f"Wrote {len(data['dedications'])} dedications, {data['paid_count']} paid, {len(held)} held.")
    for h in held:
        print("HELD", h["id"], h["reason"], h["qty"], "x")
    return 0


if __name__ == "__main__":
    sys.exit(main())
