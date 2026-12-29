import assert from 'node:assert/strict';
const calls = [];
globalThis.SP_REACT = {
  createElement: (type, props, ...children) => ({type, props, children}),
  useState: initial => [initial,()=>{}],
  useEffect: ()=>{},
  useRef: current => ({current})
};
globalThis.DFL = Object.fromEntries(['ButtonItem','DialogButton','PanelSection','PanelSectionRow','TextField','Focusable'].map(x=>[x,x]));
globalThis.window = {
  __DECKY_SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED_deckyLoaderAPIInit: {
    connect(version,name) {
      assert.equal(version,2); assert.equal(name,'Prism Decky');
      return {callable: route => {calls.push(route); return async()=>({});},useQuickAccessVisible:()=>true};
    }
  }
};
const {default: factory} = await import('../dist/index.js');
const plugin = factory();
assert.equal(plugin.name,'Prism Decky');
assert.equal(typeof plugin.content.type,'function');
const initial = plugin.content.type();
assert.equal(initial.type,'PanelSection');
assert.ok(calls.includes('get_state'));
assert.ok(calls.includes('search'));
assert.ok(calls.includes('control'));
assert.ok(calls.includes('jump'));
console.log('Frontend bundle initializes with a mocked Decky API and renders background player.');
