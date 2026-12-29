// Preview adapter for the Decky Loader API v2, based on the public @decky/api 1.1.3 connection contract.
// Source: https://github.com/SteamDeckHomebrew/loader-api/tree/v1.1.3
const React = SP_REACT;
const {useState,useEffect,useRef} = React;
const {ButtonItem,DialogButton,PanelSection,PanelSectionRow,TextField,Focusable} = DFL;
const connector = window.__DECKY_SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED_deckyLoaderAPIInit;
if (!connector) throw new Error("Decky API unavailable");
let loader;
try { loader = connector.connect(2, "Prism Decky"); }
catch { loader = connector.connect(1, "Prism Decky"); }
const callable = loader.callable;
const useQuickAccessVisible = loader.useQuickAccessVisible;
const definePlugin = factory => (...args) => factory(...args);
const h = React.createElement;
const getState = callable('get_state');
const search = callable('search');
const library = callable('library');
const playlist = callable('playlist');
const playResult = callable('play_result');
const playCollection = callable('play_collection');
const control = callable('control');
const jump = callable('jump');
const clock = ms => {
  const s = Math.max(0, Math.floor((ms || 0) / 1000));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
};
const row = (...children) => h(PanelSectionRow, null, ...children);
const button = (label, action, disabled = false) =>
  h(ButtonItem, {layout: 'below', onClick: action, disabled}, label);
const compact = (label, title, action, disabled = false) =>
  h(DialogButton, {onClick: action, disabled, 'aria-label': title, style: {minWidth: 0, flex: 1, padding: '9px 4px', fontSize: 16}}, label);
const group = (...children) => h(Focusable, {style: {display:'flex', gap: 5}}, ...children);
const caption = (text, style = {}) => h('div', {style: {fontSize: 12, color: '#b8c5d4', ...style}}, text);
const logo = () => h('span', {style:{fontSize:22, color:'#62d9ec'}}, '♫');

