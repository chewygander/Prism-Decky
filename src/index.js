import React, {useState, useEffect, useRef} from 'react';
import {ButtonItem, DialogButton, PanelSection, PanelSectionRow, TextField, Focusable, SliderField} from '@decky/ui';
import {callable, definePlugin, useQuickAccessVisible} from '@decky/api';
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
const logo = (size=30) => h('svg',{width:size,height:size,viewBox:'0 0 48 48','aria-hidden':true},h('path',{d:'M24 4L43 17 35 39 13 39 5 17Z',fill:'#18384b',stroke:'#72e1ef',strokeWidth:2}),h('path',{d:'M24 4v23L5 17M24 27l19-10M24 27l11 12M24 27L13 39',fill:'none',stroke:'#73ddeb',strokeWidth:1.7}),h('path',{d:'M24 27l19-10-8 22z',fill:'#776ee5',opacity:.7}),h('path',{d:'M24 27l-11 12h22z',fill:'#42c9be',opacity:.6}));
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
.prism-mini .pm-volume{display:flex;gap:8px;align-items:center;margin:12px 2px 0}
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
  const volumeTarget=useRef(null),volumeSending=useRef(false),volumeRevision=useRef(0);
  const pending=useRef(false),actionPending=useRef(false),mounted=useRef(true);
  const visible=typeof useQuickAccessVisible==='function'?useQuickAccessVisible():true;
  function absorb(result){
    if(!mounted.current)return;
    if(result.status==='error'){setMessage(result.message);return;}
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
  // Keep the native slider interactive while Prism confirms volume changes.
  // Only one request is in flight; rapid D-pad repeats replace the queued target.
  async function changeVolume(value){
    if(!Number.isFinite(value))return;
    const target=Math.min(100,Math.max(0,Math.round(value)));
    volumeRevision.current++;
    volumeTarget.current=target;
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
        // Merge only volume, never replace newer playback or queue state.
        if(mounted.current)setRemote(previous=>previous.player?{...previous,player:{...previous.player,volume:result.player.volume}}:previous);
        if(volumeTarget.current===next)volumeTarget.current=null;
      }
    }catch(error){
      volumeTarget.current=null;
      if(mounted.current)setMessage(error instanceof Error?error.message:'Prism could not adjust the volume.');
    }finally{
      volumeSending.current=false;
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
  const volumeControl=connected&&typeof SliderField==='function'?
    h('div',{style:{margin:'10px 0 0'}},h(SliderField,{label:'Prism volume',value:volume,min:0,max:100,step:5,showValue:true,valueSuffix:'%',disabled:busy,onChange:changeVolume})):
    h(Focusable,{className:'pm-volume'},icon('volume',18),h('div',{className:'pm-volume-track'},meter(volume)),h('span',{className:'pm-muted'},connected?volume+'%':'—'),btn('minus','Lower volume',()=>changeVolume(Math.max(0,volume-5)),busy||!connected||volume===0),btn('plus','Raise volume',()=>changeVolume(Math.min(100,volume+5)),busy||!connected||volume===100));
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
