// What can be said about scene.html without a GPU.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const scene = fs.readFileSync(path.join(__dirname, "../source/tweaks/Umbrella/scene.html"), "utf8");
function calls(name) { const out = []; for (const m of scene.matchAll(new RegExp("\\b" + name + "\\(", "g"))) { let d = 0, a = [""]; for (let i = m.index + m[0].length; ; i++) { const c = scene[i]; if (c === ")" && !d) break; if (c === "(") d++; if (c === ")") d--; if (c === "," && !d) a.push(""); else a[a.length - 1] += c; } out.push(a.map(s => s.trim())); } return out; }
test("no smoothstep runs backwards: GLSL leaves the result undefined, and a real iPhone did not draw the moon", () => {
  const value = s => { try { return Function("w,f,R,rr,d,u,y", "const min=Math.min,max=Math.max,abs=Math.abs,fwidth=()=>.01;return " + s)(1, .01, .74, .5, .1, .5, .5); } catch { return NaN; } };
  assert.ok(calls("smoothstep").length > 10 && calls("fall").length > 10, "the calls were not found"); for (const [a, b, x] of calls("smoothstep")) assert.ok(value(a) < value(b), `smoothstep(${a}, ${b}, ${x})`);
});
test("the moon is an element of the page, like the clock, so that no GPU can lose it", () => { assert.match(scene, /<svg id="moon"/); assert.ok(!/put\(4,/.test(scene)); });
