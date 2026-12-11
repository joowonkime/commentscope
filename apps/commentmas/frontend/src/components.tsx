import {getLanguage,t,useLanguage} from './i18n';
import LanguageSwitcher from './LanguageSwitcher';
import AccountMenu from './AccountMenu';
import {useAccount} from './AccountContext';
import {useEffect,useLayoutEffect,useRef,useState,type CSSProperties,type ReactNode} from 'react';
import {task} from './api';
import {alignmentLabel,alignmentTone,compact,number,ordered,percent,visual,type Agent,type Alignment,type Catalog,type Comparison,type SourceComment,type Stage,type Statistics} from './types';

export function IconComment({size=13}:{size?:number}){return <svg className="ico" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/></svg>;}
export function IconLike({size=13}:{size?:number}){return <svg className="ico" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 10v12"/><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/></svg>;}
export function IconPencil({size=13}:{size?:number}){return <svg className="ico" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/></svg>;}

/** Unnamed group (Other opinions): plain grey disc with a darker silhouette. */
export function AnonAvatar({size=48}:{size?:number}){
  return <svg className="avatar anon-avatar" width={size} height={size} viewBox="0 0 48 48" aria-hidden="true"><defs><clipPath id="anon-clip"><circle cx="24" cy="24" r="24"/></clipPath></defs><circle cx="24" cy="24" r="24" fill="#d6d2e3"/><g clipPath="url(#anon-clip)" fill="#8d88a3"><circle cx="24" cy="19" r="8"/><path d="M8 48c0-10 7.2-16.5 16-16.5S40 38 40 48z"/></g></svg>;
}

export function Avatar({id,size=48}:{id:string;size?:number}){
  const v=visual(id);
  return v.emoji?<span className="avatar emoji-avatar" aria-hidden="true" data-emoji={v.emoji} style={{width:size,height:size,fontSize:Math.round(size*.51),background:v.color+'16',borderColor:v.color+'30'}}>{v.emoji}</span>:<img className="avatar" src={`/assets/${v.avatar}`} width={size} height={size} alt=""/>;
}
export function Avatars({ids}:{ids:string[]}){return <div className={`avatars ${ids.length===1?'single':''}`}>{ids.slice(0,3).map(id=><Avatar key={id} id={id} size={ids.length===1?36:24}/>)}</div>;}
export function Spinner({label=t("Loading…")}:{label?:string}){return <div className="loading" role="status"><span className="spinner"/>{label}</div>;}
export function Modal({children,onClose,label,className=''}:{children:ReactNode;onClose:()=>void;label:string;className?:string}){
  const ref=useRef<HTMLDivElement>(null);
  useEffect(()=>{const before=document.activeElement as HTMLElement;const previous=document.body.style.overflow;document.body.style.overflow='hidden';ref.current?.focus();const key=(event:KeyboardEvent)=>{if(event.key==='Escape')onClose();if(event.key==='Tab'){const targets=ref.current?.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input,textarea,[tabindex="0"]');if(!targets?.length)return;const first=targets[0],last=targets[targets.length-1];if(event.shiftKey&&(document.activeElement===first||document.activeElement===ref.current)){event.preventDefault();last.focus();}else if(!event.shiftKey&&(document.activeElement===last||document.activeElement===ref.current)){event.preventDefault();first.focus();}}};document.addEventListener('keydown',key);return()=>{document.body.style.overflow=previous;document.removeEventListener('keydown',key);before?.focus();};},[onClose]);
  return <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}><div className={`modal ${className}`} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} ref={ref}>{children}</div></div>;
}
export function Close({onClick}:{onClick:()=>void}){return <button className="icon-button close" aria-label={t("Close dialog")} onClick={onClick}>×</button>;}
const STEPS:[Stage,string][]=[['explore','Explore'],['converse','Converse'],['reflect','Reflect']];
export function Header({stage,onStage,video,onEdit,onHome,onMyPage}:{onHome:()=>void;onMyPage?:()=>void;stage:Stage;onStage:(s:Stage)=>void;video:Catalog['video'];onEdit:()=>void}){
  const account=useAccount();
  return <header className="global-header"><button className="brand" aria-label={t("Choose a video")} title={t("Choose a video")} onClick={onHome}><img src="/assets/logo-text.png" width="89" height="15" alt="Re.View"/></button><nav className="step-nav" aria-label={t("Main navigation")}>{STEPS.map(([id,label],i)=>{const current=STEPS.findIndex(([s])=>s===stage);return <button key={id} aria-label={t(label)} aria-current={stage===id?'step':undefined} className={stage===id?'selected':i<current?'passed':''} onClick={()=>onStage(id)}><span className="step-num" aria-hidden="true">{i<current?'✓':`0${i+1}`}</span><span className="step-label" aria-hidden="true">{t(label)}</span></button>;})}</nav><div className="header-right"><LanguageSwitcher/><a className="video-link" href={video.url} target="_blank" rel="noreferrer">{t("↗  Original video")}</a>{account?<AccountMenu onMyPage={onMyPage} onInitial={onEdit}/>:<button className="user-avatar" onClick={onEdit} aria-label={t("Edit your initial view")}>U</button>}</div></header>;
}
export function InitialView({catalog,value,onSave,readOnly=false}:{catalog:Catalog;value:string;onSave:(text:string)=>void;readOnly?:boolean}){
  const [draft,setDraft]=useState(value);
  useEffect(()=>{if(readOnly)setDraft(value);},[value,readOnly]);
  return <main className="before-view"><section className="video-preview"><div className="video-picture"><img src={catalog.video.thumbnail_url||`https://i.ytimg.com/vi/${catalog.video.video_id}/hqdefault.jpg`} alt={t("Source video preview")}/><a href={catalog.video.url} target="_blank" rel="noreferrer" className="watch-video">{t("▶   Watch the original video ↗")}</a></div><h2>{catalog.video.title}</h2><p>{number(catalog.counts.collected)} {t("collected comments")}{catalog.video.reported_comment_count?t(" · {0} reported on YouTube",{"0":number(Number(catalog.video.reported_comment_count))}):''}{catalog.video.limit_reached?t(" · Limited snapshot"):''} {t("· Explore the perspectives behind them")}</p></section><section className="initial-editor"><p className="eyebrow">{readOnly?t("RECORDED INITIAL VIEW"):t("BEFORE YOU EXPLORE")}</p><h1>{readOnly?<>{t("Where this journey")} <em>{t("began")}</em></>:<>{t("What do you")} <em>{t("think")}</em>?</>}</h1><p className="muted">{readOnly?t("This example opinion sets the starting point for the conversations. Follow the steps to see what happened next."):<>{t("Start with your own point of view.")}<br/>{t("You’ll get to explore other perspectives after saving your initial thoughts.")}</>}</p><div className="opinion-input"><textarea readOnly={readOnly} aria-label={t("Your initial view")} maxLength={12000} placeholder={t("What is your view on the topic of this video? What matters most to you?")} value={draft} onChange={e=>setDraft(e.target.value)}/><div className="input-count">{!readOnly&&<button className="text-button" onClick={()=>setDraft('')}>{t("× Clear")}</button>}<span>{draft.trim()?draft.trim().split(/\s+/).length:0} {t("words ·")} {number(draft.length)} {t("/ 12,000 characters")}</span></div></div><button className="primary" disabled={!draft.trim()} onClick={()=>onSave(draft.trim())}>{readOnly?t("Explore these perspectives"):t("Save & explore perspectives")} <img src="/assets/rightarrow.svg" alt="" width="22" height="22"/></button></section></main>;
}
export type SortKey='all'|'similar'|'new'|'liked';
export const SORTS:[SortKey,string][]=[['all','All viewpoints'],['similar','Similar to me'],['new','New considerations'],['liked','Most liked']];
const noveltyLabel=(n:number)=>n>=67?t("Mostly new"):n>=34?t("Some new points"):t("Mostly familiar");
// One cached alignment request serves Explore and the New chat list (task() dedupes identical calls).
export function useAlignment(initial:string){
  const language=useLanguage();
  const [alignment,setAlignment]=useState<Record<string,Alignment>|null>(null),[error,setError]=useState(false),[attempt,setAttempt]=useState(0);
  useEffect(()=>{const controller=new AbortController();setAlignment(null);setError(false);if(initial.trim())task<{agents:Alignment[]}>('/alignment',{initial_opinion:initial},controller.signal).then(r=>setAlignment(Object.fromEntries(r.agents.map(a=>[a.agent_id,a])))).catch(e=>{if(e.name!=='AbortError')setError(true);});return()=>controller.abort();},[initial,attempt,language]);
  return {alignment,error,retry:()=>setAttempt(x=>x+1)};
}
export function sortAgents(agents:Agent[],sort:SortKey,alignment:Record<string,Alignment>|null){
  const base=ordered(agents);
  const by:((a:Agent)=>number)|null=sort==='similar'?a=>alignment?.[a.agent_id]?.score??0:sort==='new'?a=>alignment?.[a.agent_id]?.novelty??0:sort==='liked'?a=>a.statistics.like_count:null;
  return by&&(sort==='liked'||alignment)?[...base].sort((a,b)=>by(b)-by(a)):base;
}
function sortLabel(sort:SortKey,agent:Agent,agents:Agent[],alignment:Record<string,Alignment>|null){
  if(sort==='liked'){const rank=[...agents].sort((a,b)=>b.statistics.like_count-a.statistics.like_count).findIndex(a=>a.agent_id===agent.agent_id)+1;return {text:rank===1?t("Most liked"):t("#{0} in likes",{"0":rank}),tone:'liked'};}
  const al=alignment?.[agent.agent_id];if(!al||sort==='all')return null;
  return sort==='similar'?{text:alignmentLabel(al.score),tone:alignmentTone(al.score)}:{text:noveltyLabel(al.novelty),tone:al.novelty>=34?'new':'familiar'};
}
// Sort-specific measure on each card: the meter stays visible, its explanation folds away.
type Measure={heading:string;label:string;tone:string;value:number;ends:[string,string];detailLabel:string;detail:ReactNode};
const MEASURE_HEADING={similar:'VS. YOUR VIEW',new:'NEW FOR YOU',liked:'COMMENT LIKES'} as const;
function cardMeasure(mode:'similar'|'new'|'liked',agent:Agent,alignment:Alignment|undefined,rank:number,max:number):Measure|null{
  if(mode==='liked'){
    const top=[...agent.representative_comments].sort((x,y)=>y.like_count-x.like_count)[0];
    return {heading:MEASURE_HEADING.liked,label:rank===1?t("Most liked"):t("#{0} in likes",{"0":rank}),tone:'liked',value:max?Math.round(agent.statistics.like_count/max*100):0,ends:[t("Fewer likes"),t("Most likes")],detailLabel:t("Top comment"),detail:<><span className="stat-line"><IconLike/>{compact(agent.statistics.like_count)} {t("likes")}</span> · {percent(agent.statistics.like_share)} {t("of likes on opinion comments")}{top&&<span className="top-comment">{t("Top comment: “")}{top.text}”</span>}</>};
  }
  if(!alignment)return null;
  if(mode==='similar'){const v=alignment.score;return {heading:MEASURE_HEADING.similar,label:alignmentLabel(v),tone:alignmentTone(v),value:v,ends:[t("Different"),t("Similar")],detailLabel:t("Why this match"),detail:alignment.reason};}
  const v=alignment.novelty;return {heading:MEASURE_HEADING.new,label:noveltyLabel(v),tone:v>=34?'new':'familiar',value:v,ends:[t("Familiar"),t("New")],detailLabel:t("What’s new"),detail:alignment.new_point};
}
function MeasureMeter({mode,m,error}:{mode:'similar'|'new'|'liked';m:Measure|null;error:boolean}){
  if(!m)return <><h3>{t(MEASURE_HEADING[mode])}</h3><div className={`alignment-scale ${error?'':'loading'}`}><span className="alignment-track"/></div><p className="alignment-reason muted">{error?t("Comparison unavailable."):t("Comparing with your view…")}</p></>;
  return <><div className="alignment-head"><h3>{t(m.heading)}</h3><span className={`alignment-label ${m.tone}`}>{m.label}</span></div><div className="alignment-scale" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={m.value} aria-label={`${t(m.heading)}: ${m.label}`}><span className="alignment-track"/><span className="alignment-marker" style={{left:`${m.value}%`}}/></div><div className="alignment-ends"><span>{m.ends[0]}</span><span>{m.ends[1]}</span></div></>;
}
export function Explore({catalog,initial,sort,onSort,onAgent,onComments,onEdit,onNewChat}:{catalog:Catalog;initial:string;sort:SortKey;onSort:(s:SortKey)=>void;onAgent:(a:Agent)=>void;onComments:(group:string)=>void;onEdit:()=>void;onNewChat:()=>void}){
  const {alignment,error:alignError,retry}=useAlignment(initial),[info,setInfo]=useState(false);
  const infoRef=useRef<HTMLDivElement>(null);
  useEffect(()=>{if(!info)return;const close=(e:Event)=>{if(e instanceof KeyboardEvent?e.key==='Escape':!infoRef.current?.contains(e.target as Node))setInfo(false);};document.addEventListener('mousedown',close);document.addEventListener('keydown',close);return()=>{document.removeEventListener('mousedown',close);document.removeEventListener('keydown',close);};},[info]);
  const base=ordered(catalog.agents);
  const [hot,setHot]=useState<string|null>(null);
  const agents=sortAgents(catalog.agents,sort,alignment);
  const mostLiked=Math.max(...agents.map(a=>a.statistics.like_count));
  const likeRank=Object.fromEntries([...base].sort((a,b)=>b.statistics.like_count-a.statistics.like_count).map((a,i)=>[a.agent_id,i+1]));
  const mode:'why'|'similar'|'new'|'liked'=sort==='all'?'why':sort;
  return <main className="explore"><div className="explore-heading"><div><p className="eyebrow">{t("STEP 01 · EXPLORE DIVERSE PERSPECTIVES")}</p><h1>{t('Here’s what {count} comments are saying',{count:number(catalog.counts.keep)})}</h1>{catalog.counts.collected>catalog.counts.keep&&<p className="explore-basis">{t('Comments that state a view, out of {count} collected. All percentages below are based on these.',{count:number(catalog.counts.collected)})}</p>}</div><div className="explore-tools"><div className="info-wrap" ref={infoRef}><button className="tool-button" aria-expanded={info} aria-controls="explore-info" onClick={()=>setInfo(!info)}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="7.6" r=".6"/></svg>{t("How this works")}</button>{info&&<div className="info-popover" id="explore-info" role="dialog" aria-label={t("How these perspectives were built")}><div className="info-steps"><div><strong>{number(catalog.counts.collected)}</strong><small>{t("comments collected")}</small></div><span aria-hidden="true">›</span><div><strong>{number(catalog.counts.keep)}</strong><small>{t("with a view")}</small></div><span aria-hidden="true">›</span><div className="accent"><strong>{base.length} {t("perspectives")}</strong><small>{t('each an AI agent')}</small></div></div><p>{t("We collected")} {number(catalog.counts.collected)} {t("comments from the video and kept the")} {number(catalog.counts.keep)} {t("that express a view;")} {number(catalog.counts.exclude)} {t("without an opinion were set aside")}{catalog.counts.review?t(", and {0} await review",{"0":number(catalog.counts.review)}):''}.</p><p>{t("Comments with similar positions are grouped into up to five perspectives. Each perspective is an AI agent that speaks only from its own group’s comments. It represents those comments, not a real person.")}</p><p>{number(catalog.counts.other)} {t("comments that don’t clearly fit a group stay under Other opinions. Likes show engagement, not verified agreement.")}</p></div>}</div><button className="tool-button" onClick={()=>onComments('other')} title={t("{0} comments that don’t clearly fit a perspective",{"0":number(catalog.counts.other)})}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/><path d="M8 12h.01M12 12h.01M16 12h.01"/></svg>{t("Browse other opinions")}</button><button className="tool-button" onClick={onEdit}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/></svg>{t("Your initial view")}</button></div></div>{catalog.video.limit_reached&&<p className="analysis-notes">{t("Limited snapshot of")} {number(catalog.counts.collected)} {t("comments · newest threads first, with replies if selected. This is not a random sample of the whole comment section.")}</p>}<div className="explore-sort" role="group" aria-label={t("Explore perspectives by")}><span>{t("Explore perspectives by")}</span>{SORTS.map(([k,label])=><button key={k} className={sort===k?'active':''} disabled={(k==='similar'||k==='new')&&!alignment} aria-pressed={sort===k} onClick={()=>onSort(k)}>{t(label)}</button>)}{alignError&&<button className="inline-link" onClick={retry}>{t("Retry comparison")}</button>}</div><section className="perspective-grid" style={{'--perspective-count':Math.max(1,agents.length)} as CSSProperties} aria-label={t("Perspectives")}>{agents.map(a=>{const v=visual(a.agent_id),s=a.statistics,[lead]=splitLead(a.stance);return <article className={`perspective-card${hot&&hot!==a.agent_id?' dimmed':''}`} data-testid={`card-${a.agent_id}`} key={a.agent_id} style={{'--accent':v.color} as CSSProperties}><button className="card-open" aria-label={t("Open {0}",{"0":a.title})} onClick={()=>onAgent(a)}/><span className="card-accent"/><div className="card-body"><div className="card-head"><Avatar id={a.agent_id}/><div><h2>{a.title}</h2>{a.subtitle&&<p>{a.subtitle}</p>}</div><span className="open-details" aria-hidden="true"><img src="/assets/arrowupright.svg" width="16" height="16" alt=""/></span></div><p className="card-stance">{lead}</p>{mode==='why'?<><div className="card-stats"><span><i aria-hidden="true"><IconComment/></i><strong>{percent(s.comment_share)}</strong> {t("of comments")}</span><span><i aria-hidden="true"><IconLike/></i><strong>{compact(s.like_count)}</strong> {t("likes")}</span></div><WhyPanel label={t("Why they think so")}>{a.reasoning}</WhyPanel></>:(mode==='liked'||initial.trim())&&(()=>{const m=cardMeasure(mode,a,alignment?.[a.agent_id],likeRank[a.agent_id],mostLiked);return <><div className={`card-alignment mode-${mode}`}><MeasureMeter mode={mode} m={m} error={alignError}/></div>{m&&<><WhyPanel label={m.detailLabel}>{m.detail}</WhyPanel></>}</>;})()}</div></article>;})}</section><Dumbbell catalog={catalog} agents={base} onAgent={onAgent} onOther={()=>onComments('other')} onHot={setHot}/><div className="explore-footer"><button className="primary" onClick={onNewChat}>{catalog.read_only?t("Read the conversations"):t("Converse with the perspectives →")}</button></div></main>;
}

// Share of comments vs share of likes per perspective, on one shared 0–max axis.
function InfoTip({label,children}:{label:string;children:ReactNode}){
  const [open,setOpen]=useState(false);
  const ref=useRef<HTMLSpanElement>(null);
  useEffect(()=>{if(!open)return;const out=(e:PointerEvent)=>{if(!ref.current?.contains(e.target as Node))setOpen(false);};const esc=(e:KeyboardEvent)=>{if(e.key==='Escape')setOpen(false);};document.addEventListener('pointerdown',out);document.addEventListener('keydown',esc);return()=>{document.removeEventListener('pointerdown',out);document.removeEventListener('keydown',esc);};},[open]);
  return <span className={`infotip${open?' open':''}`} ref={ref}><button type="button" className="infotip-btn" aria-label={label} aria-expanded={open} onClick={()=>setOpen(v=>!v)}><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="7.6" r=".6"/></svg></button><span className="infotip-pop" role="tooltip">{children}</span></span>;
}

function Fold({text,index,badge}:{text:string;index?:number;badge?:ReactNode}){
  const [head,rest]=splitLead(text);
  const row=<span className="fold-row">{index!==undefined&&<span className="fold-num" aria-hidden="true">{index}</span>}<span className="fold-head">{head}</span>{badge}{rest&&<span className="fold-chev" aria-hidden="true"/>}</span>;
  return rest?<details className="fold"><summary>{row}</summary><p className="fold-rest">{rest}</p></details>:<div className="fold">{row}</div>;
}
type KeywordSet={arguments:string[];variations:string[]};
type Bubble={key:string;kind:'argument'|'variation';label:string;text:string;count:number};
/** Places circles largest-first along a wide elliptical spiral, so they settle into one cloud. Deterministic. */
function packBubbles(radii:number[],gap=7){
  const placed:{x:number;y:number;r:number}[]=[];
  for(const r of radii){
    let spot={x:0,y:0};
    if(placed.length)for(let step=1;step<6000;step++){
      const angle=step*.3,distance=step*.55,x=Math.cos(angle)*distance*1.7,y=Math.sin(angle)*distance*.75;
      if(placed.every(p=>Math.hypot(p.x-x,p.y-y)>=p.r+r+gap)){spot={x,y};break;}
    }
    placed.push({...spot,r});
  }
  return placed;
}
const KIND_TITLE={argument:'Why they hold this view',variation:'Where the group splits'} as const;
function KeywordCloud({bubbles,radius}:{bubbles:Bubble[];radius:(count:number)=>number}){
  const [selected,setSelected]=useState<string|null>(null);
  // Shrink the label until its longest word fits the circle, so words never break mid-word.
  const wordEm=(word:string)=>Array.from(word).reduce((sum,ch)=>sum+(/[\u1100-\u11ff\u3130-\u318f\uac00-\ud7af\u4e00-\u9fff]/.test(ch)?.95:.6),0);
  const fontPx=(label:string,r:number)=>Math.max(9.5,Math.min(Math.max(11,r*.22),r*1.5/Math.max(1,...label.split(/\s+/).map(wordEm))));
  const sorted=[...bubbles].sort((a,b)=>b.count-a.count);
  const spots=packBubbles(sorted.map(b=>radius(b.count)));
  const minX=Math.min(...spots.map(s=>s.x-s.r)),maxX=Math.max(...spots.map(s=>s.x+s.r));
  const minY=Math.min(...spots.map(s=>s.y-s.r)),maxY=Math.max(...spots.map(s=>s.y+s.r));
  const width=maxX-minX,height=maxY-minY;
  const active=bubbles.find(b=>b.key===selected);
  return <>
    <div className="kw-stage"><div className="kw-cloud" style={{aspectRatio:`${width} / ${height}`,maxWidth:width}}>
      {sorted.map((b,i)=>{const s=spots[i];return <button key={b.key} type="button" className={`kw-bubble ${b.kind}${selected===b.key?' selected':''}`} aria-pressed={selected===b.key}
        aria-label={`${b.label} · ${b.count} ${t("comments")}`}
        style={{left:`${(s.x-s.r-minX)/width*100}%`,top:`${(s.y-s.r-minY)/height*100}%`,width:`${2*s.r/width*100}%`,fontSize:`max(9.5px,${fontPx(b.label,s.r)/width*100}cqw)`,animationDelay:`${i*45}ms`}}
        onClick={()=>setSelected(selected===b.key?null:b.key)}><span className="kw-label">{b.label}</span><span className="kw-count"><IconComment size={10}/>{b.count}</span></button>;})}
    </div></div>
    <div className={`kw-detail${active?' open':''}`} aria-live="polite">{active?<><p className="kw-detail-kind"><IconComment size={12}/>{active.count} {t("comments")}</p><h4>{active.label}</h4><p>{active.text}</p></>:<p className="kw-detail-hint">{t("Select a keyword to read what this part of the group says.")}</p>}</div>
  </>;
}
function ProfileBody({agent}:{agent:Agent}){
  const language=useLanguage();
  const [lead]=splitLead(agent.stance);
  const [keywords,setKeywords]=useState<KeywordSet|'error'|null>(null);
  useEffect(()=>{const controller=new AbortController();setKeywords(null);task<{agents:Record<string,KeywordSet>}>('/keywords',{},controller.signal).then(r=>{const k=r.agents[agent.agent_id];setKeywords(k&&k.arguments.length===agent.arguments.length&&k.variations.length===agent.variations.length?k:'error');}).catch(e=>{if(e.name!=='AbortError')setKeywords('error');});return()=>controller.abort();},[agent.agent_id,agent.arguments.length,agent.variations.length,language]);
  const ready=keywords&&keywords!=='error'?keywords:null;
  const groups=([['argument',agent.arguments,ready?.arguments],['variation',agent.variations,ready?.variations]] as const)
    .map(([kind,items,labels])=>({kind,bubbles:items.map((x,i):Bubble=>({key:`${kind}${i}`,kind,label:labels?.[i]??'',text:x.text,count:x.comment_ids.length}))}))
    .filter(g=>g.bubbles.length>0);
  // One size scale for both clouds, so equal circles mean equal comment counts across the two panels.
  const counts=groups.flatMap(g=>g.bubbles.map(b=>b.count)),lo=Math.min(...counts),hi=Math.max(...counts);
  const radius=(c:number)=>{const share=hi>lo?(c-lo)/(hi-lo):.5;return Math.sqrt(40*40+share*(78*78-40*40));};
  return <div className="profile-body profile-v2" style={{'--accent':visual(agent.agent_id).color} as CSSProperties}>
    <section className="profile-lead"><p className="eyebrow">{t("In one line")}</p><p className="profile-lead-text">{lead}</p><details className="profile-full"><summary>{t("Read the full summary")}</summary><p>{agent.full_stance}</p></details></section>
    {groups.length>0&&<section className="kw-section">{ready&&<p className="kw-note">{t("Bigger circle = more related comments")}</p>}<div className="kw-columns">{groups.map(g=><div key={g.kind} className={`kw-column ${g.kind}`}>
      <h3><i className={`kw-dot ${g.kind}`} aria-hidden="true"/>{t(KIND_TITLE[g.kind])} <small>{g.bubbles.length}</small></h3>
      {keywords==='error'?<div className={`fold-list${g.kind==='variation'?' quiet':''}`}>{g.bubbles.map((b,i)=><Fold key={b.key} index={g.kind==='argument'?i+1:undefined} text={b.text} badge={g.kind==='argument'&&b.count?<span className="fold-badge">{b.count} {t("comments")}</span>:undefined}/>)}</div>
        :ready?<KeywordCloud key={agent.agent_id+g.kind} bubbles={g.bubbles} radius={radius}/>:<Spinner label={t("Drawing the keyword map…")}/>}
    </div>)}</div></section>}
    {agent.limitations.length>0&&<details className="profile-limits"><summary>{t("What these comments can’t establish (")}{agent.limitations.length})</summary><ul>{agent.limitations.map(t=><li key={t}>{t}</li>)}</ul></details>}
  </div>;
}

/** First sentence = the card's headline claim; the rest moves into the hover panel. */
function splitLead(text:string):[string,string]{const m=text.trim().match(/^(.+?[.!?])\s+(\S[\s\S]*)$/);return m?[m[1],m[2]]:[text.trim(),''];}

function WhyPanel({label,more,children}:{label:string;more?:string;children:ReactNode}){
  const ref=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{const el=ref.current,card=el?.closest<HTMLElement>('.perspective-card');if(!el||!card)return;const set=()=>card.style.setProperty('--why-h',`${el.getBoundingClientRect().height}px`);set();const ro=new ResizeObserver(set);ro.observe(el);return()=>ro.disconnect();},[]);
  return <div className="card-why"><div className="card-why-inner" ref={ref}>{more&&<p className="card-more">{more}</p>}<p><strong>{label}</strong>{children}</p></div></div>;
}

type DbView='comments'|'likes';
const DB_VIEWS:{id:DbView;label:string;short:string;icon:string}[]=[{id:'comments',label:'Share of comments',short:'Comments',icon:'ring'},{id:'likes',label:'Share of likes',short:'Likes',icon:'dot'}];
function Dumbbell({catalog,agents,onAgent,onOther,onHot}:{catalog:Catalog;agents:Agent[];onAgent:(a:Agent)=>void;onOther:()=>void;onHot:(id:string|null)=>void}){
  const [view,setView]=useState<DbView>('comments');
  const rowEls=useRef(new Map<string,HTMLElement>());
  const before=useRef(new Map<string,number>());
  const other=catalog.other_statistics;
  const base=[...agents].map(a=>({key:a.agent_id,name:a.title,color:visual(a.agent_id).color,cm:a.statistics.comment_share,lk:a.statistics.like_share,agent:a as Agent|null}));
  const by=view==='likes'?(r:typeof base[number])=>r.lk:(r:typeof base[number])=>r.cm;
  const rows=[...base.sort((a,b)=>by(b)-by(a)),{key:'other',name:t("Other opinions · {0}",{"0":number(catalog.counts.other)}),color:'#a8a3bd',cm:other.comment_share,lk:other.like_share,agent:null as Agent|null}];
  const top=Math.max(...rows.flatMap(r=>[r.cm,r.lk]));
  const maxV=Math.max(.2,Math.ceil((top+.04)*10)/10);
  const ticks=[0,.2,.4,.6,.8,1].filter(t=>t<=maxV+1e-9);
  const pct=(v:number)=>v/maxV*100;
  const x=(v:number)=>`${pct(v)}%`;
  const choose=(v:DbView)=>{if(v===view)return;before.current=new Map([...rowEls.current].map(([k,el])=>[k,el.getBoundingClientRect().top]));setView(v);};
  useLayoutEffect(()=>{
    const prev=before.current;if(!prev.size)return;before.current=new Map();
    if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    rowEls.current.forEach((el,k)=>{const old=prev.get(k);if(old===undefined)return;const d=old-el.getBoundingClientRect().top;if(Math.abs(d)<1)return;el.style.transition='none';el.style.transform=`translateY(${d}px)`;el.getBoundingClientRect();el.style.transition='';el.style.transform='';});
  },[view]);
  const hint=view==='comments'?t("Sorted by share of comments."):t("Sorted by share of likes.");
  return <section className={`distribution dumbbell-card view-${view}`} aria-labelledby="distribution-title"><div className="dumbbell-head"><div><h2 id="distribution-title">{t("How the comment sections are comprised of")} <InfoTip label={t("About these numbers")}><p><strong>{t("Share of comments")}</strong>{t("Of the")} {number(catalog.counts.keep)} {t("comments with a view, the share belonging to each perspective. Each comment counts once.")}</p><p><strong>{t("Share of likes")}</strong>{t("Of the")} {number(catalog.counts.likes)} {t("likes on those comments, the share each perspective received.")}</p><p className="infotip-note">{t("Other opinions are comments that didn’t fit any of the five perspectives.")}</p></InfoTip></h2><p aria-live="polite">{hint}</p></div><div className="dumbbell-legend" role="group" aria-label={t("Show measure")}>{DB_VIEWS.map(v=><button key={v.id} type="button" aria-label={t(v.label)} className={view===v.id?'active':''} aria-pressed={view===v.id} onClick={()=>choose(v.id)}><i className={v.icon}/><span className="lg-long">{t(v.label)}</span><span className="lg-short">{t(v.short)}</span></button>)}</div></div>
<div className="dumbbell-axis" aria-hidden="true"><span/><span className="dumbbell-plot"><span className="dumbbell-track">{ticks.map(t=><span key={t} className="tick" style={{left:x(t)}}>{percent(t)}</span>)}</span></span></div>
<div className="dumbbell-rows">{rows.map(r=>{
  const link={left:'0%',width:x(view==='comments'?r.cm:r.lk)};
  const label=t("{0}: {1} of comments, {2} of likes",{"0":r.agent?r.name:t('Other opinions'),"1":percent(r.cm),"2":percent(r.lk)});
  return <button key={r.key} ref={el=>{if(el)rowEls.current.set(r.key,el);else rowEls.current.delete(r.key);}} className="dumbbell-row" style={{'--accent':r.color} as CSSProperties} onMouseEnter={()=>onHot(r.key)} onMouseLeave={()=>onHot(null)} onFocus={()=>onHot(r.key)} onBlur={()=>onHot(null)} title={label} aria-label={r.agent?t("{0}. Open perspective",{"0":label}):t("Browse other opinions · {0}. {1}",{"0":number(catalog.counts.other),"1":label})} onClick={()=>r.agent?onAgent(r.agent):onOther()}><span className="dumbbell-name">{r.agent?<Avatar id={r.key} size={28}/>:<AnonAvatar size={28}/>}<strong>{r.name}</strong></span><span className="dumbbell-plot"><span className="dumbbell-track">{ticks.map(t=><span key={t} className="grid" style={{left:x(t)}}/>)}<span className="link" style={link}/><span className="pt comment" style={{left:x(r.cm)}}/><span className="pt like" style={{left:x(r.lk)}}/><span className="val comment r" style={{left:x(r.cm)}}>{percent(r.cm)}</span><span className="val like r" style={{left:x(r.lk)}}>{percent(r.lk)}</span></span></span></button>;})}</div>
</section>;
}

export function SourceCard({source,korean=getLanguage()==='ko',icons=false}:{source:SourceComment;korean?:boolean;icons?:boolean}){
  const likes=icons?<span className="stat-line"><IconLike/>{number(source.like_count)}</span>:<>👍 {number(source.like_count)}</>;
  const [original,setOriginal]=useState(false);
  if(korean)return <article className="source-comment"><div className="source-meta"><span>{source.is_reply?'답글':'댓글'}</span><span>{likes}</span></div><p>{source.original_text}</p><div className="source-actions">{!source.translation_pending&&<button className="inline-link" onClick={()=>setOriginal(!original)}>{original?t("Hide English"):t("Show English translation")}</button>}<a href={source.url} target="_blank" rel="noreferrer">{t("Open in YouTube comments ↗")}</a></div>{original&&<blockquote>{source.text}</blockquote>}</article>;
  return <article className="source-comment"><div className="source-meta"><span>{source.is_reply?t("Reply"):t("Comment")}</span><span>{likes}</span></div><p>{source.text}</p>{source.translation_pending&&<small className="muted">{t("Translation pending. The original is preserved below.")}</small>}<div className="source-actions"><button className="inline-link" onClick={()=>setOriginal(!original)}>{original?t("Hide original"):t("Show original")}</button><a href={source.url} target="_blank" rel="noreferrer">{t("Open in YouTube comments ↗")}</a></div>{original&&<blockquote>{source.original_text}</blockquote>}</article>;
}
function Highlight({text,comparison}:{text:string;comparison:Comparison|null}){
  const marks=[...(comparison?.similar_quotes??[]).map(q=>({q,type:'similar'})),...(comparison?.different_quotes??[]).map(q=>({q,type:'different'}))].filter(x=>x.q);
  if(!marks.length)return <>{text}</>;
  const ranges=marks.map(m=>({...m,start:text.indexOf(m.q)})).filter(m=>m.start>=0).sort((a,b)=>a.start-b.start);let cursor=0;const parts:ReactNode[]=[];
  for(const r of ranges){if(r.start<cursor)continue;parts.push(text.slice(cursor,r.start));parts.push(<mark className={r.type} key={`${r.start}-${r.type}`}>{r.q}</mark>);cursor=r.start+r.q.length;}parts.push(text.slice(cursor));return <>{parts}</>;
}
const CMP_TITLE={similar:'What is similar to your view',different:'What is different to your view',consideration:'Point for further consideration'} as const;
/** One comparison point: headline sentence first; hovering links it to the matching lines in the user's view. */
function CompareSection({kind,index,text,quotes,onFocus}:{kind:'similar'|'different'|'consideration';index:number;text:string;quotes:string[];onFocus:(k:'similar'|'different'|null)=>void}){
  const [lead,rest]=kind==='consideration'?[text,'']:splitLead(text);
  const link=kind!=='consideration'&&quotes.length>0;
  const on=()=>{if(link)onFocus(kind as 'similar'|'different');},off=()=>{if(link)onFocus(null);};
  return <section className={`comparison-section ${kind}`} onMouseEnter={on} onMouseLeave={off} onFocus={on} onBlur={off}><h3><span>{index}</span>{t(CMP_TITLE[kind])}{link&&<small className="cmp-lines" title={t("Hover to highlight them on the left")}>{quotes.length} {quotes.length===1?'line':'lines'} {t("in your view")}</small>}</h3><p className="cmp-lead">{lead}</p>{rest&&<details className="cmp-more"><summary>{t("Read more")}</summary><p>{rest}</p></details>}</section>;
}

export function AgentModal({agent,agents=[agent],onSwitch,initial,onClose,onChat,onComments,readOnly=false}:{readOnly?:boolean;agent:Agent;agents?:Agent[];onSwitch?:(a:Agent)=>void;initial:string;onClose:()=>void;onChat:()=>void;onComments:()=>void}){
  const language=useLanguage();
  const index=Math.max(0,agents.findIndex(a=>a.agent_id===agent.agent_id));
  const go=(step:number)=>{const next=agents[index+step];if(next&&onSwitch)onSwitch(next);};
  useEffect(()=>{if(agents.length<2)return;const key=(e:KeyboardEvent)=>{if((e.target as HTMLElement)?.closest('input,textarea'))return;if(e.key==='ArrowLeft')go(-1);if(e.key==='ArrowRight')go(1);};document.addEventListener('keydown',key);return()=>document.removeEventListener('keydown',key);});
  const [tab,setTab]=useState<'compare'|'profile'|'comments'>('compare');
  const [comparison,setComparison]=useState<Comparison|null>(null),[error,setError]=useState(''),[retry,setRetry]=useState(0);
  const [focus,setFocus]=useState<'similar'|'different'|null>(null);
  useEffect(()=>{const controller=new AbortController();setComparison(null);setError('');if(initial.trim())task<Comparison>('/compare',{agent_id:agent.agent_id,initial_opinion:initial},controller.signal).then(setComparison).catch(e=>{if(e.name!=='AbortError')setError(e.message);});return()=>controller.abort();},[agent.agent_id,initial,retry,language]);
  const v=visual(agent.agent_id);
  return <Modal onClose={onClose} label={agent.title} className="agent-modal"><header className="agent-modal-header" style={{'--accent':v.color} as CSSProperties}><Avatar id={agent.agent_id} size={56}/><div><p className="eyebrow">{t("COMPARE WITH YOUR VIEW")}</p><h2>{agent.title}{agent.subtitle&&<span>{agent.subtitle}</span>}</h2><p>{t("Stance:")} {splitLead(agent.stance)[0]}</p></div><Close onClick={onClose}/></header>{agents.length>1&&<nav className="agent-switcher" aria-label={t("Perspectives in this chat")}><button className="nav" aria-label={t("Previous perspective")} disabled={index===0} onClick={()=>go(-1)}>‹</button><div className="agent-tabs">{agents.map(a=><button key={a.agent_id} className={a.agent_id===agent.agent_id?'active':''} aria-current={a.agent_id===agent.agent_id} onClick={()=>onSwitch?.(a)}><Avatar id={a.agent_id} size={22}/>{a.title}</button>)}</div><small>{index+1} / {agents.length}</small><button className="nav" aria-label={t("Next perspective")} disabled={index===agents.length-1} onClick={()=>go(1)}>›</button></nav>}<div className="modal-tabs">{(['compare','profile','comments'] as const).map(tabName=><button className={tab===tabName?'active':''} key={tabName} onClick={()=>setTab(tabName)}>{tabName==='compare'?t("Compare with your view"):tabName==='profile'?t("Perspective profile"):t("Source comments")}</button>)}</div>{tab==='compare'?<div className="comparison-body"><aside className={`your-view${focus?` focus-${focus}`:''}`}><h3><IconPencil size={14}/> {t("YOUR INITIAL VIEW")}</h3><p><Highlight text={initial||'Write your initial view to compare perspectives.'} comparison={comparison}/></p><div className="comparison-legend"><span>{t("━ Similar to this agent")}</span><span>{t("━ Different from this agent")}</span></div></aside><div className="comparison-results">{error?<div className="inline-error" role="alert"><p>{error}</p><button className="secondary" onClick={()=>setRetry(x=>x+1)}>{t("Retry comparison")}</button></div>:!comparison?<Spinner label={t("Comparing with your initial view…")}/>:<>{(['similar','different','consideration'] as const).map((key,i)=><CompareSection key={key} kind={key} index={i+1} text={comparison[key]} quotes={key==='consideration'?[]:comparison[`${key}_quotes`].filter(q=>q&&initial.includes(q))} onFocus={setFocus}/>)}</>}</div></div>:tab==='profile'?<ProfileBody agent={agent}/>:<div className="profile-body"><p className="muted">{t("Representative comments from this group · English translations with preserved originals")}</p>{agent.representative_comments.map(c=><SourceCard source={c} key={c.comment_id} icons/>)}<button className="secondary" onClick={onComments}>{t("Browse all")} {number(agent.statistics.comment_count)} {t("comments")}</button></div>}<footer className="modal-footer"><span className="stat-line"><IconComment size={14}/>{number(agent.statistics.comment_count)} {t("comments")}<span aria-hidden="true">·</span><IconLike size={14}/>{compact(agent.statistics.like_count)} {t("likes")}</span><button className="primary" onClick={onChat}>{readOnly?t("View recorded conversations"):t("Chat with this perspective →")}</button></footer></Modal>;
}
export function NewChatModal({agents,initial,sort,onSort,onClose,onStart,pending}:{agents:Agent[];initial:string;sort:SortKey;onSort:(s:SortKey)=>void;onClose:()=>void;onStart:(ids:string[])=>void;pending:boolean}){
  const {alignment}=useAlignment(initial);
  const [mode,setMode]=useState<'choose'|'single'|'group'>('choose'),[selected,setSelected]=useState<string[]>([]);
  return <Modal label={t("Start a new chat")} onClose={onClose} className="new-chat-modal"><header className="new-chat-header">{mode!=='choose'&&<button className="icon-button" aria-label={t("Back to chat types")} onClick={()=>{setMode('choose');setSelected([]);}}>←</button>}<div><h2>{mode==='choose'?t("Start a new chat"):mode==='single'?t("Choose one perspective"):t("Choose perspectives for the group")}</h2><p>{mode==='choose'?t("How would you like to talk with the perspectives?"):mode==='single'?t("You’ll chat 1:1 with this agent. It answers from its own group’s comments."):t("Pick 2 or more. Agents answer in turn and can respond to each other.")}</p></div><Close onClick={onClose}/></header>{mode==='choose'?<div className="chat-mode-options"><button onClick={()=>setMode('single')}><span>👤</span><h3>{t("1:1 chat")}</h3><p>{t("Go deep with one perspective. Ask why, request evidence, or push back.")}</p><strong>{t("Choose 1 agent →")}</strong></button><button disabled={agents.length<2} onClick={()=>setMode('group')}><span>👥</span><h3>{t("Group chat (1:N)")}</h3><p>{agents.length<2?t("Group chat needs at least two supported perspectives."):t("Bring several perspectives into one room and see how they respond to each other.")}</p><strong>{t("Choose 2 or more →")}</strong></button></div>:<div className="agent-choices"><div className="agent-choices-head"><p className="eyebrow">{t("PERSPECTIVES ·")} {mode==='single'?t("pick 1"):t("pick 2 or more")}</p><div className="choice-sort" role="group" aria-label={t("Order perspectives by")}>{SORTS.map(([k,label])=><button key={k} className={sort===k?'active':''} disabled={(k==='similar'||k==='new')&&!alignment} aria-pressed={sort===k} onClick={()=>onSort(k)}>{t(label)}</button>)}</div></div>{sortAgents(agents,sort,alignment).map(a=><button key={a.agent_id} className={selected.includes(a.agent_id)?'checked':''} role={mode==='single'?'radio':'checkbox'} aria-checked={selected.includes(a.agent_id)} onClick={()=>setSelected(mode==='single'?[a.agent_id]:selected.includes(a.agent_id)?selected.filter(x=>x!==a.agent_id):[...selected,a.agent_id])}><Avatar id={a.agent_id} size={38}/><div><strong>{a.title}</strong><p>{a.subtitle&&<>{a.subtitle} · </>}{percent(a.statistics.comment_share)} {t("of comments")}</p></div>{(()=>{const tag=sortLabel(sort,a,agents,alignment);return tag&&<span className={`alignment-label ${tag.tone}`}>{tag.text}</span>;})()}<span className={`check-box ${mode==='single'?'radio':''}`}>{selected.includes(a.agent_id)?'✓':''}</span></button>)}</div>}<footer className="modal-footer"><button className="secondary" onClick={()=>{if(mode==='choose')onClose();else{setMode('choose');setSelected([]);}}}>{mode==='choose'?t("Cancel"):t("Back")}</button>{mode!=='choose'&&<button className="primary" disabled={pending||(mode==='single'?selected.length!==1:selected.length<2)} onClick={()=>onStart(selected)}>{pending?t("Creating…"):mode==='single'?t("Start 1:1 chat"):t("Start group chat")}</button>}</footer></Modal>;
}
export function CommentsModal({group,title,onClose}:{group:string;title:string;onClose:()=>void}){
  const language=useLanguage();
  const [page,setPage]=useState(0),[data,setData]=useState<{comments:SourceComment[];total:number;page_size:number}|null>(null),[error,setError]=useState(''),[retry,setRetry]=useState(0);
  useEffect(()=>{const controller=new AbortController();setData(null);setError('');task<{comments:SourceComment[];total:number;page_size:number}>('/comments',{group_id:group,page},controller.signal).then(setData).catch(e=>{if(e.name!=='AbortError')setError(e.message);});return()=>controller.abort();},[group,page,retry,language]);
  return <Modal label={title} onClose={onClose} className="comments-modal"><header className="new-chat-header"><div><h2>{title}</h2><p>{group==='other'?t("Preserved outside the perspective groups."):t("Original comments belonging to this perspective.")} {t("English translations are shown first.")}</p></div><Close onClick={onClose}/></header><div className="comments-list">{error?<div className="inline-error"><p>{error}</p><button onClick={()=>setRetry(x=>x+1)}>{t("Retry")}</button></div>:!data?<Spinner label={t("Loading comments and English translations…")}/>:data.total===0?<p className="muted">{t("No comments in this category.")}</p>:data.comments.map(c=><SourceCard key={c.comment_id} source={c} icons/>)}</div><footer className="modal-footer"><button className="secondary" disabled={page===0||!data} onClick={()=>setPage(p=>p-1)}>{t("← Previous")}</button><span>{data?`${data.total?page*data.page_size+1:0}–${Math.min((page+1)*data.page_size,data.total)} of ${number(data.total)}`:t("Loading…")}</span><button className="secondary" disabled={!data||(page+1)*data.page_size>=data.total} onClick={()=>setPage(p=>p+1)}>{t("Next →")}</button></footer></Modal>;
}
