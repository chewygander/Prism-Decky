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
const paths = {
  play:'M9 5v14l11-7z', pause:'M8 5v14M16 5v14', previous:'M5 5v14M19 5L7 12l12 7z',
  next:'M19 5v14M5 5l12 7-12 7z', shuffle:'M3 6h3c5 0 7 12 12 12h3m-4-4 4 4-4 4M3 18h3c5 0 7-12 12-12h3m-4-4 4 4-4 4',
  repeat:'M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3',
  search:'M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15zm5.5-2 5 5',
  library:'M4 4v16M9 4v16M14 4l5 16', heart:'M12 21 4 13C-2 6 7 0 12 7c5-7 14-1 8 6z',
  queue:'M3 5h18M3 10h12M3 15h9m5 4v-6l5-1v5M17 19c0 2-4 2-4 0s4-2 4 0',
  external:'M13 3h8v8m0-8L10 14M10 3H3v18h18v-7',
  volume:'M3 9h4l5-5v16l-5-5H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
  chevron:'m9 5 7 7-7 7', back:'m15 5-7 7 7 7', settings:'M4 7h16M4 17h16M9 4v6m6 4v6',
  stop:'M6 6h12v12H6z', minus:'M5 12h14', plus:'M5 12h14M12 5v14'
};
const icon = (name, size=21) => h('svg',{width:size,height:size,viewBox:'0 0 24 24',fill:name==='play'?'currentColor':'none',stroke:'currentColor',strokeWidth:1.75,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},h('path',{d:paths[name]||paths.play}));
// Original Prism icon from Yigder's native Linux package, resized for Decky.
const prismLogo='data:image/png;base64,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';
const logo=(size=30)=>h('img',{src:prismLogo,width:size,height:size,alt:'Prism',style:{width:size,height:size,objectFit:'contain',flexShrink:0}});
const css = `
.prism-mini{--pm-accent:#75dbe7;--pm-text:#f4f8fc;--pm-muted:#a9bcca;color:var(--pm-text);padding:0 12px 16px;box-sizing:border-box;min-width:0;font-family:inherit}
.prism-mini *{box-sizing:border-box}
.prism-mini .pm-card{border-radius:19px;background:linear-gradient(155deg,#1a3d53 0%,#152c40 55%,#14283b 100%);padding:14px 12px 15px;text-align:center;box-shadow:0 6px 16px #0002}
.prism-mini .pm-status{font-size:10px;letter-spacing:.075em;font-weight:700;color:var(--pm-accent);text-transform:uppercase;margin-bottom:11px}
.prism-mini .pm-art{width:clamp(100px,55%,155px);aspect-ratio:1;margin:0 auto 12px;display:grid;place-items:center;background:linear-gradient(145deg,#101b33,#1b344e);border-radius:14px;overflow:hidden;box-shadow:0 9px 20px #08121c66}
.prism-mini .pm-art img{width:100%;height:100%;object-fit:cover;display:block}
.prism-mini .pm-title{font-size:19px;line-height:1.2;font-weight:750;overflow-wrap:anywhere;margin:0 0 3px}
.prism-mini .pm-artist{font-size:13px;color:var(--pm-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.prism-mini .pm-progress{height:5px;background:#40576b;border-radius:99px;overflow:hidden}
.prism-mini .pm-progress>div{height:100%;background:linear-gradient(90deg,#65d7e8,#9be4e6);border-radius:99px}
.prism-mini .pm-time{display:flex;justify-content:space-between;color:var(--pm-muted);font-size:11px;font-variant-numeric:tabular-nums;margin-top:6px}
.prism-mini .pm-controls{display:flex!important;align-items:center;justify-content:space-between;gap:5px;margin-top:12px}
.prism-mini .pm-btn{appearance:none;display:flex!important;align-items:center!important;justify-content:center!important;min-width:0!important;min-height:0!important;max-height:none!important;width:auto!important;height:36px!important;padding:0!important;margin:0!important;border:0!important;background:transparent!important;color:var(--pm-text)!important;border-radius:9px!important;box-shadow:none!important;font-size:14px!important;line-height:1!important;flex:1}
.prism-mini .pm-btn>svg{flex-shrink:0}
.prism-mini .pm-btn.pm-active{color:var(--pm-accent)!important}
.prism-mini .pm-btn.pm-primary{width:54px!important;height:54px!important;border-radius:50%!important;background:#23849b!important;color:white!important;flex:0 0 54px}
.prism-mini .pm-btn:disabled{opacity:.35}
.prism-mini .pm-btn.gpfocus,.prism-mini .pm-btn:focus,.prism-mini .pm-btn:focus-visible,.prism-mini .pm-btn:hover{background:#ffffff22!important;color:#fff!important;outline:2px solid #b5f6ff!important;outline-offset:-2px}
.prism-mini .pm-btn.pm-primary.gpfocus,.prism-mini .pm-btn.pm-primary:focus,.prism-mini .pm-btn.pm-primary:hover{background:#47a9b8!important}
.prism-mini .pm-menu{margin-top:11px;border-top:1px solid #ffffff1e;padding-top:6px}
.prism-mini .pm-nav{justify-content:flex-start!important;gap:10px;width:100%!important;height:auto!important;min-height:42px!important;padding:8px 9px!important;border-radius:9px!important;text-align:left!important}
.prism-mini .pm-nav-text{flex:1;text-align:left;min-width:0;line-height:1.25;overflow-wrap:anywhere}
.prism-mini .pm-nav-arrow{color:var(--pm-muted);display:flex;flex-shrink:0}
.prism-mini .pm-volume{margin:12px 2px 0}
.prism-mini .pm-volume-label{display:flex;align-items:center;justify-content:space-between;font-size:12px;color:var(--pm-muted);margin:0 3px 4px}
.prism-mini .pm-volume-row{display:flex!important;align-items:center;gap:8px}
.prism-mini .pm-volume-track .pm-progress{overflow:visible;position:relative}
.prism-mini .pm-volume-track .pm-progress:after{content:'';position:absolute;top:50%;left:var(--pm-level,0%);transform:translate(-50%,-50%);width:11px;height:11px;border-radius:50%;background:#c5f8ff}
.prism-mini .pm-volume-track .pm-progress>div{transition:none}
.prism-mini .pm-volume .pm-btn.pm-volume-step{background:#203b4e!important}
.prism-mini .pm-volume-track{flex:1;min-width:0}
.prism-mini .pm-volume .pm-btn{flex:0 0 25px;width:25px!important;height:29px!important}
.prism-mini .pm-muted{color:var(--pm-muted);font-size:12px}
.prism-mini .pm-pagehead{display:flex;align-items:center;gap:8px;margin:3px 0 12px;font-size:18px;font-weight:700}
.prism-mini .pm-pagehead .pm-btn{flex:0 0 36px}
.prism-mini .pm-alert{font-size:12px;line-height:1.4;color:#f9cd8b;margin:10px 0}
.prism-mini .pm-list{margin-top:8px}
.prism-mini .pm-list .pm-nav{border-bottom:1px solid #ffffff0b}
.prism-mini .pm-thumb{width:36px;height:36px;object-fit:cover;border-radius:5px;flex-shrink:0}
.prism-mini .pm-text-sub{font-size:11px;color:var(--pm-muted);margin-top:3px}
.prism-mini .pm-action{background:#213e52!important;min-height:36px!important;margin:4px 0!important;padding:8px!important}
.prism-mini .pm-seek{display:flex;gap:6px;margin-top:9px}
.prism-mini .pm-seek .pm-btn{background:#203b4e!important;font-size:12px!important;height:31px!important}
`;
const btn=(name,label,onClick,disabled=false,active=false,primary=false)=>
  h(DialogButton,{className:'pm-btn'+(active?' pm-active':'')+(primary?' pm-primary':''),onClick,disabled,'aria-label':label,title:label},icon(name,primary?25:22));
