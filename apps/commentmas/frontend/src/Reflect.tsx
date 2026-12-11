import {locale,t,useLanguage} from './i18n';
import {useEffect,useId,useRef,useState} from 'react';
import {accountKey,request,task} from './api';
import {Avatar,Spinner} from './components';
import {useAccountDraft} from './useAccountDraft';
import type {Catalog,ReflectionAnalysis,ReflectionCategory,RoomSummary,SavedReflection} from './types';

// Figma MAS / frame 7: full opinions beside a continuous, grouped analysis.
const CATEGORIES:{key:ReflectionCategory;tab:string;title:string;description:string}[]=[
  {key:'stayed',tab:'Stayed',title:'What stayed the same',description:'Ideas that appear in both of your views and held up in the conversations.'},
  {key:'changed',tab:'Changed',title:'What changed',description:'Where your current view differs from your starting point.'},
  {key:'new',tab:'Newly learned',title:'What you newly learned or thought more about',description:'Points that weren’t in your first opinion.'},
  {key:'open',tab:'Worth more thought',title:'Points worth more thought',description:'Questions and considerations you may want to explore further.'},
];
const PROMPTS=['What I still believe','What I see differently','A question I still have'];
type Feedback=Record<number,{verdict:'fits'|'not'|null;title?:string;explanation?:string}>;
export interface Stored {current:string;basis?:{initial:string;current:string;language?:string};analysis?:ReflectionAnalysis;feedback?:Feedback;saved_at?:string;saved_id?:string}

interface Props {savedId?:string;onDraftChange?:(draft:Stored)=>void;catalog:Catalog;rooms:RoomSummary[];initial:string;onOpenRoom:(id:string)=>void;onMoment:(room:string,message:string)=>void;onEditInitial:()=>void;onConverse:()=>void}

