import assert from 'node:assert/strict';
const calls=[];
const invoked=[];
const volumeReplies=[];
let slots=[],refs=[],effects=[],si=0,ri=0;
const track={title:'Example track',artist:'Example artist',art:null};
const player={song:track,positionMs:25000,durationMs:100000,playing:false,buffering:false,volume:70,shuffle:false,repeat:0,liked:false,canPrevious:true,canNext:true,queue:[{index:1,song:{title:'Next example',artist:'Example artist'}}]};
const connected={status:'connected',player,ready:true};
let pollReply=connected;
globalThis.SP_REACT={
  Fragment:'Fragment',
  createElement:(type,props,...children)=>({type,props:props||{},children}),
  useState:initial=>{const i=si++;if(!(i in slots))slots[i]=initial;return [slots[i],value=>{slots[i]=typeof value==='function'?value(slots[i]):value;}];},
  useEffect:callback=>{effects.push(callback);},
  useRef:current=>{const i=ri++;return refs[i]??(refs[i]={current});}
};
globalThis.DFL=Object.fromEntries(['ButtonItem','DialogButton','PanelSection','PanelSectionRow','TextField','Focusable','SliderField'].map(x=>[x,x]));
globalThis.DFL.SliderField=function SliderField(){};
globalThis.window={__DECKY_SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED_deckyLoaderAPIInit:{
  connect(version,name){
    assert.equal(version,2);assert.equal(name,'Prism Decky');
    return {callable:route=>{calls.push(route);return async(...args)=>{
      invoked.push([route,...args]);
      if(route==='control'&&args[0]==='volume')return new Promise(resolve=>volumeReplies.push(resolve));
      if(route==='get_state')return pollReply;
      if(route==='library')return {status:'library',songs:[{index:0,...track}],playlists:[{index:0,title:'Examples'}]};
      if(route==='playlist'||route==='search')return {status:'results',songs:[{index:0,...track}]};
      return connected;
    };},useQuickAccessVisible:()=>true};
  }
}};
const {default:factory}=await import('../dist/index.js');
const plugin=factory();
assert.equal(plugin.name,'Prism Decky');
assert.equal(typeof plugin.content.type,'function');
const render=()=>{si=ri=0;effects=[];return plugin.content.type();};
const walk=(node,fn)=>{if(!node)return;if(Array.isArray(node)){for(const v of node)walk(v,fn);return;}if(typeof node==='object'){fn(node);walk(node.children,fn);}};
const find=(node,pred)=>{let match;walk(node,x=>{if(!match&&pred(x))match=x;});return match;};
const byLabel=(node,label)=>find(node,x=>x.props?.['aria-label']===label);
const pause=()=>new Promise(r=>setImmediate(r));
let ui=render();
assert.equal(ui.props.className,'prism-mini');
assert.ok(byLabel(ui,'Play / resume'));
assert.equal(byLabel(ui,'Play / resume').props.disabled,false);
byLabel(ui,'Play / resume').props.onClick();await pause();
assert.deepEqual(invoked.at(-1),['control','play',null]);
ui=render();
assert.ok(byLabel(ui,'Play'));
assert.ok(byLabel(ui,'Your playlists'));
const volumeMeter=node=>find(node,x=>x.props?.role==='meter');
const volumeValue=node=>volumeMeter(node).props['aria-valuenow'];
const direction=(button)=>({detail:{button},preventDefault(){},stopPropagation(){}});
assert.equal(volumeValue(ui),70);
const lower=byLabel(ui,'Lower volume');
assert.equal(lower.props.disabled,false);
assert.equal(lower.props.onGamepadDirection(direction(9)),false);
lower.props.onGamepadDirection(direction(11));
ui=render();
assert.equal(volumeValue(ui),65);
assert.equal(byLabel(ui,'Lower volume').props.disabled,false);
// Multiple events against the same rendered control must accumulate.
lower.props.onGamepadDirection(direction(11));
lower.props.onGamepadDirection(direction(11));
ui=render();
assert.equal(volumeValue(ui),55);
assert.equal(volumeReplies.length,1);
volumeReplies.shift()({...connected,player:{...player,volume:70}});
await pause();
assert.deepEqual(invoked.at(-1),['control','volume',55]);
ui=render();
assert.equal(volumeValue(ui),55);
assert.equal(byLabel(ui,'Raise volume').props.disabled,false);
volumeReplies.shift()({...connected,player:{...player,volume:65}});
await pause();
ui=render();
assert.equal(volumeValue(ui),55);
// Simulate the periodic state refresh before Prism publishes the new volume.
const poll=async(value)=>{
  pollReply={...connected,player:{...player,volume:value}};
  const cleanup=effects[1]();cleanup();
  await pause();return render();
};
ui=await poll(65);
assert.equal(volumeValue(ui),55);
ui=await poll(55);
assert.equal(volumeValue(ui),55);
byLabel(ui,'Lower volume').props.onClick();
ui=render();
assert.equal(volumeValue(ui),50);
volumeReplies.shift()({status:'error',message:'Test volume error'});
await pause();
ui=render();
assert.equal(volumeValue(ui),55);
assert.ok(find(ui,x=>x.props?.role==='status'&&x.children.includes('Test volume error')));
// Bound the grace period so external Prism volume changes are not hidden indefinitely.
byLabel(ui,'Raise volume').props.onClick();
volumeReplies.shift()({...connected,player:{...player,volume:55}});
await pause();ui=render();
assert.equal(volumeValue(ui),60);
const now=Date.now;
try{
  const later=now()+5000;Date.now=()=>later;
  ui=await poll(45);
  assert.equal(volumeValue(ui),45);
}finally{Date.now=now;}
assert.ok(plugin.icon.props.src.startsWith('data:image/png;base64,'));
assert.equal(byLabel(ui,'Open full Prism'),undefined);
byLabel(ui,'Playback options').props.onClick();
ui=render();
assert.equal(byLabel(ui,'Hide full Prism'),undefined);
assert.ok(byLabel(ui,'Stop Prism'));
byLabel(ui,'Back').props.onClick();
ui=render();
byLabel(ui,'Your playlists').props.onClick();await pause();
ui=render();
assert.ok(byLabel(ui,'Examples'));
byLabel(ui,'Examples').props.onClick();await pause();
assert.deepEqual(invoked.at(-1),['playlist',0]);
ui=render();
const songButton=find(ui,x=>x.type==='DialogButton'&&x.props.className==='pm-btn pm-nav'&&JSON.stringify(x).includes('Example track'));
assert.ok(songButton);songButton.props.onClick();await pause();
assert.deepEqual(invoked.at(-1),['play_collection',0]);
ui=render();
byLabel(ui,'Liked songs').props.onClick();await pause();
assert.deepEqual(invoked.at(-1),['library']);
ui=render();byLabel(ui,'Back').props.onClick();
ui=render();byLabel(ui,'Search music').props.onClick();
ui=render();find(ui,x=>x.type==='TextField').props.onChange({target:{value:'example'}});
ui=render();find(ui,x=>x.type==='DialogButton'&&x.props.className?.includes('pm-action')).props.onClick();await pause();
assert.deepEqual(invoked.at(-1),['search','example']);
ui=render();find(ui,x=>x.type==='DialogButton'&&x.props.className==='pm-btn pm-nav'&&JSON.stringify(x).includes('Example track')).props.onClick();await pause();
assert.deepEqual(invoked.at(-1),['play_result',0]);
ui=render();byLabel(ui,'Play queue').props.onClick();
ui=render();find(ui,x=>x.type==='DialogButton'&&JSON.stringify(x).includes('Next example')).props.onClick();await pause();
assert.deepEqual(invoked.at(-1),['jump',1]);
assert.ok(calls.includes('get_state')&&calls.includes('control'));
console.log('Frontend: background play, separate playlists, liked songs, search, and queue routes passed.');
