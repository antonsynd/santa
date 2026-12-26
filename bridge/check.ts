import { parse } from 'acorn';
import { ancestor, full } from 'acorn-walk';
import { HIDDEN } from '../shared/fence.ts';

// Never allowed, whatever the module declares.
const BANNED = new Set(['fetch', 'eval', 'Function', 'window', 'document', 'globalThis', 'localStorage', 'sessionStorage', 'indexedDB', 'caches', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'WebTransport', 'RTCPeerConnection', 'BroadcastChannel', 'Worker', 'SharedWorker', 'navigator', 'cookieStore', 'importScripts', 'setTimeout', 'setInterval', 'queueMicrotask', 'requestAnimationFrame', 'requestIdleCallback', 'alert', 'confirm', 'prompt', 'postMessage', 'Reflect', 'Proxy', 'Image', 'Audio', 'AudioContext', 'WebAssembly', 'process', 'require']);
const PROPS = new Set(['constructor', '__proto__', 'prototype', 'ownerDocument', 'defaultView', '__defineGetter__', '__lookupGetter__', 'domElement', 'createCanvasElement', 'createElementNS', 'getPrototypeOf', 'setPrototypeOf', 'getOwnPropertyDescriptor', 'getOwnPropertyDescriptors', 'defineProperty', 'defineProperties',
  // ways from a canvas or an event to the page around it
  'canvas', 'getContext', 'getRootNode', 'parentNode', 'parentElement', 'baseURI', 'location', 'contentWindow', 'contentDocument', 'innerHTML', 'outerHTML', 'insertAdjacentHTML', 'insertAdjacentElement', 'attachShadow', 'addEventListener', 'composedPath', 'view']);
// Anything else has to be declared by the module itself.
const ALLOWED = new Set(['Math', 'Number', 'Array', 'Object', 'Map', 'Set', 'WeakMap', 'String', 'Boolean', 'JSON', 'Symbol', 'Date', 'Error', 'TypeError', 'RangeError', 'Infinity', 'NaN', 'undefined', 'isNaN', 'isFinite', 'parseInt', 'parseFloat', 'arguments', 'console', 'Float32Array', 'Float64Array', 'Int8Array', 'Int16Array', 'Int32Array', 'Uint8Array', 'Uint8ClampedArray', 'Uint16Array', 'Uint32Array']);
const LIST = JSON.stringify(Object.fromEntries([...PROPS].map((p) => [p, 1]))).replace('{', '{__proto__:null,').replace('"__proto__":1', '["__proto__"]:1');
const OURS = /^__(g|k|b|guard)$/; // names this file adds to the module
const SCOPE = /Function|^(Program|BlockStatement|StaticBlock|ForStatement|ForInStatement|ForOfStatement|CatchClause|SwitchStatement|ClassExpression)$/;

/**
 * A filter, not a sandbox. The page's content security policy stops effects from loading or fetching anything
 * from elsewhere, but not from sending the page to another address, so no route to `window` or `document` may
 * get through here. Returns runnable source.
 */
