// Runs Umbrella's tweak.js against a stand-in for the parts of SpringBoard it uses.    node --test tests/*.test.js
// As in jinsb, a message to an object that has no such method throws, and nothing else tells you.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const dir = path.join(__dirname, "../source/tweaks/Umbrella/");
const script = fs.readFileSync(dir + "tweak.js", "utf8").replace("__SCENE__", () => JSON.stringify("<html>scene</html>"));

const obj = (name, methods) => new Proxy({}, { get(_, k) {
  if (typeof k !== "string" || k === "then") return k === Symbol.toPrimitive ? () => name : undefined;
  if (k === "class") return () => name; if (k === "toString") return () => name; if (k === "respondsToSelector_") return s => s.replace(/:/g, "_") in methods;
  return (...a) => { if (!(k in methods)) throw new Error("no method " + k); return methods[k](...a); };
} });
function phone(o = {}) {
  const S = { visible: true, screen: true, authenticated: false, dnd: false, until: null, assertions: [], requests: [], js: [], subviews: [], title: "", prefs: {}, hooks: {}, ticks: [], switches: [], prefFns: [], logs: [], gone: [], clock: 1000, webs: 0, ...o };
  const web = () => { S.webs++; const v = { hidden: false, html: null }; S.web = v; return v.o = obj("WKWebView", { setTag_() {}, setOpaque_() {}, setBackgroundColor_() {}, setAutoresizingMask_() {}, scrollView: () => obj("UIScrollView", { setScrollEnabled_() {}, setBounces_() {}, setContentInsetAdjustmentBehavior_() {}, setBackgroundColor_() {} }),
    setHidden_(h) { v.hidden = h; }, isHidden: () => v.hidden, superview: () => S.subviews.includes(v.o) ? cover : null, removeFromSuperview() { S.subviews = S.subviews.filter(x => x !== v.o); },
    loadHTMLString_baseURL_(h) { v.html = h; }, evaluateJavaScript_completionHandler_(c, block) { assert.equal(block, null); S.js.push(c); }, title: () => S.title }); };
  const cover = obj("CSCoverSheetView", { bounds: () => [0, 0, 402, 874], addSubview_(v) { S.subviews.push(v); }, viewWithTag_: () => null, bringSubviewToFront_() {} });
  const date = ms => obj("NSDate", { timeIntervalSince1970: () => ms / 1000 });
  const request = r => obj("NCNotificationRequest", { notificationIdentifier: () => r.id, topLevelSectionIdentifier: () => r.app, sectionIdentifier: () => r.app, timestamp: () => date(r.time), options: () => obj("NCNotificationOptions", { contentPreviewSetting: () => r.preview ?? 0 }),
    content: () => obj("NCNotificationContent", { title: () => r.title ?? null, subtitle: () => r.subtitle ?? null, message: () => r.message ?? null, header: () => r.name ?? null }) });
  const section = { allNotificationRequests: () => S.requests.map(request) };
  const controller = obj("NCNotificationStructuredListViewController", { valueForKey_: k => k === "listModel" ? obj("NCNotificationRootList", { notificationSections: () => [obj("NCNotificationStructuredSectionList", section)], notificationCount: () => S.requests.length }) : null });
  const service = { takeModeAssertionWithDetails_error_(d) { S.assertions.push(d); S.dnd = true; return obj("DNDModeAssertion", {}); }, invalidateAllActiveModeAssertionsWithError_() { S.dnd = false; S.assertions.push("off"); return true; },
    activeModeAssertionWithError_: () => S.until ? obj("DNDModeAssertion", { details: () => obj("DNDModeAssertionDetails", { lifetime: () => obj("DNDModeAssertionDateIntervalLifetime", { dateInterval: () => obj("NSDateInterval", { endDate: () => date(S.until) }) }) }) }) : null };
  const one = (name, m) => obj(name, { sharedInstance: () => obj(name, m), sharedInstanceForMainDisplay: () => obj(name, m) });
  const classes = {
    WKWebView: obj("WKWebView", { alloc: () => obj("WKWebView", { initWithFrame_configuration_: () => web() }) }), WKWebViewConfiguration: obj("x", { alloc: () => obj("x", { init: () => obj("x", {}) }) }), UIColor: obj("x", { blackColor: () => null, clearColor: () => null }),
    SBLockScreenManager: one("SBLockScreenManager", { coverSheetViewController: () => obj("CSCoverSheetViewController", { viewIfLoaded: () => cover }) }), SBCoverSheetPresentationManager: one("SBCoverSheetPresentationManager", { isVisible: () => S.visible }),
    SBBacklightController: one("SBBacklightController", { screenIsOn: () => S.screen }), UIApplication: obj("UIApplication", { sharedApplication: () => obj("SpringBoard", { authenticationController: () => obj("x", { isAuthenticated: () => S.authenticated }) }) }),
    DNDModeAssertionService: obj("x", { serviceForClientIdentifier_: () => obj("x", service) }), DNDStateService: obj("x", { serviceForClientIdentifier_: () => obj("x", { queryCurrentStateWithError_: () => obj("DNDState", { isActive: () => S.dnd || !!S.otherFocus, activeModeIdentifier: () => S.otherFocus || (S.dnd ? "com.apple.donotdisturb.mode.default" : null) }) }) }),
    DNDModeAssertionDetails: obj("x", { userRequestedAssertionDetailsWithIdentifier_modeIdentifier_lifetime_: (i, mode, life) => ({ mode, life }) }), DNDModeAssertionDateIntervalLifetime: obj("x", { alloc: () => obj("x", { initWithDateInterval_: d => d }) }),
    NSDateInterval: obj("x", { alloc: () => obj("x", { initWithStartDate_endDate_: (a, b) => ({ end: b }) }) }), NSDate: obj("x", { date: () => 0, dateWithTimeIntervalSince1970_: s => s }),
    NSLocale: obj("x", { currentLocale: () => obj("x", { localeIdentifier: () => "en_GB" }) }), NSDateFormatter: obj("x", { dateFormatFromTemplate_options_locale_: () => "HH" }),
  };
  for (const k of o.without || []) delete classes[k];
  const FakeDate = class extends Date { static now() { return S.clock; } };
  vm.runInNewContext(script, { Date: FakeDate, cls: n => classes[n] || null, views: n => n === "NCNotificationListView" ? [obj("NCNotificationListView", { nextResponder: () => controller })] : n === "CSCoverSheetView" ? [cover] : [],
    hook: (c, s, f) => { S.hooks[c + " " + s] = f; return true; }, every: (s, f) => { S.ticks.push(f); return () => {}; }, after: (s, f) => S.ticks.push(f), pref: k => S.prefs[k] ?? { hours: 2.5, weather: "Thunderstorm", clock: true }[k], onPrefs: f => S.prefFns.push(f), onSwitch: f => S.switches.push(f),
    whenGone: (v, s, a) => S.gone.push([s, a]), log: (...a) => S.logs.push(a.join(" ")), device: { scale: 3 } });
  S.run = (n = 12) => { for (let i = 0; i < n; i++) { S.clock += 250; S.ticks.forEach(f => f()); } }; let seq = 0; const recent = [];
  S.event = e => { recent.push({ i: ++seq, ...e }); S.title = "s1|" + JSON.stringify(recent.slice(-4)); S.run(2); }; S.boot = () => { S.run(2); S.event({ ready: 1 }); S.run(); return S; };
  S.sent = () => Object.assign({}, ...S.js.filter(c => c.includes("umbrella.set(")).map(c => JSON.parse(c.match(/umbrella\.set\((.*)\)$/s)[1]))); return S;
}
const msg = { id: "a", app: "net.whatsapp.WhatsApp", name: "WhatsApp", title: "Theo", message: "ok he's on the roof", time: 5000 };

