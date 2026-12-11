import {createRoot} from 'react-dom/client';
import {useCallback,useLayoutEffect,useRef,useState} from 'react';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/geologica/700.css';
import ChatView,{type SavedEvidence} from '../src/ChatView';
import {Close,Modal} from '../src/components';
import {setAnalysis} from '../src/api';
import {setLanguage} from '../src/i18n';
import {configureAppearance,type Agent,type Catalog,type Message,type Room,type SourceComment} from '../src/types';
import '../src/styles.css';
import './conversation.css';

// This Vite-only entry uses local example state and never mounts Session or calls a model.
setAnalysis('conversation-preview');
setLanguage('ko');
const initial='주 4일제에 찬성하지만, 교대 근무자의 업무 부담이 늘어나지 않을 방법도 필요하다고 생각해요.';
const sources:SourceComment[]=[
  {comment_id:'preview-rest',text:'A full day off could give people more time to recover.',original_text:'온전히 쉬는 하루가 생기면 충분히 회복할 수 있을 것 같아요.',like_count:12,is_reply:false,url:'https://www.youtube.com/'},
  {comment_id:'preview-coverage',text:'Services need coverage even when people take time off.',original_text:'휴일이 늘어도 병원이나 매장 운영에는 공백이 없어야 하니, 인력 대책이 먼저 필요해요.',like_count:8,is_reply:false,url:'https://www.youtube.com/'},
];
const agents:Agent[]=[
  {agent_id:'g1',title:'휴일 확대',emoji:'🌱',stance:'온전한 휴일을 늘려 회복할 시간을 보장해야 해요.'},
  {agent_id:'g2',title:'서비스 공백 대책',emoji:'🧩',stance:'휴일 확대와 함께 서비스 운영과 인력 대책을 마련해야 해요.'},
  {agent_id:'g3',title:'단계적 도입',emoji:'⚖️',stance:'업종별로 시험 운영하고 결과를 확인하며 도입해야 해요.'},
].map((a,i)=>({...a,subtitle:'미리보기용 예시 관점',reasoning:a.stance,full_stance:a.stance,statistics:{comment_count:10,comment_share:1/3,like_count:8,like_share:1/3},arguments:[],variations:[],limitations:[],representative_comments:[sources[i%2]]}));
configureAppearance(agents,true);
const catalog:Catalog={fingerprint:'conversation-preview',video:{video_id:'preview',title:'주 4일제, 어떤 조건이 필요할까요? · 미리보기',url:'https://www.youtube.com/',thumbnail_url:'/assets/videothumbnail.png'},agents,counts:{collected:30,keep:30,exclude:0,review:0,grouped:30,other:0,likes:24},other_statistics:{comment_count:0,comment_share:0,like_count:0,like_share:0},rooms:[]};
const now=()=>new Date().toISOString();
function reply(id:string,target:string,agentId:string):Message{
  const agent=agents.find(a=>a.agent_id===agentId)!;
  const source=sources[agentId==='g2'?1:0];
  const text=agentId==='g2'?'휴일 확대에 앞서 누가 빈 근무 시간을 맡을지 정해야 한다는 관점이에요. 아래 근거에서 예시 댓글을 살펴볼 수 있어요.':agent.stance+' 제도의 효과와 실제 운영 조건을 함께 살펴볼 수 있겠어요.';
  return {message_id:id,role:'agent',sender_id:agentId,reply_to:target,text,created_at:now(),segments:[{text,basis:'comment',comment_ids:[source.comment_id]}],evidence:[source],follow_up_questions:['그렇다면 어떤 조건부터 확인해야 할까요?']};
}
function makeRoom(id:string,participants:string[],turns=0):Room{
  const messages:Message[]=[];
  for(let i=1;i<=turns;i++){
    const question=`${id}-question-${i}`;
    messages.push({message_id:question,role:'user',sender_id:'user',reply_to:null,text:i===turns?'휴일 확대와 서비스 운영을 어떻게 함께 고려하면 좋을까요?':`${i}번째 질문 · 이 관점에서 중요하게 생각하는 조건은 무엇인가요?`,recipient_ids:[...participants],created_at:now(),segments:[],evidence:[],follow_up_questions:[]});
    participants.forEach(agentId=>messages.push(reply(`${question}-${agentId}`,question,agentId)));
  }
  return {room_id:id,title:participants.length>1?'여러 관점과 함께 살펴보기':'휴일 확대 관점과 대화',participants,initial_opinion:initial,created_at:now(),updated_at:now(),paused:true,active_job:null,message_count:messages.length,completed_turns:turns,multi_agent_turns:participants.length>1?turns:0,preview:'예시 데이터로 확인하는 대화 화면',auto_turns:0,auto_limit:6,messages,errors:[]};
}

