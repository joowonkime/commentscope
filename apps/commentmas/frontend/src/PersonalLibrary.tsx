import {useEffect,useState} from 'react';
import {request} from './api';
import {locale,t,useLanguage} from './i18n';
import {Spinner} from './components';
import type {Analysis,HistoryDestination,PersonalHistory} from './types';

export default function PersonalLibrary({analyses,onOpen,onMonitor,onRefresh}:{onRefresh?:()=>void;analyses:Analysis[];onOpen:(id:string,target?:HistoryDestination)=>void;onMonitor:(id:string)=>void}){
  const language=useLanguage();
  const [tab,setTab]=useState<'videos'|'conversations'|'reflections'>('videos'),[search,setSearch]=useState('');
  const [history,setHistory]=useState<PersonalHistory|null>(null),[error,setError]=useState(''),[attempt,setAttempt]=useState(0);
  useEffect(()=>{const controller=new AbortController();setError('');request<PersonalHistory>('/history',undefined,'GET',controller.signal).then(setHistory).catch(error=>{if(error.name!=='AbortError')setError(error.message);});return()=>controller.abort();},[attempt,language]);
  const videos=analyses.filter(analysis=>!analysis.is_example);
  const count={videos:videos.length,conversations:history?.conversations.length??0,reflections:history?.reflections.length??0};
  const matches=(...texts:string[])=>texts.join(' ').toLocaleLowerCase().includes(search.toLocaleLowerCase());
  const date=(value:string)=>value?new Date(value).toLocaleDateString(locale(),{year:'numeric',month:'short',day:'numeric'}):'';
  const empty=<div className="personal-empty"><h3>{t(search?'No matching records':'Your journey starts here')}</h3><p>{t(search?'Try another search.':'Choose a video from the home screen. Your conversations and reflections will be collected here.')}</p></div>;
  return <section className="personal-library" aria-label={t('My page')}>
    <div className="personal-heading"><div><p className="eyebrow">{t('YOUR WORKSPACE')}</p><h1>{t('My page')}</h1><p>{t('Pick up a conversation, revisit a reflection, or explore another video.')}</p></div><button className="secondary" onClick={()=>{setAttempt(value=>value+1);onRefresh?.();}}>{t('Refresh records')}</button></div>
    <div className="personal-toolbar"><div className="personal-tabs" role="tablist" aria-label={t('Your records')}>{(['videos','conversations','reflections'] as const).map(key=><button role="tab" key={key} aria-selected={tab===key} onClick={()=>setTab(key)}>{t(key==='videos'?'My videos':key==='conversations'?'Conversations':'Reflections')}<span>{count[key]}</span></button>)}</div><input type="search" aria-label={t('Search your records')} placeholder={t('Search your records')} value={search} onChange={event=>setSearch(event.target.value)}/></div>
    {error&&<div className="inline-error" role="alert"><p>{error}</p><button className="inline-link" onClick={()=>setAttempt(value=>value+1)}>{t('Try again')}</button></div>}
    <div className="personal-records" role="tabpanel">
      {tab==='videos'&&<>{videos.filter(video=>matches(video.title)).map(video=><article className="personal-video" key={video.analysis_id}><img src={video.thumbnail_url} alt=""/><div><span className="personal-kicker">{t(video.status==='ready'?'Ready to explore':video.status==='failed'?'Needs a retry':video.status==='interrupted'?'Saved for resume':'Analyzing')}</span><h3>{video.title}</h3><p>{date(video.created_at)} · {t('{count} comments',{count:video.collected_count})}</p><button className="inline-link" onClick={()=>video.status==='ready'?onOpen(video.analysis_id):onMonitor(video.analysis_id)}>{t(video.status==='ready'?'Open analysis':'View progress')} →</button></div></article>)}{!videos.some(video=>matches(video.title))&&empty}</>}
      {tab!=='videos'&&!history&&!error&&<Spinner label={t('Loading your records…')}/>}
      {tab==='conversations'&&history&&<>{history.conversations.filter(room=>matches(room.title,room.video_title,room.preview)).map(room=><button className="personal-record" key={`${room.analysis_id}:${room.room_id}`} onClick={()=>onOpen(room.analysis_id,{roomId:room.room_id})}><span className="personal-kicker">{t(room.participants.length>1?'Group conversation':'1:1 conversation')} · {date(room.updated_at)}</span><h3>{room.title||t('Conversation')}</h3><p>{room.video_title}</p><p className="personal-preview">{room.preview}</p><span className="personal-open">{t('Continue conversation')} →</span></button>)}{!history.conversations.some(room=>matches(room.title,room.video_title,room.preview))&&empty}</>}
      {tab==='reflections'&&history&&<>{history.reflections.filter(record=>matches(record.video_title,record.current_excerpt,record.initial_excerpt)).map(record=><button className="personal-record" key={`${record.analysis_id}:${record.reflection_id}`} onClick={()=>onOpen(record.analysis_id,{reflectionId:record.reflection_id})}><span className="personal-kicker">{t('Saved reflection')} · {date(record.saved_at)}</span><h3>{record.video_title||t('Reflection')}</h3><p className="personal-preview">{record.current_excerpt}</p><span className="personal-open">{t('Read reflection')} →</span></button>)}{!history.reflections.some(record=>matches(record.video_title,record.current_excerpt,record.initial_excerpt))&&empty}</>}
    </div>
  </section>;
}