test("puts the scene over the lock screen, and hides it if jinsb goes away", () => {
  const s = phone().boot(); assert.equal(s.subviews.length, 1); assert.equal(s.web.html, "<html>scene</html>"); assert.ok(s.gone.some(([a, b]) => a === "setHidden:" && b === 1)); assert.deepEqual(s.logs.filter(l => /fail|error/i.test(l)), []);
});
test("shows the messages of one chat as one card, the newest on the card", () => {
  const s = phone({ requests: [{ ...msg, id: "b", message: "does he open doors?", time: 4000 }, msg, { id: "c", app: "com.apple.mobilemail", title: "Manager", subtitle: "Your cat", message: "Dear", time: 3000 }] }).boot(), { list } = s.sent();
  assert.equal(list.length, 2); assert.deepEqual(list[0].lines, ["does he open doors?", "ok he's on the roof"]); assert.equal(list[0].last, "ok he's on the roof"); assert.equal(list[0].count, 2); assert.equal(list[1].bold, "Your cat");
});
test("text that iOS hides while locked stays hidden until the phone is unlocked", () => {
  const s = phone({ requests: [{ ...msg, preview: 1 }] }).boot(); assert.ok(!s.js.join().includes("roof")); assert.ok(!s.js.join().includes("Theo")); assert.equal(s.sent().list[0].title, "WhatsApp");
  s.authenticated = true; s.run(); assert.equal(s.sent().list[0].last, msg.message); s.authenticated = false; s.run(); assert.equal(s.sent().list[0].title, "WhatsApp");
});
test("text set to never be shown stays hidden; an unknown state counts as locked", () => {
  assert.ok(!phone({ authenticated: true, requests: [{ ...msg, preview: 2 }] }).boot().js.join().includes("roof")); assert.ok(!phone({ without: ["UIApplication"], requests: [{ ...msg, preview: 1 }] }).boot().js.join().includes("roof"));
});
test("opening the umbrella turns Do Not Disturb on until the time shown, closing it turns it off", () => {
  const s = phone().boot(); s.event({ dnd: 1, until: 9e6 }); assert.equal(s.assertions[0].mode, "com.apple.donotdisturb.mode.default"); assert.equal(s.assertions[0].life.end, 9000); s.event({ dnd: 0 }); assert.equal(s.assertions.at(-1), "off"); assert.equal(s.assertions.length, 2);
});
test("an event is handled once", () => { const s = phone().boot(); s.event({ dnd: 1, until: 9e6 }); s.run(20); assert.equal(s.assertions.length, 1); });
test("Do Not Disturb switched elsewhere opens and closes the umbrella; another Focus does not", () => {
  const s = phone().boot(); assert.equal(s.sent().dnd, false); s.dnd = true; s.until = 7e6; s.run(20); assert.equal(s.sent().dnd, true); assert.equal(s.sent().until, 7e6); s.dnd = false; s.run(20); assert.equal(s.sent().dnd, false); s.otherFocus = "com.apple.focus.work"; s.run(20); assert.equal(s.sent().dnd, false);
});
test("the passcode is never covered", () => {
  const s = phone().boot(), k = Object.keys(s.hooks).find(k => k.includes("setPasscodeLockVisible")); let called = 0; s.hooks[k]({}, () => called++, true); assert.equal(called, 1); assert.equal(s.web.hidden, true); s.run(); assert.equal(s.web.hidden, true); s.hooks[k]({}, () => {}, false); assert.equal(s.web.hidden, false);
});
test("a tap shows the real lock screen until the next wake", () => { const s = phone().boot(); s.event({ peek: 1 }); assert.equal(s.web.hidden, true); s.run(); assert.equal(s.web.hidden, true); s.screen = false; s.run(2); s.screen = true; s.run(2); assert.equal(s.web.hidden, false); });
test("nothing runs while the display is off or the phone is in use", () => { for (const k of ["screen", "visible"]) { const s = phone().boot(); s[k] = false; s.run(2); const n = s.js.length; s.run(20); assert.equal(s.js.length, n); } });
test("a page that starts again gets everything again", () => { const s = phone({ requests: [msg] }).boot(); s.js.length = 0; s.title = 's2|[{"i":1,"ready":1}]'; s.run(); assert.equal(s.sent().list.length, 1); assert.equal(s.sent().dnd, false); });
test("switching off takes it away, switching on brings it back", () => { const s = phone().boot(); s.switches[0](false); assert.equal(s.subviews.length, 0); s.run(); assert.equal(s.subviews.length, 0); s.switches[0](true); s.run(); assert.equal(s.subviews.length, 1); });
test("missing system classes do not stop the rest", () => { const s = phone({ without: ["DNDStateService", "DNDModeAssertionService", "SBBacklightController", "NSDateFormatter"], requests: [msg] }).boot(); assert.equal(s.sent().list.length, 1); s.event({ dnd: 1, until: 1e6 }); });
test("without WebKit it gives up quietly", () => { const s = phone({ without: ["WKWebView"] }); s.run(50); assert.equal(s.subviews.length, 0); assert.ok(s.logs.length < 4); });
test("no single message to SpringBoard is large", () => { const s = phone({ requests: Array.from({ length: 60 }, (_, i) => ({ ...msg, id: "n" + i, title: "T" + i, message: "x".repeat(5000), time: i })) }).boot(); assert.equal(s.sent().total, 40); assert.ok(Math.max(...s.js.map(c => c.length)) < 30000); });
