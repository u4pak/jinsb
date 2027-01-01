// Runs NoSearchPill's tweak.js against a stand-in for the parts of SpringBoard and jinsb it uses.
//   node --test tests/*.test.js
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const script = fs.readFileSync(path.join(__dirname, "../source/tweaks/NoSearchPill/tweak.js"), "utf8");

function view(name, extra = {}) {
  const v = { hidden: false, alpha: 1, isHidden: () => v.hidden, setHidden_: h => { v.hidden = h; },
    class: () => name, ...extra };
  return v;
}
function springboard({ background = true } = {}) {
  const pill = view("SBHSearchPillView"), glass = background ? view("UIView") : null, folderGlass = view("UIView"), dots = view("SBIconListPageControl");
  const home = view("SBFolderScrollAccessoryView", { auxiliaryView: () => pill, backgroundView: () => glass });
  const folder = view("SBFolderScrollAccessoryView", { auxiliaryView: () => null, backgroundView: () => folderGlass });
  const all = [pill, dots, home, folder], ticks = [], switches = [], gone = [];
  vm.runInNewContext(script, {
    views: n => all.filter(v => v.class() === n), every: (s, fn) => ticks.push(fn), onSwitch: fn => switches.push(fn),
    whenGone: (v, sel, arg) => gone.push([v, sel, arg]), log() {},
  });
  return { pill, glass, folderGlass, dots, all, gone, tick: () => ticks.forEach(f => f()), toggle: on => switches.forEach(f => f(on)) };
}

test("hides the pill and the glass behind it, and nothing else", () => {
  const s = springboard();
  assert.equal(s.pill.hidden, true); assert.equal(s.glass.hidden, true);
  assert.equal(s.dots.hidden, false); assert.equal(s.folderGlass.hidden, false);
});
test("stays hidden when SpringBoard fades the pill back in after a page swipe", () => {
  const s = springboard(); s.pill.alpha = 0; s.pill.alpha = 1;
  assert.equal(s.pill.hidden, true);
});
test("works when there is no separate glass view", () => assert.equal(springboard({ background: false }).pill.hidden, true));
test("hides a pill that SpringBoard makes later", () => {
  const s = springboard(), late = view("SBHSearchPillView"); s.all.push(late); s.tick();
  assert.equal(late.hidden, true);
});
test("switching off brings it back, and it stays back; switching on hides it again", () => {
  const s = springboard(); s.toggle(false); s.tick();
  assert.equal(s.pill.hidden, false); assert.equal(s.glass.hidden, false);
  s.toggle(true); assert.equal(s.pill.hidden, true);
});
test("SpringBoard restores both by itself if jinsb goes away", () => {
  const s = springboard();
  for (const v of [s.pill, s.glass]) assert.ok(s.gone.some(([g, sel, arg]) => g === v && sel === "setHidden:" && arg === 0));
});