export default function Reflect({savedId,onDraftChange,catalog,rooms,initial,onOpenRoom,onMoment,onEditInitial,onConverse}:Props){
  const language=useLanguage();
  const key=accountKey()==='local'?`review:${catalog.fingerprint}:reflection`:`review:${accountKey()}:${catalog.fingerprint}:reflection`;
  const [stored,setStored]=useState<Stored>(()=>{
    if(catalog.walkthrough)return {current:catalog.walkthrough.current_view,analysis:catalog.walkthrough.reflection,basis:{initial,current:catalog.walkthrough.current_view},feedback:{}};
    try{
      const unsynced=JSON.parse(localStorage.getItem(key+':unsynced')||'null');
      if(catalog.account_storage&&typeof unsynced?.current==='string')return unsynced;
    }catch{}
    if(catalog.account_storage&&catalog.profile?.reflection_draft)return catalog.profile.reflection_draft;
    try{return JSON.parse(localStorage.getItem(key)||'')}catch{return {current:''};}
  });
  // Reflect always opens on the writing page; an unchanged view reopens its saved analysis instantly.
  const [phase,setPhase]=useState<'write'|'review'>(catalog.read_only?'review':'write');
  const [pending,setPending]=useState(false),[error,setError]=useState('');
  const [archiveOpen,setArchiveOpen]=useState(!!savedId),[archive,setArchive]=useState<SavedReflection|null>(null),[archiveError,setArchiveError]=useState('');
  const draft=useAccountDraft(stored,!!catalog.account_storage&&!catalog.read_only,catalog.profile?.reflection_draft,key);
  const latest=useRef(stored);latest.current=stored;
  useEffect(()=>{if(!savedId||catalog.read_only)return;const controller=new AbortController();request<SavedReflection>(`/reflections/${savedId}`,undefined,'GET',controller.signal).then(setArchive).catch(error=>{if(error.name!=='AbortError')setArchiveError(error.message);});return()=>controller.abort();},[savedId]);
  useEffect(()=>{if(catalog.read_only)return;try{localStorage.setItem(key,JSON.stringify(stored));}catch{/* drafts still work for this visit */}},[key,stored]);
  function update(patch:Partial<Stored>){const next={...latest.current,...patch};latest.current=next;setStored(next);onDraftChange?.(next);}
  async function review(){
    const current=stored.current.trim();if(!current||pending)return;
    if(stored.analysis&&stored.basis?.initial===initial&&stored.basis?.current===current&&(stored.basis?.language??'en')===language){setPhase('review');return;}
    setPending(true);setError('');
    try{const analysis=await task<ReflectionAnalysis>('/reflect',{initial_opinion:initial,current_view:current});update({analysis,basis:{initial,current,language},feedback:{},saved_at:undefined});setPhase('review');window.scrollTo(0,0);}
    catch(e){setError((e as Error).message);}finally{setPending(false);}
  }
  useEffect(()=>{if(catalog.walkthrough)setStored({current:catalog.walkthrough.current_view,analysis:catalog.walkthrough.reflection,basis:{initial,current:catalog.walkthrough.current_view},feedback:{}});},[catalog.walkthrough]);
  if(archiveOpen){
    if(archiveError)return <main className="reflect"><div className="inline-error" role="alert"><p>{archiveError}</p><button className="secondary" onClick={()=>setArchiveOpen(false)}>{t('Back to my current reflection')}</button></div></main>;
    if(!archive)return <Spinner label={t('Loading your reflection…')}/>;
    return <ReviewView catalog={catalog} rooms={rooms} initial={archive.initial_opinion} current={archive.current_view} analysis={archive.analysis} feedback={archive.feedback??{}} savedAt={archive.saved_at} savedId={archive.reflection_id}
      onSaved={(saved_at,reflection_id)=>setArchive(old=>old?{...old,saved_at,reflection_id:reflection_id??old.reflection_id}:old)}
      onEdit={()=>{update({current:archive.current_view,analysis:archive.analysis,basis:{initial:archive.initial_opinion,current:archive.current_view,language},feedback:archive.feedback,saved_at:archive.saved_at,saved_id:archive.reflection_id});setArchiveOpen(false);setPhase('write');}} onMoment={onMoment}/>;
  }
  const saveNotice=catalog.account_storage&&!catalog.read_only&&draft.status==='error'?<div className="draft-status error" role="status">{t('Your draft is kept here, but could not sync to your account.')}<button className="inline-link" onClick={draft.retry}>{t('Try again')}</button></div>:null;
  const active=rooms.filter(r=>r.message_count>0);
  return <>{saveNotice}{phase==='write'||!stored.analysis
    ?<WriteView catalog={catalog} rooms={active} initial={initial} value={stored.current} onChange={current=>update({current})} onReview={()=>void review()} pending={pending} error={error} onOpenRoom={onOpenRoom} onEditInitial={onEditInitial} onConverse={onConverse}/>
    :<ReviewView catalog={catalog} rooms={rooms} readOnly={catalog.read_only} initial={initial} current={stored.current} analysis={stored.analysis} feedback={stored.feedback??{}} savedAt={stored.saved_at} savedId={stored.saved_id}
      onSaved={(saved_at,saved_id)=>update({saved_at,saved_id})} onEdit={()=>{setPhase('write');window.scrollTo(0,0);}} onMoment={onMoment}/>}</>;
}

