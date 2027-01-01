// Umbrella - a storm on the lock screen. Pull up the moon and an umbrella opens: Do Not Disturb is on.
// The picture is a web page (scene.html, put in here by build.py) in a web view over the lock screen, so that it is
// drawn by WebKit at full speed: a script's own messages to SpringBoard are far too slow for an animation. This part
// gives the page the notifications and the state of Do Not Disturb, and does what the page asks for. The page speaks
// through its title: "<session>|[{ i: number, ... }, ...]", its last few events.
const SCENE = __SCENE__, TAG = 770031, DND_MODE = "com.apple.donotdisturb.mode.default", DND_CLIENT = "com.apple.donotdisturb.control-center.module";

let on = true, web = null, ready = false, session = "", handled = 0, passcode = false, peek = false, away = true, failed = false, born = 0, tries = 0;
let dirty = true, lastCount = -1, lastAuth = null, lastList = "", lastDnd = "", quiet = 0, due = {};
const told = {}, icons = {}, known = new Map(), given = new Set();

function say(key, text) { if (told[key] !== text) { told[key] = text; log(text); } }
function attempt(what, fn, otherwise = null) { try { const v = fn(); return v === undefined ? otherwise : v; } catch (e) { say(what, `${what}: ${e && e.message || e}`); return otherwise; } }
const can = (o, sel) => !!o && !!o.respondsToSelector_(sel);
function shared(name) { const c = cls(name); if (!c) return null; for (const s of ["sharedInstanceForMainDisplay", "sharedInstance"]) if (can(c, s)) return c[s](); return null; }
function every_(key, seconds) { const t = Date.now(); if (t < (due[key] || 0)) return false; due[key] = t + seconds * 1000 - 20; return true; }

// ---------------- the lock screen ----------------
function coverView() {
  const m = shared("SBLockScreenManager"); if (can(m, "coverSheetViewController")) { const c = m.coverSheetViewController(), v = can(c, "viewIfLoaded") ? c.viewIfLoaded() : null; if (v) return v; }
  return views("CSCoverSheetView")[0] || null;
}
const lockVisible = () => attempt("cover sheet", () => { const m = shared("SBCoverSheetPresentationManager"); return can(m, "isVisible") ? !!m.isVisible() : true; }, true);
const screenOn = () => attempt("display", () => { const b = shared("SBBacklightController"); return can(b, "screenIsOn") ? !!b.screenIsOn() : true; }, true);
function webClass() {
  if (!cls("WKWebView")) { const b = cls("NSBundle") && cls("NSBundle").bundleWithPath_("/System/Library/Frameworks/WebKit.framework"); if (b) b.load(); }
  return cls("WKWebView");
}
function attach() {
  if (failed) return; const host = coverView(); if (!host) return;
  for (let i = 0, old; i < 4 && (old = host.viewWithTag_(TAG)); i++) old.removeFromSuperview();       // left by an earlier run
  const WK = attempt("WebKit", webClass); if (!WK) { failed = true; say("WebKit", "WebKit is not available in SpringBoard"); return; }
  const w = WK.alloc().initWithFrame_configuration_(host.bounds(), cls("WKWebViewConfiguration").alloc().init()), black = cls("UIColor").blackColor();
  w.setTag_(TAG); w.setOpaque_(true); w.setBackgroundColor_(black); w.setAutoresizingMask_(18);
  const s = w.scrollView(); if (s) { s.setScrollEnabled_(false); s.setBounces_(false); s.setContentInsetAdjustmentBehavior_(2); s.setBackgroundColor_(black); }
  whenGone(w, "setHidden:", 1); w.setHidden_(true); host.addSubview_(w); w.loadHTMLString_baseURL_(SCENE, null);
  web = w; ready = false; session = ""; handled = 0; born = Date.now(); log("the scene is on the lock screen");
}
function detach() { const w = web; web = null; ready = false; if (w) attempt("removing the scene", () => w.removeFromSuperview()); }
function show() { if (!web) return; const hide = !on || !ready || passcode || peek; attempt("showing the scene", () => { if (web.isHidden() !== hide) web.setHidden_(hide); }); }
function js(code) { if (web) attempt("page", () => web.evaluateJavaScript_completionHandler_(code, null)); }
function send(o) { js(`window.umbrella&&umbrella.set(${JSON.stringify(o).replace(/\u2028|\u2029/g, " ")})`); }

// The passcode comes up on the same screen: get out of its way at once.
for (const c of ["SBDashBoardLockScreenEnvironment", "SBLockScreenViewControllerBase"])
  hook(c, "setPasscodeLockVisible:intent:ignoringPreflightRequirementsForPresentation:animated:completion:", (self, orig, visible) => { passcode = !!visible; show(); orig(); });