export function check(source: string): { ok: true; code: string } | { ok: false; error: string } {
  if (source.length > 60_000) return { ok: false, error: 'The module is too long. Keep it under 60,000 characters.' };
  let ast: any;
  try { ast = parse(source, { ecmaVersion: 'latest', sourceType: 'module', locations: true }); } catch (e) { return { ok: false, error: `Syntax error: ${(e as Error).message}` }; }
  const bad: string[] = [], scopes = new Map<any, Set<string>>(), keys: { start: number; end: number }[] = [], loops: { start: number; end: number; block: boolean }[] = [];
  const at = (n: any) => ` (line ${n.loc.start.line})`;
  // a name counts only inside the scope that declares it; anywhere else it would be the browser's own
  const names = (p: any, scope: any): void => {
    if (!p) return;
    if (p.type === 'Identifier') { if (!scopes.has(scope)) scopes.set(scope, new Set()); scopes.get(scope)!.add(p.name); }
    else if (p.type === 'ObjectPattern') p.properties.forEach((q: any) => names(q.value ?? q.argument, scope));
    else if (p.type === 'ArrayPattern') p.elements.forEach((q: any) => names(q, scope));
    else if (p.type === 'AssignmentPattern') names(p.left, scope);
    else if (p.type === 'RestElement') names(p.argument, scope);
  };
  const around = (up: any[], n: any) => up.findLast((a) => a !== n && SCOPE.test(a.type));
  const fn = (n: any, up: any[]) => { names(n.id, n.type === 'FunctionDeclaration' ? around(up, n) : n); n.params.forEach((p: any) => names(p, n)); };
  ancestor(ast, {
    VariableDeclaration(n: any, _: unknown, up: any[]) {
      // `var` belongs to the function's body, not to its parameters
      const f = up.findLast((a) => /Function|^(Program|StaticBlock)$/.test(a.type)), scope = n.kind === 'var' ? f.body?.type === 'BlockStatement' ? f.body : f : around(up, n);
      for (const d of n.declarations) names(d.id, scope);
    },
    FunctionDeclaration(n: any, _: unknown, up: any[]) { fn(n, up); }, FunctionExpression(n: any, _: unknown, up: any[]) { fn(n, up); }, ArrowFunctionExpression(n: any, _: unknown, up: any[]) { fn(n, up); },
    ClassDeclaration(n: any, _: unknown, up: any[]) { names(n.id, around(up, n)); }, ClassExpression(n: any) { names(n.id, n); },
    CatchClause(n: any) { names(n.param, n); },
  } as any);
  full(ast, (n: any) => {
    if (n.type === 'MemberExpression' && n.computed && n.property.type !== 'Literal') keys.push(n.property);
    if (/^(For|ForIn|ForOf|While|DoWhile)Statement$/.test(n.type)) loops.push({ start: n.body.start, end: n.body.end, block: n.body.type === 'BlockStatement' });
  });
  let hasDefault = false;
  const name = (n: any, _: unknown, up: any[]) => {
    if (OURS.test(n.name)) bad.push(`the name ${n.name} is reserved` + at(n));
    else if (BANNED.has(n.name)) bad.push(`${n.name} is not allowed` + at(n));
    else if (!up.some((a) => scopes.get(a)?.has(n.name)) && !ALLOWED.has(n.name)) bad.push(`${n.name} is not defined in the module` + at(n));
  };
  const prop = (p: string | null, n: any) => {
    if (p && PROPS.has(p)) bad.push(`.${p} is not allowed` + at(n));
    if (p && HIDDEN.test(p)) bad.push(`${p} is not allowed; build everything from shapes and code` + at(n));
  };
  ancestor(ast, {
    ImportDeclaration(n: any) { bad.push('imports are not allowed; use stage.THREE' + at(n)); },
    ImportExpression(n: any) { bad.push('import() is not allowed' + at(n)); },
    MetaProperty(n: any) { if (n.meta.name === 'import') bad.push('import.meta is not allowed' + at(n)); },
    ExportNamedDeclaration(n: any) { bad.push('only one default export is allowed' + at(n)); },
    ExportAllDeclaration(n: any) { bad.push('re-exports are not allowed' + at(n)); },
    ExportDefaultDeclaration() { hasDefault = true; },
    AwaitExpression(n: any) { bad.push('await is not allowed' + at(n)); },
    Identifier: name,
    VariablePattern: name, // the same names on the left of an assignment
    ObjectPattern(n: any) {
      for (const q of n.properties) {
        if (q.type !== 'Property') continue;
        if (q.computed) bad.push('computed names in destructuring are not allowed' + at(q));
        else prop(q.key.type === 'Identifier' ? q.key.name : String(q.key.value), q);
      }
    },
    MemberExpression(n: any) {
      const p = n.computed ? (n.property.type === 'Literal' ? String(n.property.value) : null) : n.property.name;
      prop(p, n);
      if (n.computed && ['TemplateLiteral', 'BinaryExpression'].includes(n.property.type) && /['"`]/.test(source.slice(n.property.start, n.property.end))) bad.push('building property names from strings is not allowed' + at(n));
    },
  } as any);
  if (!hasDefault) bad.push('export default function effect(stage) is missing');
  if (bad.length) return { ok: false, error: [...new Set(bad)].slice(0, 6).join('; ') };

  // Every loop counts its rounds, so a runaway loop throws instead of freezing the party.
  const edits: [number, string][] = [];
  const tick = 'if(++__g>3e6)throw new Error("A loop ran too long.");';
  for (const l of loops) { if (l.block) edits.push([l.start + 1, tick]); else edits.push([l.start, `{${tick}`], [l.end, '}']); }
  // names worked out while it runs get the same check as names written down
  for (const k of keys) edits.push([k.start, '__k(('], [k.end, '))']);
  edits.sort((a, b) => b[0] - a[0]);
  let code = source;
  for (const [i, t] of edits) code = code.slice(0, i) + t + code.slice(i);
  return { ok: true, code: `let __g=0;export const __guard=()=>{__g=0};const __b=${LIST};const __k=(k)=>{if(typeof k==="number"||typeof k==="symbol")return k;k=`+'`${k}`'+`;if(k in __b)throw new Error("."+k+" is not allowed");return k};${code}` };
}