function WriteView({catalog,rooms,initial,value,onChange,onReview,pending,error,onOpenRoom,onEditInitial,onConverse}:{catalog:Catalog;rooms:RoomSummary[];initial:string;value:string;onChange:(v:string)=>void;onReview:()=>void;pending:boolean;error:string;onOpenRoom:(id:string)=>void;onEditInitial:()=>void;onConverse:()=>void}){
  const editor=useRef<HTMLTextAreaElement>(null);
  const titles=Object.fromEntries(catalog.agents.map(a=>[a.agent_id,a.title]));
  function prompt(label:string){const lead=value.trim()?value.replace(/\s+$/,'')+'\n\n':'';const next=`${lead}${label}: `;onChange(next);requestAnimationFrame(()=>{const el=editor.current;if(el){el.focus();el.setSelectionRange(next.length,next.length);}});}
  return <main className="reflect"><div className="reflect-title"><p className="eyebrow">{t("STEP 03 · REFLECTION ON ONE'S OWN VIEWPOINT")}</p><h1>{catalog.read_only?t("The example’s current view"):t("What do you think now?")}</h1><p className="reflect-basis">{catalog.read_only?t("This view was prepared for the example after the discussions. Compare it with the starting view and see the completed reflection."):t("After exploring different views, write what you believe now. You can keep your original opinion, revise it, or add a new consideration. There is no right answer.")}</p></div>
    <div className="reflect-columns"><section className="reflect-context">
      <h2 className="reflect-label">{t("Your initial view")}</h2>
      <div className="initial-box"><p>{initial}</p><button className="inline-link" onClick={onEditInitial}>{catalog.read_only?t("Read initial view"):t("Edit initial view")}</button></div>
      <h2 className="reflect-label conversations-label">{t("Your conversations")}</h2>
      <p className="reflect-help">{t("The system will read these together with your initial and current views.")}</p>
      <div className="reflect-rooms">{rooms.map(r=>{const group=r.participants.length>1;return <button key={r.room_id} className="reflect-room" onClick={()=>onOpenRoom(r.room_id)} title={t("Open this conversation")}><span className={`room-avatars ${group?'group':''}`}>{r.participants.slice(0,3).map(id=><Avatar key={id} id={id} size={32}/>)}</span><span className="room-text"><strong>{group?t("Group chat · {0} agents",{"0":r.participants.length}):`1:1 · ${titles[r.participants[0]]}`}</strong><small>{t('{count} messages ·',{count:r.message_count})} {group&&!r.title?r.participants.map(id=>titles[id]).join(', '):r.title}</small></span></button>;})}
        {!rooms.length&&<div className="reflect-empty"><p>{t("No conversations yet. You can still reflect on your view, or talk with the perspectives first.")}</p><button className="inline-link" onClick={onConverse}>{t("Go to conversations →")}</button></div>}</div>
    </section>
    <section className="reflect-write"><h2 className="reflect-label">{t("Your current view")}</h2>
      <div className="reflect-editor"><textarea readOnly={catalog.read_only} ref={editor} aria-label={t("Your current view")} maxLength={12000} placeholder={t("Write what you believe now, in your own words.")} value={value} onChange={e=>onChange(e.target.value)}/>
        <div className="reflect-prompts"><strong>{t("NEED A STARTING POINT?")}</strong><p>{t("Optional prompts. Your own words come first.")}</p><div>{PROMPTS.map(p=><button key={p} type="button" onClick={()=>prompt(t(p))}>{t(p)}</button>)}</div></div></div>
      {error&&<div className="inline-error" role="alert"><p>{error}</p></div>}
      <div className="reflect-actions">{pending&&<Spinner label={t("Reading your reflection and conversations…")}/>}<button className="primary reflect-cta" disabled={!value.trim()||pending} onClick={onReview}>{catalog.read_only?t("See the completed reflection"):t("Review what changed")} <img src="/assets/rightarrow.svg" alt="" width="22" height="22"/></button></div>
    </section></div></main>;
}

// Highlight only literal quotes found in the full opinion; never replace the user's words.
function OpinionText({text,items,field,onPoint}:{text:string;items:(ReflectionAnalysis['items'][number]&{index:number})[];field:'before_quote'|'now_quote';onPoint:(category:ReflectionCategory,index:number)=>void}){
  const matches=items.flatMap(item=>{
    const quote=item[field].trim();if(quote.length<4)return [];
    const found=[];let start=text.indexOf(quote);
    while(start!==-1){found.push({start,end:start+quote.length,item});start=text.indexOf(quote,start+quote.length);}
    return found;
  }).sort((a,b)=>a.start-b.start||b.end-a.end);
  let end=0;
  const parts=matches.flatMap(match=>{
    if(match.start<end)return [];
    const prefix=text.slice(end,match.start);end=match.end;
    return [prefix,<button key={`${match.start}:${match.item.index}`} className={`opinion-highlight ${match.item.category}`} title={t('Read related observation: {title}',{title:match.item.title})} onClick={()=>onPoint(match.item.category,match.item.index)}>{text.slice(match.start,match.end)}</button>];
  });
  return <p>{parts}{text.slice(end)}</p>;
}

