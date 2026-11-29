// Patch the prebuilt doom-wasm binary:
//  1. SAFE_HEAP_* debug wrappers -> plain loads/stores (then inlined by the optimizer)
//  2. OPL_Detect -> "OPL2 present" without OPL_Delay, which spins forever in this
//     single-threaded build (SDL_CondWait is a no-op), so music can be enabled.
//
// Input is the original websockets-doom.wasm from @nicejsisverycool/tizendoom@0.1.6.
// Usage (not part of the build; the patched file is committed in public/doom/):
//   npm i --no-save binaryen@124.0.0
//   node scripts/patch-doom-wasm.mjs original.wasm public/doom/websockets-doom.wasm
import binaryen from "binaryen";
import { readFileSync, writeFileSync } from "node:fs";

const [, , src, dst] = process.argv;
const m = binaryen.readBinary(readFileSync(src));

const T = { i32: binaryen.i32, i64: binaryen.i64, f32: binaryen.f32, f64: binaryen.f64 };
const ptr = () => m.i32.add(m.local.get(0, binaryen.i32), m.local.get(1, binaryen.i32));

function loadExpr(type, bytes, unsigned, align) {
  const ns = m[type];
  const p = ptr();
  const full = { i32: 4, i64: 8, f32: 4, f64: 8 }[type];
  if (bytes === full) return ns.load(0, align, p);
  const name = `load${bytes * 8}_${unsigned ? "u" : "s"}`;
  return ns[name](0, align, p);
}
function storeExpr(type, bytes, align) {
  const ns = m[type];
  const v = m.local.get(2, T[type]);
  const full = { i32: 4, i64: 8, f32: 4, f64: 8 }[type];
  if (bytes === full) return ns.store(0, align, ptr(), v);
  return ns[`store${bytes * 8}`](0, align, ptr(), v);
}

let patched = 0;
const n = m.getNumFunctions();
const replacements = [];
for (let i = 0; i < n; i++) {
  const info = binaryen.getFunctionInfo(m.getFunctionByIndex(i));
  let mm = info.name.match(/^SAFE_HEAP_LOAD_(i32|i64|f32|f64)_(\d)_(U_)?(\d)$/);
  if (mm) {
    replacements.push({ info, body: () => loadExpr(mm[1], +mm[2], !!mm[3], +mm[4]) });
    continue;
  }
  mm = info.name.match(/^SAFE_HEAP_STORE_(i32|i64|f32|f64)_(\d)_(\d)$/);
  if (mm) replacements.push({ info, body: () => storeExpr(mm[1], +mm[2], +mm[3]) });
}
for (const { info, body } of replacements) {
  m.removeFunction(info.name);
  m.addFunction(info.name, info.params, info.results, info.vars, body());
  patched++;
}
{
  const info = binaryen.getFunctionInfo(m.getFunction("OPL_Detect"));
  m.removeFunction("OPL_Detect");
  m.addFunction("OPL_Detect", info.params, info.results, [], m.i32.const(1)); // OPL_INIT_OPL2
}
if (!m.validate()) throw new Error("invalid module after patch");

binaryen.setOptimizeLevel(2);
binaryen.setShrinkLevel(0);
binaryen.setAlwaysInlineMaxSize(8);
binaryen.setDebugInfo(false);
m.optimize();
if (!m.validate()) throw new Error("invalid module after optimize");
const out = m.emitBinary();
writeFileSync(dst, out);
console.log(`patched ${patched} SAFE_HEAP helpers + OPL_Detect; ${readFileSync(src).length} -> ${out.length} bytes`);