// Starting the preview always makes its first guide available in this separate origin.
for(const type of ['single','group']){
  localStorage.removeItem(`review:local:conversation-tour:v1:${type}`);
}
function Preview(){
  const requested=new URLSearchParams(location.search).get('mode');
  const [active,setActive]=useState(requested==='group'?'preview-group':'preview-single');
  const [rooms,setRooms]=useState<Record<string,Room>>(()=>({'preview-single':makeRoom('preview-single',['g1']),'preview-group':makeRoom('preview-group',['g1','g2','g3'])}));
  const [saved,setSaved]=useState<SavedEvidence[]>([]),[info,setInfo]=useState<Agent|null>(null),[initialOpen,setInitialOpen]=useState(false),[reflect,setReflect]=useState(false);
  const [current,setCurrent]=useState('');
  const toolbar=useRef<HTMLElement>(null),shell=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    const resize=()=>shell.current?.style.setProperty('--preview-toolbar-height',`${toolbar.current?.getBoundingClientRect().height??112}px`);
    const observer=new ResizeObserver(resize);if(toolbar.current)observer.observe(toolbar.current);resize();return()=>observer.disconnect();
  },[]);
  const room=rooms[active],group=room.participants.length>1;
  const setPaused=useCallback(async(paused:boolean)=>setRooms(old=>({...old,[active]:{...old[active],paused}})),[active]);
  function jump(turns:number){
    const prefix=`review:local:conversation-preview:conversation-preview:guidance:${active}:reflection-invitation:`;
    for(let i=localStorage.length-1;i>=0;i--){const key=localStorage.key(i);if(key?.startsWith(prefix))localStorage.removeItem(key);}
    setRooms(old=>({...old,[active]:makeRoom(active,old[active].participants,turns)}));
  }
  function newRoom(){const id=`preview-${crypto.randomUUID()}`;setRooms(old=>({...old,[id]:makeRoom(id,room.participants)}));setActive(id);}
  async function action(_action:'ask'|'discussion'|'retry',body:Record<string,unknown>){
    const text=String(body.text??'');if(!text)return;
    const recipients=(body.recipients as string[]|undefined)??room.participants;
    setRooms(old=>{
      const current=old[active],id=`${active}-${crypto.randomUUID()}`;
      const question:Message={message_id:id,role:'user',sender_id:'user',reply_to:null,text,recipient_ids:recipients,created_at:now(),segments:[],evidence:[],follow_up_questions:[]};
      const messages=[...current.messages,question,...recipients.map(a=>reply(`${id}-${a}`,id,a))];
      return {...old,[active]:{...current,messages,message_count:messages.length,updated_at:now()}};
    });
  }
  return <div className="conversation-preview-shell" ref={shell}>
    <header className="conversation-preview-toolbar" ref={toolbar}>
      <div className="preview-heading"><strong>Re.View <span>대화 가이드 미리보기</span></strong><small>임시 화면 · 예시 데이터</small></div>
      <div className="preview-controls"><div role="group" aria-label="대화 유형"><button className={!group?'selected':''} aria-pressed={!group} onClick={()=>{setActive('preview-single');setReflect(false);}}>1:1 대화</button><button className={group?'selected':''} aria-pressed={group} onClick={()=>{setActive('preview-group');setReflect(false);}}>그룹 대화</button></div>
        <label>진행 시점 <select aria-label="진행 시점" value={String(room.messages.filter(m=>m.role==='user').length)} onChange={e=>{jump(Number(e.target.value));setReflect(false);}}>{[...new Set([0,9,10,19,20,30,room.messages.filter(m=>m.role==='user').length])].sort((a,b)=>a-b).map(n=><option key={n} value={n}>{n===0?'첫 대화':`${n}턴`}</option>)}</select></label>
      </div>
    </header>
    {reflect?<main className="preview-reflect"><button className="inline-link" onClick={()=>setReflect(false)}>← 대화로 돌아가기</button><p className="eyebrow">REFLECT · 미리보기</p><h1>지금은 어떻게 생각하나요?</h1><p>처음 생각과 대화를 함께 돌아보세요.</p><blockquote>{initial}</blockquote><label>현재 생각<textarea aria-label="현재 생각 미리보기" value={current} onChange={e=>setCurrent(e.target.value)} placeholder="생각이 유지되거나 달라진 부분을 자유롭게 적어보세요."/></label></main>
      :<ChatView key={active} onReflect={()=>setReflect(true)} catalog={catalog} room={room} rooms={Object.values(rooms)} busy={false} onOpen={setActive} onNew={newRoom} onAgent={setInfo} onAction={action} onPause={setPaused} saved={saved} onSave={(source,message)=>setSaved(old=>old.some(s=>s.room_id===active&&s.message_id===message.message_id&&s.source.comment_id===source.comment_id)?old:[...old,{room_id:active,message_id:message.message_id,agent_id:message.sender_id,quote:message.text,source}])} onUnsave={(rid,mid,cid)=>setSaved(old=>old.filter(s=>!(s.room_id===rid&&s.message_id===mid&&s.source.comment_id===cid)))} onInitial={()=>setInitialOpen(true)} focus={null} onFocused={()=>{}} onDelete={async id=>{setRooms(old=>({...old,[id]:makeRoom(id,old[id].participants)}));setSaved(old=>old.filter(s=>s.room_id!==id));}}/>}
    {info&&<Modal onClose={()=>setInfo(null)} label="에이전트 정보" className="preview-info"><header><h2>{info.title}</h2><Close onClick={()=>setInfo(null)}/></header><p>{info.stance}</p><small>미리보기용 예시 관점</small></Modal>}
    {initialOpen&&<Modal onClose={()=>setInitialOpen(false)} label="처음 생각" className="preview-info"><header><h2>처음 생각</h2><Close onClick={()=>setInitialOpen(false)}/></header><p>{initial}</p></Modal>}
  </div>;
}
createRoot(document.getElementById('root')!).render(<Preview/>);
