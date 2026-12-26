// Checks the filter that elf-written code goes through: node scripts/checks.ts
import { check } from '../bridge/check.ts';
import { heardStop, onlyStop } from '../shared/wake.ts';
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
  ['texture loader', wrap('new stage.THREE.TextureLoader().load("x");'), false], ['timers', wrap('setTimeout(()=>{},1);'), false],
  ['syntax error', 'export default function (', false], ['no default export', 'const a=1;', false],
];
let bad = 0;
for (const [n, src, want] of cases) { const r = check(src); let ok = r.ok === want; if (r.ok) { try { const f = await import(`data:text/javascript,${encodeURIComponent(r.code)}`); if (typeof f.default !== 'function') ok = false; } catch (e) { ok = false; console.log(e); } } if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', n, r.ok ? '' : `→ ${r.error}`); }
const spin = check(wrap('while(true){}')); if (spin.ok) { const f = await import(`data:text/javascript,${encodeURIComponent(spin.code)}`); try { f.default({}); bad++; } catch (e) { console.log('ok   runaway loop →', (e as Error).message); } }
for (const [text, want] of [['3个饺子给你！', 1], ['10，9，8，开始！', 1], ['Ho ho ho! 圣诞快乐！', 2], ['皮皮说 OK，我们走吧', 3], ['I have 3 wishes', 1], ['给你10个 cookies', 2]] as const) { const r = voiceRuns(text), ok = r.length === want && r.join('') === text; if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', 'voices for', JSON.stringify(r)); }
for (const [t, cut, only] of [['Hey Santa, stop.', true, true], ['Ms. Claus, stop', true, true], ['Santa, stop it please', true, true], ['Santa stop!', true, true], ['Stop, Santa', true, true], ['圣诞老人，停！', true, true], ['嘿，圣诞老人，别说了', true, true], ['嘿，圣诞老人，停下来吧。', true, true], ['Hey Santa, stop talking please', true, true], ['Hey Santa, stop the music', true, false], ['Stop.', false, true], ['The elves never stop, my friend', false, false], ['Hey Santa, tell me a story', false, false], ['Ho ho ho, that is enough cookies', false, false], ['Hey Santa, never mind', true, true]] as const) { const ok = heardStop(t) === cut && onlyStop(t) === only; if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', 'stop phrase', t, heardStop(t), onlyStop(t)); }
const out: string[] = []; const s = new Sentences((x) => out.push(x)); for (const c of 'Ho! Ho! That is 3.5 meters. *waves* 好嘞！我们走吧。 Bye 🎅') s.push(c); s.flush();
console.log(JSON.stringify(out)); process.exit(bad ? 1 : 0);
