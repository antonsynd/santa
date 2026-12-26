import { parse } from 'acorn';
import { ancestor, full } from 'acorn-walk';

// Never allowed, whatever the module declares.
const BANNED = new Set(['fetch', 'eval', 'Function', 'window', 'document', 'globalThis', 'localStorage', 'sessionStorage', 'indexedDB', 'caches', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'WebTransport', 'RTCPeerConnection', 'BroadcastChannel', 'Worker', 'SharedWorker', 'navigator', 'cookieStore', 'importScripts', 'setTimeout', 'setInterval', 'queueMicrotask', 'requestAnimationFrame', 'requestIdleCallback', 'alert', 'confirm', 'prompt', 'postMessage', 'Reflect', 'Proxy', 'Image', 'Audio', 'AudioContext', 'WebAssembly', 'process', 'require']);
const PROPS = new Set(['constructor', '__proto__', 'prototype', 'ownerDocument', 'defaultView', '__defineGetter__', '__lookupGetter__', 'domElement', 'createCanvasElement', 'createElementNS', 'getPrototypeOf', 'setPrototypeOf', 'getOwnPropertyDescriptor', 'getOwnPropertyDescriptors', 'defineProperty', 'defineProperties']);
// Anything else has to be declared by the module itself.
const ALLOWED = new Set(['Math', 'Number', 'Array', 'Object', 'Map', 'Set', 'WeakMap', 'String', 'Boolean', 'JSON', 'Symbol', 'Date', 'Error', 'TypeError', 'RangeError', 'Infinity', 'NaN', 'undefined', 'isNaN', 'isFinite', 'parseInt', 'parseFloat', 'arguments', 'console', 'Float32Array', 'Float64Array', 'Int8Array', 'Int16Array', 'Int32Array', 'Uint8Array', 'Uint8ClampedArray', 'Uint16Array', 'Uint32Array']);
const LOADER = /Loader$|^(AudioListener|VideoTexture|WebGLRenderer|WebGPURenderer|LoadingManager)$/;

/** A filter, not a sandbox: the page's content security policy is the real fence. Returns runnable source. */
export function check(source: string): { ok: true; code: string } | { ok: false; error: string } {
  if (source.length > 60_000) return { ok: false, error: 'The module is too long. Keep it under 60,000 characters.' };
  let ast: any;
  try { ast = parse(source, { ecmaVersion: 'latest', sourceType: 'module', locations: true }); } catch (e) { return { ok: false, error: `Syntax error: ${(e as Error).message}` }; }
  const bad: string[] = [], declared = new Set<string>(), loops: { start: number; end: number; block: boolean }[] = [];
  const at = (n: any) => ` (line ${n.loc.start.line})`;
  const names = (p: any) => {
    if (!p) return;
    if (p.type === 'Identifier') declared.add(p.name);
    else if (p.type === 'ObjectPattern') p.properties.forEach((q: any) => names(q.value ?? q.argument));
    else if (p.type === 'ArrayPattern') p.elements.forEach(names);
    else if (p.type === 'AssignmentPattern') names(p.left);
    else if (p.type === 'RestElement') names(p.argument);
  };
  full(ast, (n: any) => {
    if (n.type === 'VariableDeclarator') names(n.id);
    if (/Function/.test(n.type)) { names(n.id); n.params.forEach(names); }
    if (n.type === 'ClassDeclaration') names(n.id);
    if (n.type === 'CatchClause') names(n.param);
    if (/^(For|ForIn|ForOf|While|DoWhile)Statement$/.test(n.type)) loops.push({ start: n.body.start, end: n.body.end, block: n.body.type === 'BlockStatement' });
  });
  let hasDefault = false;
  const name = (n: any) => {
    if (BANNED.has(n.name)) bad.push(`${n.name} is not allowed` + at(n));
    else if (!declared.has(n.name) && !ALLOWED.has(n.name)) bad.push(`${n.name} is not defined in the module` + at(n));
  };
  const prop = (p: string | null, n: any) => {
    if (p && PROPS.has(p)) bad.push(`.${p} is not allowed` + at(n));
    if (p && LOADER.test(p)) bad.push(`${p} is not allowed; build everything from shapes and code` + at(n));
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
  if (/\b__g\b|__guard/.test(source)) bad.push('the names __g and __guard are reserved');
  if (bad.length) return { ok: false, error: [...new Set(bad)].slice(0, 6).join('; ') };

  // Every loop counts its rounds, so a runaway loop throws instead of freezing the party.
  const edits: [number, string][] = [];
  const tick = 'if(++__g>3e6)throw new Error("A loop ran too long.");';
  for (const l of loops) { if (l.block) edits.push([l.start + 1, tick]); else edits.push([l.start, `{${tick}`], [l.end, '}']); }
  edits.sort((a, b) => b[0] - a[0]);
  let code = source;
  for (const [i, t] of edits) code = code.slice(0, i) + t + code.slice(i);
  return { ok: true, code: `let __g=0;export const __guard=()=>{__g=0};${code}` };
}
