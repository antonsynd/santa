// Checks the filter that elf-written code goes through: node scripts/checks.ts
import { check } from '../bridge/check.ts';
import { heardStop, onlyStop, stopCall } from '../shared/wake.ts';
import { voiceRuns } from '../bridge/speech.ts';
import { Sentences } from '../bridge/sentences.ts';
const wrap = (b: string) => `export default function effect(stage){ ${b} return { update(dt,t){} }; }`;
const cases: [string, string, boolean][] = [
  ['plain effect', wrap('const m=new stage.THREE.Mesh(new stage.THREE.SphereGeometry(1),new stage.THREE.MeshStandardMaterial());stage.root.add(m);'), true],
  ['own variable called top', wrap('const top=1; const name="x"; stage.root.position.y=top;'), true],
  ['loop without braces', wrap('for(let i=0;i<3;i++) stage.root.add(new stage.THREE.Group()); while(false);'), true],
  ['nested loops', wrap('for(let i=0;i<3;i++) for(const k of [1]) { let q=k; do q++; while(q<3) }'), true],
  ['import', 'import x from "three";' + wrap(''), false], ['dynamic import', wrap('import("x");'), false],
  ['fetch', wrap('fetch("http://x");'), false], ['window', wrap('window.x=1;'), false], ['undeclared parent', wrap('parent.x=1;'), false],
  ['constructor escape', wrap('(()=>{}).constructor("return 1")();'), false], ['string escape', wrap('(()=>{})["con"+"structor"]("x");'), false],
  ['navigate away', wrap('location = "https://example.com";'), false], ['destructured constructor', wrap('const { constructor: F } = () => {};'), false],
  ['destructured loader', wrap('const { TextureLoader: L } = stage.THREE;'), false], ['canvas to document', wrap('const { ownerDocument: d } = stage.THREE.createCanvasElement();'), false],
  ['normal destructuring', wrap('const { THREE, root } = stage; let a = 1, b = 2; [a, b] = [b, a]; root.position.set(a, b, 0);'), true],
  ['borrowed name', 'const f=(self,location)=>0;' + wrap('self.fetch("/x"); location.href="https://example.com";'), false], ['borrowed name in a block', wrap('{ let location; } location.href="x";'), false],
  ['var seen by a parameter', wrap('function f(a=location){ var location; return a; } f();'), false], ['reserved name in disguise', wrap('{ let _\\u005fk=(x)=>x; }'), false],
  ['document by way of the canvas', wrap('stage.root.onBeforeRender=(r)=>{ r.getContext().canvas.getRootNode(); };'), false], ['animation path', wrap('new stage.THREE.AnimationMixer(stage.root);'), false],
  ['scopes of every kind', wrap('class A { static n=1; m(k){ return this[k]; } } const {a:[b=2],...c}={a:[]}; for(const [i,q] of [[1,2]]) { try { throw q; } catch(e) { b; c; i; } } (function g(n){ return n ? g(n-1) : 0; })(2); new A().m("n");'), true],
  ['texture loader', wrap('new stage.THREE.TextureLoader().load("x");'), false], ['timers', wrap('setTimeout(()=>{},1);'), false],
  ['syntax error', 'export default function (', false], ['no default export', 'const a=1;', false],
];
let bad = 0;
for (const [n, src, want] of cases) { const r = check(src); let ok = r.ok === want; if (r.ok) { try { const f = await import(`data:text/javascript,${encodeURIComponent(r.code)}`); if (typeof f.default !== 'function') ok = false; } catch (e) { ok = false; console.log(e); } } if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', n, r.ok ? '' : `→ ${r.error}`); }
for (const [n, key, fine] of [['worked-out name', '["constr","uctor"].join("")', false], ['object as a name', '{ toString: () => "own" + "erDocument" }', false], ['index', '1', true], ['ordinary name', '["le","ngth"].join("")', true]] as const) {
  const r = check(wrap(`const k = ${key}; const list = [1, 2]; list[(0, k)]; list[k];`)); let ran = false, why = r.ok ? '' : r.error;
  if (r.ok) { const f = await import(`data:text/javascript,${encodeURIComponent(r.code)}`); try { f.default({}); ran = true; } catch (e) { why = (e as Error).message; } }
  if (ran !== fine) bad++; console.log(ran === fine ? 'ok  ' : 'FAIL', n, why);
}
for (const [t, playing, want] of [['Hey Santa, stop the music', [], 'wish'], ['Santa, stop!', [], 'stop'], ['Santa, stop eating', ['Santa, stop eating all the cookies!'], 'echo'], ['I love cookies', [], 'nothing']] as [string, string[], string][]) {
  const c = stopCall(t, playing), got = !c ? 'nothing' : c.echo ? 'echo' : c.only ? 'stop' : 'wish'; if (got !== want) bad++; console.log(got === want ? 'ok  ' : 'FAIL', 'while he talks:', t, got);
}
const spin = check(wrap('while(true){}')); if (spin.ok) { const f = await import(`data:text/javascript,${encodeURIComponent(spin.code)}`); try { f.default({}); bad++; } catch (e) { console.log('ok   runaway loop →', (e as Error).message); } }
for (const [text, want] of [['3个饺子给你！', 1], ['10，9，8，开始！', 1], ['Ho ho ho! 圣诞快乐！', 2], ['皮皮说 OK，我们走吧', 3], ['I have 3 wishes', 1], ['给你10个 cookies', 2]] as const) { const r = voiceRuns(text), ok = r.length === want && r.join('') === text; if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', 'voices for', JSON.stringify(r)); }
for (const [t, cut, only] of [['Hey Santa, stop.', true, true], ['Ms. Claus, stop', true, true], ['Santa, stop it please', true, true], ['Santa stop!', true, true], ['Stop, Santa', true, true], ['圣诞老人，停！', true, true], ['嘿，圣诞老人，别说了', true, true], ['嘿，圣诞老人，停下来吧。', true, true], ['Hey Santa, stop talking please', true, true], ['Hey Santa, stop the music', true, false], ['Stop.', false, true], ['The elves never stop, my friend', false, false], ['Hey Santa, tell me a story', false, false], ['Ho ho ho, that is enough cookies', false, false], ['Hey Santa, never mind', true, true]] as const) { const ok = heardStop(t) === cut && onlyStop(t) === only; if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', 'stop phrase', t, heardStop(t), onlyStop(t)); }
const out: string[] = []; const s = new Sentences((x) => out.push(x)); for (const c of 'Ho! Ho! That is 3.5 meters. *waves* My wife Mrs. Claus knows. 好嘞！我们走吧。 Bye 🎅') s.push(c); s.flush();
const cut = JSON.stringify(out) === JSON.stringify(['Ho! Ho!', 'That is 3.5 meters.', 'My wife Mrs. Claus knows.', '好嘞！我们走吧。', 'Bye']); if (!cut) bad++; console.log(cut ? 'ok  ' : 'FAIL', 'sentences');
console.log(JSON.stringify(out)); process.exit(bad ? 1 : 0);
