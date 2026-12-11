import {t,useLanguage} from './i18n';
import {useCallback,useEffect,useRef,useState} from 'react';
import {accountKey,accountStorageKey,analysisKey,patchProfile,request as apiRequest,setAnalysis,waitJob} from './api';
import Library from './Library';
import MyPage from './MyPage';
import {useAccount} from './AccountContext';
import WalkthroughBar from './WalkthroughBar';
import {AgentModal,Close,CommentsModal,Explore,Header,InitialView,Modal,NewChatModal,Spinner,type SortKey} from './components';
import ChatView,{type SavedEvidence} from './ChatView';
import Reflect from './Reflect';
import {configureAppearance,type Agent,type Catalog,type Job,type Message,type Room,type RoomSummary,type SourceComment,type Stage,type HistoryDestination} from './types';

const storageKey=(fingerprint:string,field:string)=>accountKey()==='local'?`review:${fingerprint}:${field}`:`review:${accountKey()}:${fingerprint}:${field}`;

const stageFromHash=():Stage=>{const h=location.hash.slice(1);return h==='converse'||h==='reflect'||h==='start'?h:'explore';};

export default function App(){
  const account=useAccount();
  const [myPage,setMyPage]=useState(()=>!!account&&location.hash==='#mypage');
  const [selected,setSelected]=useState<string|null>(()=>{
    const deepLink=['start','explore','converse','reflect'].includes(location.hash.slice(1));
    const id=deepLink?(localStorage.getItem(accountStorageKey('selected-analysis'))||'example'):null;
    setAnalysis(id||'example');return id;
  });
  const [destination,setDestination]=useState<HistoryDestination|undefined>();
  function open(id:string,target?:HistoryDestination){setMyPage(false);setDestination(target);setAnalysis(id);localStorage.setItem(accountStorageKey('selected-analysis'),id);location.hash=target?.roomId?'converse':target?.reflectionId?'reflect':id==='walkthrough'?'start':'explore';setSelected(id);window.scrollTo(0,0);}
  function home(){setMyPage(false);setDestination(undefined);setSelected(null);setAnalysis('example');history.replaceState(null,'',location.pathname+location.search);window.scrollTo(0,0);}
  useEffect(()=>{const changed=()=>{
    if(location.hash==='#mypage'&&account){setMyPage(true);setSelected(null);setDestination(undefined);setAnalysis('example');window.scrollTo(0,0);}
    else if(!location.hash){setMyPage(false);setSelected(null);setAnalysis('example');}
    else if(['start','explore','converse','reflect'].includes(location.hash.slice(1))){
      setMyPage(false);const id=localStorage.getItem(accountStorageKey('selected-analysis'))||'example';setAnalysis(id);setSelected(id);
    }
  };window.addEventListener('hashchange',changed);return()=>window.removeEventListener('hashchange',changed);},[]);
  return myPage&&account?<MyPage onHome={home} onOpen={open}/>:selected?<Workspace key={selected} destination={destination} onHome={home} onTry={()=>open('example')}/>:<Library onOpen={open}/>;
}