function Content() {
  const [remote, setRemote] = useState({status:'loading'});
  const [query, setQuery] = useState('');
  const [browse, setBrowse] = useState(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [showQueue, setShowQueue] = useState(false);
  const [artFailed, setArtFailed] = useState('');
  const pending = useRef(false);
  const actionPending = useRef(false);
  const mounted = useRef(true);
  const visible = typeof useQuickAccessVisible === 'function' ? useQuickAccessVisible() : true;

  function absorb(result) {
    if (!mounted.current) return;
    if (result.status === 'error') {
      setMessage(result.message);
      return;
    }
    setRemote(result);
    if (result.message && result.status === 'connected') setMessage(result.message);
  }
  async function refresh() {
    if (pending.current || actionPending.current) return;
    pending.current = true;
    try { absorb(await getState()); }
    catch { if (mounted.current) setRemote({status:'offline',message:'Decky backend unavailable. Try reloading the plugin.'}); }
    finally { pending.current = false; }
  }
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  useEffect(() => {
    if (!visible) return;
    refresh();
    const id = setInterval(refresh, 1800);
    return () => clearInterval(id);
  }, [visible]);

  async function operate(fn, apply = absorb) {
    if (actionPending.current) return;
    actionPending.current = true; setBusy(true); setMessage('');
    try {
      const result = await fn();
      if (mounted.current) {
        if (result.status === 'error') setMessage(result.message);
        else apply(result);
      }
    } catch { if (mounted.current) setMessage('Decky could not reach the plugin backend.'); }
    finally { actionPending.current = false; if (mounted.current) setBusy(false); }
  }
  const send = (a, v = null) => operate(() => control(a, v));
  const p = remote.player;
  const song = p?.song;
  const ready = remote.status === 'connected' && p;
  const connected = Boolean(ready);

  const browsing = h(PanelSection,{title:'Music'},
    row(h(TextField,{label:'Search songs or artists',value:query,placeholder:'Search Prism',onChange:e=>setQuery(e.target.value),disabled:busy})),
    row(button('Search',()=>operate(()=>search(query),setBrowse),busy||!query.trim())),
    row(button('Liked songs & playlists',()=>operate(library,setBrowse),busy)),
    browse ? row(button('Close music browser',()=>setBrowse(null),busy)) : null,
    browse?.playlists?.map(item=>h(PanelSectionRow,{key:'p'+item.index},button(item.title,()=>operate(()=>playlist(item.index),setBrowse),busy))),
    browse?.songs?.length ? (browse.status==='results' ? row(caption('Search results')) : row(button('Play all',()=>operate(()=>playCollection(0)),busy))) : null,
    browse?.songs?.map(item=>h(PanelSectionRow,{key:'s'+item.index},
      button(item.title+' — '+item.artist,()=>operate(()=>browse.status==='results'?playResult(item.index):playCollection(item.index)),busy))),
    browse && !browse.songs?.length && !browse.playlists?.length ? row(caption('No songs found.')) : null
  );
  if (!connected) return h(PanelSection, {title:'Prism mini player'},
    row(caption(busy ? 'Starting Prism…' : 'Prism is ready to start in the background.')),
    row(button('▶ Play / resume',()=>send('play'),busy)),
    browsing,
    message ? row(caption(message,{color:'#f9cd8b'})) : null
  );

  const progress = p.durationMs ? Math.min(100, Math.max(0, p.positionMs / p.durationMs * 100)) : 0;
  return h(PanelSection,{title:'Now playing'},
    row(h('div',{style:{display:'flex', gap:12, alignItems:'center', background:'#162334', borderRadius:10, padding:10}},
      song?.art && song.art !== artFailed
        ? h('img',{src:song.art, alt:'', referrerPolicy:'no-referrer', onError:()=>setArtFailed(song.art),style:{width:76,height:76,objectFit:'cover',borderRadius:7, flexShrink:0}})
        : h('div',{style:{width:76,height:76,display:'grid',placeItems:'center',background:'#243c53',borderRadius:7,flexShrink:0}},logo()),
      h('div',{style:{minWidth:0}},
        h('div',{style:{fontWeight:700,fontSize:15,overflowWrap:'anywhere'}},song?.title || 'Nothing playing'),
        caption(song?.artist || 'Search for music below'),
        caption(p.buffering?'Buffering…':p.playing?'Playing':'Paused',{color:'#62d9ec',marginTop:6})
      )
    )),
    row(h('div',null,
      h('div',{style:{height:5,borderRadius:4,background:'#27374a',overflow:'hidden'}},
        h('div',{style:{width:progress+'%',height:'100%',background:'linear-gradient(90deg,#63d7e8,#a28aff)'}})),
      h('div',{style:{display:'flex',justifyContent:'space-between',marginTop:4}},caption(clock(p.positionMs)),caption(clock(p.durationMs)))
    )),
    row(group(
      compact('⏮','Previous track',()=>send('previous'),busy||!p.canPrevious),
      compact(p.playing?'⏸':'▶',p.playing?'Pause':'Play',()=>send(p.playing?'pause':'play'),busy||!song),
      compact('⏭','Next track',()=>send('next'),busy||!p.canNext)
    )),
    row(group(compact('−15s','Seek backward 15 seconds',()=>send('seek',Math.max(0,p.positionMs-15000)),busy||!p.durationMs),
              compact('+15s','Seek forward 15 seconds',()=>send('seek',Math.min(p.durationMs,p.positionMs+15000)),busy||!p.durationMs))),
    row(h('div',{style:{display:'flex',justifyContent:'space-between'}},caption('Prism volume'),caption(p.volume+'%'))),
    row(group(compact('−','Lower Prism volume',()=>send('volume',Math.max(0,p.volume-5)),busy||p.volume===0),
              compact('+','Raise Prism volume',()=>send('volume',Math.min(100,p.volume+5)),busy||p.volume===100))),
    row(group(compact(p.shuffle?'Shuffle on':'Shuffle off','Toggle shuffle',()=>send('shuffle'),busy),
              compact(['Repeat off','Repeat one','Repeat all'][p.repeat]||'Repeat','Cycle repeat',()=>send('repeat'),busy))),
    row(button(showQueue?'Hide upcoming tracks':'Up next ('+p.queue.length+(p.queue.length===12?'+':'')+')',()=>setShowQueue(v=>!v))),
    showQueue ? p.queue.map(q=>h(PanelSectionRow,{key:q.index},button(q.song.title+' — '+q.song.artist,()=>operate(()=>jump(q.index)),busy))) : null,
    row(button(p.liked?'♥ Liked — unlike':'♡ Like current track',()=>send('like'),busy||!song)),
    browsing,
    row(button('Open full Prism',()=>send('open'),busy)),
    row(button('Hide full Prism',()=>send('hide'),busy)),
    row(button('Stop Prism',()=>send('quit'),busy)),
    message ? row(caption(message,{color:'#f9cd8b'})) : null
  );
}
export default definePlugin(() => ({
  name: 'Prism Decky',
  titleView: h('span',null,'Prism Decky'),
  content: h(Content),
  icon: logo(),
  onDismount() {}
}));