const action=(label,onClick,disabled=false)=>h(DialogButton,{className:'pm-btn pm-nav pm-action',onClick,disabled},h('span',{className:'pm-nav-text',style:{textAlign:'center'}},label));
const nav=(name,label,onClick,disabled=false,detail=null)=>h(DialogButton,{className:'pm-btn pm-nav',onClick,disabled,'aria-label':label},icon(name,19),h('span',{className:'pm-nav-text'},label),detail?h('span',{className:'pm-muted'},detail):null,h('span',{className:'pm-nav-arrow'},icon('chevron',17)));
const meter=(pct)=>h('div',{className:'pm-progress'},h('div',{style:{width:Math.min(100,Math.max(0,pct||0))+'%'}}));
const listTrack=(track,click,key,disabled)=>h(DialogButton,{key,className:'pm-btn pm-nav',onClick:click,disabled},track?.art?h('img',{className:'pm-thumb',src:track.art,alt:'',referrerPolicy:'no-referrer',onError:e=>{e.currentTarget.style.display='none';}}):icon('play',18),h('span',{className:'pm-nav-text'},track?.title||'Unknown track',h('div',{className:'pm-text-sub'},track?.artist||'')),h('span',{className:'pm-nav-arrow'},icon('chevron',17)));

function Content() {
  const [remote,setRemote]=useState({status:'loading'});
  const [page,setPage]=useState('home');
  const [query,setQuery]=useState('');
  const [browse,setBrowse]=useState(null);
  const [playlistTitle,setPlaylistTitle]=useState('');
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  const [artFailed,setArtFailed]=useState('');
  const [volumeDraft,setVolumeDraft]=useState(null);
  const volumeTarget=useRef(null),volumeSending=useRef(false),volumeRevision=useRef(0),volumeInput=useRef(null),volumeAck=useRef(null);
  const pending=useRef(false),actionPending=useRef(false),mounted=useRef(true);
  const visible=typeof useQuickAccessVisible==='function'?useQuickAccessVisible():true;
  function absorb(result){
    if(!mounted.current)return;
    if(result.status==='error'){setMessage(result.message);return;}
    const ack=volumeAck.current;
    if(result.status==='connected'&&result.player&&ack){
      if(result.player.volume===ack.value||Date.now()>=ack.until){
        volumeAck.current=null;
      }else{
        // A successful command sets the engine immediately, but Prism publishes
        // its PlayerState asynchronously. Ignore a short-lived stale snapshot.
        result={...result,player:{...result.player,volume:ack.value}};
      }
    }else if(result.status!=='connected'){
      volumeAck.current=null;
    }
    setRemote(result);
    if(result.message&&result.status==='connected')setMessage(result.message);
  }
  async function refresh(){
    if(pending.current||actionPending.current||volumeSending.current)return;
    pending.current=true;
    const revision=volumeRevision.current;
    try{const result=await getState();if(!actionPending.current&&!volumeSending.current&&revision===volumeRevision.current)absorb(result);}
    catch{if(mounted.current&&!volumeSending.current&&revision===volumeRevision.current)setRemote({status:'offline',message:'Decky backend unavailable. Try reloading the plugin.'});}
    finally{pending.current=false;}
  }
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  useEffect(()=>{if(!visible)return;refresh();const id=setInterval(refresh,1800);return()=>clearInterval(id);},[visible]);
  async function operate(fn,apply=absorb){
    if(actionPending.current)return;
    actionPending.current=true;setBusy(true);setMessage('');
    try{const result=await fn();if(mounted.current){if(result.status==='error')setMessage(result.message);else apply(result);}}
    catch{if(mounted.current)setMessage('Decky could not reach the plugin backend.');}
    finally{actionPending.current=false;if(mounted.current)setBusy(false);}
  }
  const send=(a,v=null)=>operate(()=>control(a,v));
  // Keep volume interactive while Prism confirms changes.
  // Only one request is in flight; rapid D-pad repeats replace the queued target.
  async function changeVolume(value){
    if(!Number.isFinite(value))return;
    const target=Math.min(100,Math.max(0,Math.round(value)));
    volumeRevision.current++;
    volumeTarget.current=target;
    volumeInput.current=target;
    setVolumeDraft(target);
    if(volumeSending.current)return;
    volumeSending.current=true;
    setMessage('');
    try{
      while(volumeTarget.current!==null){
        const next=volumeTarget.current;
        volumeTarget.current=null;
        const result=await control('volume',next);
        if(result.status!=='connected'||!Number.isFinite(result.player?.volume)){
          throw new Error(result.message||'Prism could not adjust the volume.');
        }
        // The bridge acknowledged the command, not necessarily the new
        // published PlayerState. Keep the requested volume until reconciliation.
        volumeAck.current={value:next,until:Date.now()+4000};
        if(mounted.current)setRemote(previous=>previous.player?{...previous,player:{...previous.player,volume:next}}:previous);
        if(volumeTarget.current===next)volumeTarget.current=null;
      }
    }catch(error){
      volumeTarget.current=null;
      if(mounted.current)setMessage(error instanceof Error?error.message:'Prism could not adjust the volume.');
    }finally{
      volumeSending.current=false;
      volumeInput.current=null;
      if(mounted.current)setVolumeDraft(null);
    }
  }
  const p=remote.player;
  const song=p?.song;
  const connected=remote.status==='connected'&&Boolean(p);
  const playing=connected&&p.playing;
  const progress=p?.durationMs?100*p.positionMs/p.durationMs:0;
  const volume=volumeDraft??p?.volume??0;
  const noTrack=!connected||!song;
  const status=busy&&!connected?'Starting Prism…':connected?(p.buffering?'Buffering…':playing?'Playing':song?'Paused':'Ready'):'Background player';
  const goto=(next)=>{setMessage('');setBrowse(null);setPage(next);};
  const openLibrary=(next)=>{goto(next);operate(library,setBrowse);};
  const openPlaylist=(item)=>{setPlaylistTitle(item.title);goto('playlist');operate(()=>playlist(item.index),setBrowse);};
  const startTrack=(fn)=>operate(fn,result=>{absorb(result);setPage('home');});
  const back=()=>page==='playlist'?openLibrary('playlists'):goto('home');
  const pageHeader=(title)=>h(Focusable,{className:'pm-pagehead'},btn('back','Back',back,busy),h('span',null,title));
  const alert=message?h('div',{className:'pm-alert',role:'status'},message):remote.status==='offline'?h('div',{className:'pm-alert'},remote.message):null;
  // Steam's own SliderField still repeated slowly on real hardware. Use
  // native focusable buttons with direct directional input instead.
  // GamepadButton.DIR_LEFT=11, DIR_RIGHT=12 (Decky FooterLegend API).
  const adjustVolume=delta=>{
    if(!connected||busy)return;
    const current=volumeInput.current??volumeAck.current?.value??volume;
    const next=Math.max(0,Math.min(100,current+delta));
    if(next!==current)changeVolume(next);
  };
  const volumeDirection=e=>{
    const direction=e?.detail?.button;
    if(!connected||busy||(direction!==11&&direction!==12))return false;
    e.preventDefault?.();e.stopPropagation?.();
    adjustVolume(direction===11?-5:5);
    return true;
  };
  const volumeStep=(name,label,delta)=>h(DialogButton,{
    className:'pm-btn pm-volume-step','aria-label':label,disabled:busy||!connected,
    onClick:()=>adjustVolume(delta),onGamepadDirection:volumeDirection,
    onKeyDown:e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();e.stopPropagation();adjustVolume(e.key==='ArrowLeft'?-5:5);}}
  },icon(name,19));
  const volumeControl=h('div',{className:'pm-volume'},
    h('div',{className:'pm-volume-label'},h('span',null,'Prism volume'),h('span',{'aria-live':'polite'},connected?volume+'%':'—')),
    h(Focusable,{className:'pm-volume-row','flow-children':'row'},
      volumeStep('minus','Lower volume',-5),
      h('div',{className:'pm-volume-track',style:{'--pm-level':volume+'%'},role:'meter','aria-label':'Prism volume','aria-valuemin':0,'aria-valuemax':100,'aria-valuenow':volume},meter(volume)),
      volumeStep('plus','Raise volume',5)));
  let body;
  if(page==='home'){
    body=h(React.Fragment,null,
      h('div',{className:'pm-card'},
        h('div',{className:'pm-status'},status),
        h('div',{className:'pm-art'},song?.art&&song.art!==artFailed?h('img',{src:song.art,alt:'',referrerPolicy:'no-referrer',onError:()=>setArtFailed(song.art)}):logo(96)),
        h('div',{className:'pm-title'},song?.title||'Resume listening'),
        h('div',{className:'pm-artist'},song?.artist||(connected?'Search or choose a playlist':'Start Prism in Gaming Mode')),
        h('div',{style:{marginTop:15}},meter(progress),h('div',{className:'pm-time'},h('span',null,clock(p?.positionMs)),h('span',null,clock(p?.durationMs)))),
        h(Focusable,{className:'pm-controls'},
          btn('shuffle','Shuffle '+(p?.shuffle?'on':'off'),()=>send('shuffle'),busy||!connected,p?.shuffle),
          btn('previous','Previous track',()=>send('previous'),busy||!p?.canPrevious),
          btn(playing?'pause':'play',playing?'Pause':connected?'Play':'Play / resume',()=>send(playing?'pause':'play'),busy||(connected&&!song),false,true),
          btn('next','Next track',()=>send('next'),busy||!p?.canNext),
          btn('repeat',['Repeat off','Repeat one','Repeat all'][p?.repeat||0]||'Repeat',()=>send('repeat'),busy||!connected,Boolean(p?.repeat))
        )
      ),
      volumeControl,
      h('div',{className:'pm-menu'},
        nav('search','Search music',()=>goto('search'),busy),
        nav('library','Your playlists',()=>openLibrary('playlists'),busy),
        nav('heart','Liked songs',()=>openLibrary('liked'),busy),
        nav('queue','Play queue',()=>goto('queue'),busy,connected?String(p.queue.length)+(p.queue.length===12?'+':''):null),
        nav('settings','Playback options',()=>goto('options'),busy)
      ));
  }else if(page==='search'){
    body=h(React.Fragment,null,pageHeader('Search music'),
      h(TextField,{label:'Search songs or artists',value:query,placeholder:'Search Prism',onChange:e=>setQuery(e.target.value),disabled:busy}),
      action(busy?'Searching…':'Search',()=>operate(()=>search(query),setBrowse),busy||!query.trim()),
      h('div',{className:'pm-list'},browse?.songs?.map(item=>listTrack(item,()=>startTrack(()=>playResult(item.index)),item.index,busy))),
      browse&&!browse.songs?.length?h('div',{className:'pm-muted'},'No results found.'):null);
  }else if(page==='playlists'){
    body=h(React.Fragment,null,pageHeader('Your playlists'),
      busy?h('div',{className:'pm-muted'},'Loading your playlists…'):null,
      h('div',{className:'pm-list'},browse?.playlists?.map(item=>h('div',{key:item.index},nav('library',item.title,()=>openPlaylist(item),busy)))),
      browse&&!browse.playlists?.length?h('div',{className:'pm-muted'},'No playlists found.'):null,
      action('Refresh playlists',()=>operate(library,setBrowse),busy));
  }else if(page==='liked'||page==='playlist'){
    body=h(React.Fragment,null,pageHeader(page==='liked'?'Liked songs':playlistTitle),
      busy?h('div',{className:'pm-muted'},'Loading songs…'):null,
      browse?.songs?.length?action('Play all',()=>startTrack(()=>playCollection(0)),busy):null,
      h('div',{className:'pm-list'},browse?.songs?.map(item=>listTrack(item,()=>startTrack(()=>playCollection(item.index)),item.index,busy))),
      browse&&!browse.songs?.length?h('div',{className:'pm-muted'},'No songs found.'):null);
  }else if(page==='queue'){
    body=h(React.Fragment,null,pageHeader('Play queue'),
      song?h('div',{className:'pm-muted',style:{marginBottom:8}},'Now playing: '+song.title):null,
      h('div',{className:'pm-list'},p?.queue?.map(item=>listTrack(item.song,()=>startTrack(()=>jump(item.index)),item.index,busy))),
      !p?.queue?.length?h('div',{className:'pm-muted'},'Your queue is empty. Search or choose a playlist.'):null);
  }else{
    body=h(React.Fragment,null,pageHeader('Playback options'),
      nav('heart',p?.liked?'Unlike current track':'Like current track',()=>send('like'),busy||noTrack),
      h(Focusable,{className:'pm-seek'},
        h(DialogButton,{className:'pm-btn',onClick:()=>send('seek',Math.max(0,p.positionMs-15000)),disabled:busy||!p?.durationMs},'−15s'),
        h(DialogButton,{className:'pm-btn',onClick:()=>send('seek',Math.min(p.durationMs,p.positionMs+15000)),disabled:busy||!p?.durationMs},'+15s')),
      nav('stop','Stop Prism',()=>operate(()=>control('quit'),result=>{absorb(result);goto('home');}),busy||!connected));
  }
  return h('div',{className:'prism-mini'},h('style',null,css),body,alert);
}
export default definePlugin(()=>({name:'Prism Decky',titleView:h('span',null,'Prism Music'),content:h(Content),icon:logo(25),onDismount(){}}));