function Workspace({onHome,onTry,destination}:{onHome:()=>void;onTry:()=>void;destination?:HistoryDestination}){
  const language=useLanguage();
  const [scope]=useState(analysisKey);
  const recorded=scope==='walkthrough';
  const request=useCallback(<T,>(path:string,body?:unknown,method=body?'POST':'GET',signal?:AbortSignal)=>apiRequest<T>(path,body,method,signal,scope),[scope]);
  const [catalog,setCatalog]=useState<Catalog|null>(null),[error,setError]=useState(''),[initial,setInitial]=useState(''),[ready,setReady]=useState(false);
  const [stage,setStage]=useState<Stage>(stageFromHash()),[focus,setFocus]=useState<string|null>(null),[sort,setSort]=useState<SortKey>('all'),[reflectVisit,setReflectVisit]=useState(0);
  const [room,setRoom]=useState<Room|null>(null),[rooms,setRooms]=useState<RoomSummary[]>([]),[localBusy,setLocalBusy]=useState(false),[creating,setCreating]=useState(false);
  const [agent,setAgent]=useState<Agent|null>(null),[newChat,setNewChat]=useState(false),[comments,setComments]=useState<string|null>(null),[editing,setEditing]=useState(false),[editDraft,setEditDraft]=useState('');
  const [saved,setSaved]=useState<SavedEvidence[]>([]),[agentInitial,setAgentInitial]=useState(''),[agentGroup,setAgentGroup]=useState<Agent[]>([]);
  const current=useRef<string|null>(null),running=useRef(false);
  useEffect(()=>{const changed=()=>setStage(stageFromHash());window.addEventListener('hashchange',changed);return()=>window.removeEventListener('hashchange',changed);},[]);
  function persistProfile(body:Record<string,unknown>){if(recorded||!catalog?.account_storage)return;void patchProfile(body,scope).catch(e=>{setError(t("Your latest change could not be saved. ")+(e as Error).message);});}
  function updateSaved(value:SavedEvidence[]){setSaved(value);persistProfile({saved_evidence:value});}
  useEffect(()=>{let alive=true;request<Catalog>('/bootstrap').then(data=>{if(!alive)return;configureAppearance(data.agents,!recorded&&data.is_example===false);setCatalog(data);setRooms(data.rooms);const view=data.walkthrough?.initial_opinion??(data.account_storage?(data.profile?.initial_opinion||''):(localStorage.getItem(storageKey(data.fingerprint,'initial'))||''));setInitial(view);setReady(!!view);try{setSaved(data.account_storage?(data.profile?.saved_evidence||[]):JSON.parse(localStorage.getItem(storageKey(data.fingerprint,'saved'))||'[]'));}catch{setSaved([]);}const id=destination?.roomId||localStorage.getItem(storageKey(data.fingerprint,'room'))||data.walkthrough?.default_room_id;if(id&&data.rooms.some(r=>r.room_id===id)){current.current=id;request<Room>(`/rooms/${id}`).then(r=>{if(alive)setRoom(r);}).catch(()=>{});}}).catch(e=>{if(alive)setError(e.message);});return()=>{alive=false;};},[language,destination?.roomId]);
  const refreshRooms=useCallback(async()=>{const result=await request<RoomSummary[]>('/rooms');setRooms(result);},[]);
  useEffect(()=>{if(!room||recorded)return;const id=room.room_id;let active=true;const timer=window.setInterval(()=>{request<Room>(`/rooms/${id}`).then(value=>{if(active&&current.current===id)setRoom(value);}).catch(()=>{});},1100);return()=>{active=false;clearInterval(timer);};},[room?.room_id]);
  useEffect(()=>{if(!catalog||recorded)return;const timer=window.setInterval(()=>void refreshRooms().catch(()=>{}),3500);return()=>clearInterval(timer);},[catalog,refreshRooms]);
  useEffect(()=>{if(!catalog||recorded)return;localStorage.setItem(storageKey(catalog.fingerprint,'saved'),JSON.stringify(saved));},[saved,catalog]);
  async function openRoom(id:string){if(!catalog)return;current.current=id;localStorage.setItem(storageKey(catalog.fingerprint,'room'),id);setAgent(null);setError('');try{const result=await request<Room>(`/rooms/${id}`);if(current.current===id){setRoom(result);setStage('converse');location.hash='converse';}}catch(e){setError((e as Error).message);}}
  async function createRoom(ids:string[]){if(recorded){navigate('converse');return;}if(!catalog||creating)return;setCreating(true);setError('');try{const result=await request<Room>('/rooms',{participants:ids,initial_opinion:initial});setNewChat(false);setAgent(null);current.current=result.room_id;setRoom(result);localStorage.setItem(storageKey(catalog.fingerprint,'room'),result.room_id);setStage('converse');location.hash='converse';await refreshRooms();}catch(e){setError((e as Error).message);}finally{setCreating(false);}}
  const pause=useCallback(async(paused:boolean)=>{if(recorded||!current.current)return;const id=current.current;try{const result=await request<Room>(`/rooms/${id}`,{paused},'PATCH');if(current.current===id)setRoom(result);}catch(e){setError((e as Error).message);}},[]);
  const action=useCallback(async(action:'ask'|'discussion'|'retry',body:Record<string,unknown>)=>{if(recorded||!current.current||running.current)return;const id=current.current;running.current=true;setLocalBusy(true);setError('');try{const job=await request<Job>(`/rooms/${id}/${action}`,{...body,request_id:crypto.randomUUID()});if(current.current===id)setRoom(r=>r&&r.room_id===id?{...r,active_job:job.job_id}:r);await waitJob(job,undefined,scope);}catch(e){setError((e as Error).message);throw e;}finally{running.current=false;setLocalBusy(false);try{const result=await request<Room>(`/rooms/${id}`);if(current.current===id)setRoom(result);await refreshRooms();}catch{}}},[refreshRooms]);
  useEffect(()=>{if(recorded||stage!=='converse'||!room||room.paused||room.active_job||localBusy||!room.messages.some(m=>m.role==='agent'))return;const timer=window.setTimeout(()=>void action('discussion',{}).catch(()=>{}),1800);return()=>clearTimeout(timer);},[stage,room?.room_id,room?.paused,room?.active_job,room?.messages.length,localBusy,action]);
  function navigate(next:Stage){if(next==='reflect')setReflectVisit(v=>v+1);if(next!=='converse'&&room&&!room.paused)void pause(true);setStage(next);location.hash=next;window.scrollTo(0,0);}
  async function deleteRoom(id:string){if(!catalog)return;try{await request(`/rooms/${id}`,undefined,'DELETE');}catch(e){setError((e as Error).message);throw e;}
    if(current.current===id){current.current=null;setRoom(null);localStorage.removeItem(storageKey(catalog.fingerprint,'room'));}
    updateSaved(saved.filter(s=>s.room_id!==id));setRooms(old=>old.filter(r=>r.room_id!==id));void refreshRooms().catch(()=>{});}
  function openMoment(roomId:string,messageId:string){setFocus(messageId);void openRoom(roomId);}
  function saveInitial(value:string){if(recorded){navigate('explore');return;}persistProfile({initial_opinion:value});setInitial(value);localStorage.setItem(storageKey(catalog!.fingerprint,'initial'),value);setReady(true);setEditing(false);if(stage==='start')navigate('explore');}
  function editInitial(){if(recorded){navigate('start');return;}setEditDraft(stage==='converse'&&room?room.initial_opinion:initial);setEditing(true);}
  function showAgent(value:Agent,group:Agent[]=[value]){setAgent(value);setAgentGroup(group);setAgentInitial(stage==='converse'&&room?room.initial_opinion:initial);}
  function saveEvidence(source:SourceComment,message:Message){if(!room)return;if(saved.some(s=>s.room_id===room.room_id&&s.message_id===message.message_id&&s.source.comment_id===source.comment_id))return;updateSaved([...saved,{room_id:room.room_id,message_id:message.message_id,agent_id:message.sender_id,quote:message.text,source}]);}
  const closeAgent=useCallback(()=>setAgent(null),[]),closeNew=useCallback(()=>setNewChat(false),[]),closeComments=useCallback(()=>setComments(null),[]),closeEdit=useCallback(()=>setEditing(false),[]);
  if(!catalog)return <div className="app-loading">{error?<div role="alert"><h1>{t("Re.View could not connect")}</h1><p>{error}</p><p>{t("Please reload to try connecting again.")}</p><button className="primary" onClick={()=>location.reload()}>{t("Reload")}</button><button className="secondary" onClick={onHome}>{t("Choose a video")}</button></div>:<Spinner label={t("Loading the perspectives…")}/>}</div>;
  return <div className={recorded?'walkthrough-mode':undefined}><Header onHome={()=>{void (async()=>{if(room&&!room.paused)await pause(true);onHome();})();}} onMyPage={()=>{void(async()=>{if(room&&!room.paused)await pause(true);location.hash='mypage';})();}} stage={stage} onStage={navigate} video={catalog.video} onEdit={editInitial}/>{recorded&&<WalkthroughBar stage={stage} onStage={navigate} onTry={onTry}/>}{error&&<div className="error-toast" role="alert"><span>{error}</span><button aria-label={t("Dismiss error")} onClick={()=>setError('')}>×</button></div>}{!ready||stage==='start'?<InitialView readOnly={recorded} catalog={catalog} value={initial} onSave={saveInitial}/>:stage==='reflect'?<Reflect key={`${reflectVisit}:${destination?.reflectionId??'current'}`} savedId={destination?.reflectionId} onDraftChange={draft=>setCatalog(old=>old?{...old,profile:{...old.profile,reflection_draft:draft}}:old)} catalog={catalog} rooms={rooms} initial={initial} onOpenRoom={id=>void openRoom(id)} onMoment={openMoment} onEditInitial={editInitial} onConverse={()=>navigate('converse')}/>:stage==='explore'?<Explore catalog={catalog} initial={initial} sort={sort} onSort={setSort} onAgent={showAgent} onComments={setComments} onEdit={editInitial} onNewChat={()=>recorded?navigate('converse'):setNewChat(true)}/>:<ChatView key={room?.room_id??'empty'} onReflect={()=>navigate('reflect')} catalog={catalog} room={room} rooms={rooms} busy={localBusy||!!room?.active_job} onOpen={id=>void openRoom(id)} onNew={()=>recorded?navigate('converse'):setNewChat(true)} onAgent={showAgent} onAction={action} onPause={pause} saved={saved} onSave={saveEvidence} onUnsave={(rid,mid,cid)=>updateSaved(saved.filter(s=>!(s.room_id===rid&&s.message_id===mid&&s.source.comment_id===cid)))} onInitial={editInitial} focus={focus} onFocused={()=>setFocus(null)} onDelete={deleteRoom}/>}{agent&&<AgentModal readOnly={recorded} agent={agent} agents={agentGroup} onSwitch={setAgent} initial={agentInitial} onClose={closeAgent} onChat={()=>recorded?navigate('converse'):void createRoom([agent.agent_id])} onComments={()=>{setComments(agent.agent_id);setAgent(null);}}/>}{newChat&&<NewChatModal agents={catalog.agents} initial={initial} sort={sort} onSort={setSort} onClose={closeNew} onStart={ids=>void createRoom(ids)} pending={creating}/>}{comments&&<CommentsModal group={comments} title={comments==='other'?t("Other opinions"):catalog.agents.find(a=>a.agent_id===comments)!.title+t(" · Source comments")} onClose={closeComments}/>}{editing&&<Modal onClose={closeEdit} label={t("Your initial view")} className="edit-view-modal"><header className="new-chat-header"><div><h2>{t("Your initial view")}</h2><p>{stage==='converse'&&room?t("This conversation keeps the view you started with. Edits apply to future conversations."):t("Use your own words. This view is used when comparing perspectives.")}</p></div><Close onClick={closeEdit}/></header><textarea aria-label={t("Edit initial view")} maxLength={12000} value={editDraft} onChange={e=>setEditDraft(e.target.value)}/><footer className="modal-footer"><button className="secondary" onClick={closeEdit}>{t("Cancel")}</button><button className="primary" disabled={!editDraft.trim()} onClick={()=>saveInitial(editDraft.trim())}>{t("Save initial view")}</button></footer></Modal>}</div>;
}