function ReviewView({catalog,rooms,initial,current,analysis,feedback,savedAt,savedId,onSaved,onEdit,onMoment,readOnly=false}:{catalog:Catalog;rooms:RoomSummary[];readOnly?:boolean;initial:string;current:string;analysis:ReflectionAnalysis;feedback:Feedback;savedAt?:string;savedId?:string;onSaved:(at:string,id?:string)=>void;onEdit:()=>void;onMoment:(room:string,message:string)=>void}){
  const items=analysis.items.map((item,index)=>({...item,index,title:feedback[index]?.title??item.title,explanation:feedback[index]?.explanation??item.explanation}));
  const order=(c:ReflectionCategory)=>CATEGORIES.findIndex(x=>x.key===c);
  const sorted=[...items].sort((a,b)=>order(a.category)-order(b.category)||a.index-b.index);
  const [category,setCategory]=useState<ReflectionCategory|'all'>('all');
  const [saving,setSaving]=useState(false),[error,setError]=useState('');
  const panel=useRef<HTMLDivElement>(null),id=useId();
  function choose(next:ReflectionCategory|'all'){setCategory(next);panel.current?.scrollTo({top:0});}
  function point(next:ReflectionCategory,index:number){
    choose(next);requestAnimationFrame(()=>{const el=document.getElementById(`${id}-point-${index}`);el?.focus({preventScroll:true});el?.scrollIntoView({block:'nearest'});});
  }
  const highlighted=items.filter(item=>feedback[item.index]?.verdict!=='not');
  // Under "All", the category at the reading line of the observations panel is the one in focus.
  const [scrolled,setScrolled]=useState<ReflectionCategory|null>(null);
  useEffect(()=>{
    const el=panel.current;if(category!=='all'||!el)return;
    const update=()=>{
      const sections=[...el.querySelectorAll<HTMLElement>('.review-category[data-category]')];
      if(!sections.length){setScrolled(null);return;}
      const scrollable=getComputedStyle(el).overflowY!=='visible'&&el.scrollHeight>el.clientHeight+2;
      const line=scrollable?el.getBoundingClientRect().top+el.clientHeight*.3:window.innerHeight*.3;
      // Before any scrolling, "All" shows every passage at full strength.
      if(scrollable?el.scrollTop<8:sections[0].getBoundingClientRect().top>line){setScrolled(null);return;}
      let current=sections[0];
      for(const section of sections)if(section.getBoundingClientRect().top<=line)current=section;
      if(scrollable&&el.scrollTop+el.clientHeight>=el.scrollHeight-2)current=sections[sections.length-1];
      setScrolled(current.dataset.category as ReflectionCategory);
    };
    update();
    el.addEventListener('scroll',update,{passive:true});window.addEventListener('scroll',update,{passive:true});window.addEventListener('resize',update);
    return()=>{el.removeEventListener('scroll',update);window.removeEventListener('scroll',update);window.removeEventListener('resize',update);};
  },[category,sorted.length]);
  const focus=category==='all'?scrolled:category;
  // Bring the first passage of the focused category into view inside each (height-capped) view box.
  const views=useRef<HTMLElement>(null);
  useEffect(()=>{
    if(!focus||!views.current)return;
    const behavior=window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth';
    views.current.querySelectorAll<HTMLElement>('.view-card').forEach(card=>{
      const mark=card.querySelector<HTMLElement>(`.opinion-highlight.${focus}`);if(!mark)return;
      card.scrollTo({top:card.scrollTop+mark.getBoundingClientRect().top-card.getBoundingClientRect().top-20,behavior});
    });
  },[focus]);
  async function save(){setSaving(true);setError('');try{const result=await request<{saved_at:string;reflection_id?:string}>('/reflections',{initial_opinion:initial,current_view:current,analysis,feedback,...(savedId?{reflection_id:savedId}:{})});onSaved(result.saved_at,result.reflection_id);}catch(e){setError((e as Error).message);}finally{setSaving(false);}}
  return <main className="reflect review"><div className="reflect-title"><p className="eyebrow">{t("STEP 03 · REFLECTION ON ONE'S OWN VIEWPOINT")}</p><h1>{t('How your thinking evolved')}</h1><p className="reflect-basis">{t('Compare your initial and current views, then follow each observation back to the conversation it came from.')} {readOnly?t('This is a completed example.'):t('These are AI-suggested observations. You decide which interpretations fit your experience.')}</p></div>
    <div className="review-columns"><aside ref={views} className="review-view" data-focus={focus??undefined} aria-label={t('Your views in full')}>
      <section className="opinion-section"><h2 className="reflect-label">{t('Your initial view')}</h2><div className="view-card initial-view"><OpinionText text={initial} items={highlighted} field="before_quote" onPoint={point}/></div></section>
      <section className="opinion-section"><div className="opinion-heading"><h2 className="reflect-label">{t('Your current view')}</h2>{!readOnly&&<button className="opinion-edit" onClick={onEdit}>{t('✎ Edit my current view')}</button>}</div><div className="view-card current-view"><OpinionText text={current} items={highlighted} field="now_quote" onPoint={point}/></div></section>
      <div className="review-view-foot"><div className="opinion-legend" aria-label={t('Observation categories')}>{CATEGORIES.map((c,n)=><span key={c.key} className={c.key}><i aria-hidden="true"/>({n+1}) {t(c.tab)}</span>)}</div></div>
    </aside>
    <section className="review-panel" aria-label={t('Reflection observations')}><header className="review-panel-head"><div><h2>{t('Reflection observations')}</h2><span>{t('Scroll to read each part ↓')}</span></div>
      <div className="review-filters" role="group" aria-label={t('Filter observations')}><button aria-pressed={category==='all'} className={category==='all'?'active':''} onClick={()=>choose('all')}>{t('All')}</button>{CATEGORIES.map((c,n)=>{const count=sorted.filter(i=>i.category===c.key).length;return <button key={c.key} aria-pressed={category===c.key} className={`${c.key} ${category===c.key?'active':''}`} disabled={!count} onClick={()=>choose(c.key)}><b aria-hidden="true">{n+1}</b>{t(c.tab)} · {count}</button>;})}</div>
    </header><div className="review-scroll" ref={panel} tabIndex={0} role="region" aria-label={t('Reflection details')}>
      {CATEGORIES.filter(c=>category==='all'||category===c.key).map(meta=>{const shown=sorted.filter(i=>i.category===meta.key);if(!shown.length)return null;const number=CATEGORIES.findIndex(c=>c.key===meta.key)+1;return <section className={`review-category ${meta.key}`} data-category={meta.key} key={meta.key} aria-labelledby={`${id}-${meta.key}`}><div className="review-category-head"><b className="category-number" aria-hidden="true">{number}</b><div><h2 id={`${id}-${meta.key}`}>{t(meta.title)}</h2><p>{t(meta.description)}</p></div><span>{t(shown.length===1?'{count} point':'{count} points',{count:shown.length})}</span></div>
      <div className="review-items">{shown.map(item=>{const verdict=feedback[item.index]?.verdict??null;const related=rooms.find(room=>room.room_id===item.moment?.room_id);return <article id={`${id}-point-${item.index}`} tabIndex={-1} key={item.index} className={`review-item ${item.category} ${verdict==='not'?'dismissed':''}`}>
        <h3>{item.title}</h3><p className="item-explanation">{item.explanation}</p>
        {(item.before_quote||item.now_quote)&&<div className="item-quotes"><div><span>{t("BEFORE")}</span><p>{item.before_quote?`“${item.before_quote}”`:t("Not in your initial view")}</p></div><div className="now"><span>{t("NOW")}</span><p>{item.now_quote?`“${item.now_quote}”`:t("Not in your current view")}</p></div></div>}
        {item.moment&&<div className="item-moment"><div><span>{t('RELATED DISCUSSION')} · {t(item.moment.room_type)}</span><button className="inline-link" onClick={()=>onMoment(item.moment!.room_id,item.moment!.message_id)}>{t("View this moment →")}</button></div><div className="moment-transcript">{related&&<span className={`room-avatars ${related.participants.length>1?'group':''}`} aria-hidden="true">{related.participants.slice(0,3).map(agentId=><Avatar key={agentId} id={agentId} size={28}/>)}</span>}<div>{related&&<strong>{related.participants.length>1?t('Group chat · {0} agents',{'0':related.participants.length}):`1:1 · ${catalog.agents.find(a=>a.agent_id===related.participants[0])?.title??item.moment.speaker}`} · {t('{count} messages',{count:related.message_count})}</strong>}<p>{item.moment.speaker}: “{item.moment.quote}”</p>{item.moment.user_quote&&<p className="you">{t('You')}: “{item.moment.user_quote}”</p>}</div></div></div>}
      </article>;})}</div></section>;})}
      {!sorted.length&&<p className="reflect-empty">{t("No observations yet. You can edit your current view and review it again.")}</p>}
    </div></section></div>
    <footer className="review-footer" hidden={readOnly}>{error&&<p className="inline-error" role="alert">{error}</p>}{savedAt&&<p className="saved-note">{t("Saved")} {new Date(savedAt).toLocaleTimeString(locale(),{hour:'2-digit',minute:'2-digit'})}{t('. You can come back and revise anytime.')}</p>}<button className="primary reflect-cta" disabled={saving} onClick={()=>void save()}>{saving?t("Saving…"):savedAt?t("✓ Saved · Save again"):t("✓ Save my reflection")}</button></footer>
  </main>;
}