// ---------------- notifications ----------------
const LIST = "NCNotificationStructuredListViewController";
for (const sel of ["insertNotificationRequest:", "modifyNotificationRequest:", "removeNotificationRequest:"]) hook(LIST, sel, (self, orig) => { orig(); dirty = true; });
function listModel() {
  for (const name of ["NCNotificationListView", "NCNotificationListCell"]) for (const v of views(name).slice(0, 3)) {
    let r = v; for (let i = 0; i < 12 && r; i++) { r = r.nextResponder(); if (r && String(r.class()) === LIST) return r.valueForKey_("listModel"); }
  }
  return null;
}
// As iOS does: 0 = always show the text, anything else = not while locked; 2 = never.
const unlocked = () => attempt("authentication", () => { const a = cls("UIApplication").sharedApplication(), c = can(a, "authenticationController") ? a.authenticationController() : null; return can(c, "isAuthenticated") ? !!c.isAuthenticated() : false; }, false);
function read(r) {
  const id = String(r.notificationIdentifier()), time = Math.round(r.timestamp().timeIntervalSince1970() * 1000), key = id + "|" + time; let n = known.get(key); if (n) return n;
  const c = r.content(), text = k => { if (!can(c, k)) return ""; const v = c[k](); return v === null || v === undefined ? "" : String(v).trim().slice(0, 400); };
  const o = can(r, "options") ? r.options() : null, app = String(r.topLevelSectionIdentifier() || r.sectionIdentifier() || "");
  n = { id, time, app, name: text("header"), title: text("title"), subtitle: text("subtitle"), message: text("message"), preview: can(o, "contentPreviewSetting") ? Number(o.contentPreviewSetting()) : 1 };
  known.set(key, n); return n;
}
function appName(app) { return attempt("app name", () => { const p = cls("LSApplicationProxy"), a = p && p.applicationProxyForIdentifier_(app); return a && a.localizedName() ? String(a.localizedName()) : ""; }, ""); }
function icon(app) {        // SpringBoard's picture of the app as a JPEG (the page rounds the corners itself)
  if (app in icons) return icons[app];
  return icons[app] = attempt("icon of " + app, () => { const I = cls("UIImage"), X = cls("CIContext"), C = cls("CIImage"); if (!I || !X || !C) return "";
    const i = I._applicationIconImageForBundleIdentifier_format_scale_(app, 2, 2); if (!i) return ""; const p = C.imageWithCGImage_(i.CGImage()), d = X.context().JPEGRepresentationOfImage_colorSpace_options_(p, p.colorSpace(), {});
    return d ? "data:image/jpeg;base64," + d.base64EncodedStringWithOptions_(0) : ""; }, "");
}
function groups(requests, open) {
  const by = new Map();
  for (const n of requests) {
    const hidden = n.preview === 2 || (n.preview !== 0 && !open), name = n.name || appName(n.app), title = hidden ? name || "Notification" : n.title || name || n.subtitle, key = n.app + "|" + title; let g = by.get(key);
    if (!g) by.set(key, g = { id: key, app: n.app, name, title, all: [] }); g.all.push({ time: n.time, text: hidden ? "Notification" : n.message || n.subtitle, bold: hidden || !n.message || !n.title ? "" : n.subtitle });
  }
  return [...by.values()].map(({ all, ...g }) => { all.sort((a, b) => a.time - b.time); const last = all[all.length - 1], calls = g.app === "com.apple.mobilephone" || g.app === "com.apple.facetime";
    return { ...g, last: last.text, lines: all.slice(-4).map(m => m.text).filter((t, i, a) => t && t !== a[i - 1]), bold: last.bold, time: last.time, count: all.length, times: calls ? all.map(m => m.time) : undefined, wave: calls && /voicemail/i.test(g.title + last.text) };
  }).sort((a, b) => b.time - a.time);
}
function sendList() {
  const model = listModel(), open = unlocked(); if (!model) { if (lastList) return; }
  const count = model && can(model, "notificationCount") ? Number(model.notificationCount()) : -1; if (!dirty && count === lastCount && open === lastAuth && !every_("all", 30)) return;
  const requests = []; if (model) for (const s of model.notificationSections()) if (can(s, "allNotificationRequests")) for (const r of s.allNotificationRequests()) { if (requests.length >= 40) break; const n = attempt("notification", () => read(r)); if (n && !requests.includes(n)) requests.push(n); }
  dirty = false; lastCount = count; lastAuth = open; if (known.size > 200) known.clear();
  const all = groups(requests, open), list = all.slice(0, 8), text = JSON.stringify([list, all.length]); if (text === lastList) return; lastList = text;
  for (const { app } of list) { if (given.has(app)) continue; given.add(app); const d = icon(app); if (d && d.length < 120000) js(`window.umbrella&&umbrella.icon(${JSON.stringify(app)},${JSON.stringify(d)})`); }       // each once, by itself: a message to SpringBoard has to stay small
  send({ list, total: all.length });
}

// ---------------- Do Not Disturb ----------------
const service = name => { const c = cls(name); return c ? c.serviceForClientIdentifier_(DND_CLIENT) : null; };
function dndState() {
  const s = service("DNDStateService"); if (!s) return null; const st = s.queryCurrentStateWithError_(null); if (!st) return null;
  const mode = can(st, "activeModeIdentifier") ? st.activeModeIdentifier() : null; if (!st.isActive() || (mode && String(mode) !== DND_MODE)) return { dnd: false };
  const until = attempt("end of Do Not Disturb", () => { const a = service("DNDModeAssertionService").activeModeAssertionWithError_(null), l = a && a.details().lifetime(); return can(l, "dateInterval") ? Math.round(l.dateInterval().endDate().timeIntervalSince1970() * 1000) : null; });
  return { dnd: true, until };
}
function sendDnd(now) { if (Date.now() < quiet) return; const s = attempt("state of Do Not Disturb", dndState) || { dnd: false }, text = JSON.stringify(s); if (text === lastDnd && !now) return; lastDnd = text; send(now ? { ...s, now: true } : s); }
function setDnd(until) {
  quiet = Date.now() + 2500; lastDnd = ""; const s = service("DNDModeAssertionService"); if (!s) { say("dnd", "Do Not Disturb cannot be reached"); return; }
  if (!until) { s.invalidateAllActiveModeAssertionsWithError_(null); return; }
  const D = cls("NSDate"), life = cls("DNDModeAssertionDateIntervalLifetime").alloc().initWithDateInterval_(cls("NSDateInterval").alloc().initWithStartDate_endDate_(D.date(), D.dateWithTimeIntervalSince1970_(until / 1000)));
  s.takeModeAssertionWithDetails_error_(cls("DNDModeAssertionDetails").userRequestedAssertionDetailsWithIdentifier_modeIdentifier_lifetime_("com.apple.control-center.manual-toggle", DND_MODE, life), null);
}

// ---------------- the page ----------------
function sendSettings() {
  const locale = attempt("locale", () => String(cls("NSLocale").currentLocale().localeIdentifier()).split("@")[0].replace(/_/g, "-"), undefined);
  const h12 = attempt("clock format", () => String(cls("NSDateFormatter").dateFormatFromTemplate_options_locale_("j", 0, cls("NSLocale").currentLocale())).includes("a"), false);
  send({ locale, h12, hours: Number(pref("hours")) || 2.5, weather: String(pref("weather") ?? ""), statusClock: !!pref("clock") });
}
function fresh() { given.clear(); lastList = lastDnd = ""; dirty = true; due = {}; quiet = 0; }
function listen() {
  const title = attempt("title", () => web.title()), at = title ? String(title).indexOf("|") : -1;
  if (at < 0) { if (!ready && Date.now() - born > 15000) { detach(); if (++tries >= 3) { failed = true; say("page", "the page does not start"); } } return; }
  const s = String(title).slice(0, at); let events; try { events = JSON.parse(String(title).slice(at + 1)); } catch (e) { return; }
  if (s !== session) { session = s; handled = 0; }
  for (const e of events) { if (e.i <= handled) continue; handled = e.i;
    if (e.ready) { ready = true; tries = 0; fresh(); sendSettings(); sendDnd(true); }
    if (e.peek) peek = true;
    if (e.dnd !== undefined) attempt("Do Not Disturb", () => setDnd(e.dnd ? e.until : 0)); }
}
function tick() {
  if (!on) return; const here = lockVisible() && screenOn();
  if (!here) { if (!away) { away = true; peek = false; passcode = false; } return; }          // (the page stops by itself when it hears nothing)
  const back = away; away = false; if (web && !attempt("scene", () => web.superview())) web = null; if (!web) attach(); if (!web) return;
  listen(); if (!web) return; show(); if (!ready) return;
  if (back) { due = {}; dirty = true; sendDnd(true); }
  if (every_("ping", 1)) js("window.umbrella&&umbrella.ping()"); if (every_("list", 1)) attempt("notifications", sendList); if (every_("dnd", 2)) sendDnd(false);
}
onPrefs(() => { if (ready) sendSettings(); });
onSwitch(state => { on = !!state; if (on) { failed = false; tries = 0; away = true; } else detach(); });
every(.25, tick); tick();
