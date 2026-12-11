import {t} from './i18n';
import {useEffect,useRef,useState} from 'react';
import {Avatar,Close,Modal} from './components';
import type {Agent,Room,RoomSummary} from './types';

export function conversationProgress(room:RoomSummary|Room){
  if(!('messages' in room))return {completed:room.completed_turns??0,multiple:room.multi_agent_turns??0};
  const replies=new Map<string,Set<string>>();
  for(const message of room.messages){
    if(message.role!=='agent'||!message.reply_to||!room.participants.includes(message.sender_id))continue;
    const senders=replies.get(message.reply_to)??new Set<string>();
    senders.add(message.sender_id);replies.set(message.reply_to,senders);
  }
  const turns=room.messages.filter(message=>message.role==='user').map(message=>replies.get(message.message_id)?.size??0);
  return {completed:turns.filter(count=>count>0).length,multiple:turns.filter(count=>count>1).length};
}

export function readGuidance(key:string){
  try{return localStorage.getItem(key)==='true';}catch{return false;}
}
export function rememberGuidance(key:string){
  try{localStorage.setItem(key,'true');}catch{/* Guidance remains usable without browser storage. */}
}

type TourStep={title:string;description:string;preview:'question'|'recipients'|'discussion'|'evidence'|'sources'|'reflection';hint:string};
const EVIDENCE_STEP:TourStep={title:'Check the evidence behind a reply',description:'When an answer cites comments, an Evidence button appears below it. Open it to read the original comments behind that answer.',preview:'evidence',hint:'Some replies contain interpretation and have no comment source.'};
const SOURCES_STEP:TourStep={title:'Keep sources close',description:'The evidence panel has two tabs: This reply shows the selected answer’s sources, and Saved keeps comments you saved in this conversation.',preview:'sources',hint:'Use Save evidence on a comment to keep it. The evidence icon at the top opens your saved comments.'};
const QUESTION_STEP:TourStep={title:'Ask in your own words',description:'Write a question, ask for an example, or challenge a reason. Agent info at the top explains the perspectives in this conversation.',preview:'question',hint:'Your opinion doesn’t have to change, and you don’t have to agree with the agents.'};
const REFLECTION_STEP:TourStep={title:'When to finish the conversation',description:'When your questions feel answered and you’ve explored the perspectives you wanted to hear, you can finish the conversation. Move to the next step, Reflection, to organize your own thoughts.',preview:'reflection',hint:'There is no required number of turns. Open Reflect at any time, or follow the suggestion every 10 answered questions. You can return to the conversation anytime.'};

export function ConversationTour({agents,onClose}:{agents:Agent[];onClose:()=>void}){
  const group=agents.length>1;
  const steps:TourStep[]=group?[
    {title:'Choose who answers',description:'Your selected perspectives are already in this room. Above the message box, choose everyone or just the agents you want to answer your next question.',preview:'recipients',hint:'Select all includes everyone. Deselect all lets you choose again. Select at least one agent to send a question.'},
    {title:'Pause to ask a follow-up',description:'After your question, the perspectives can discuss with each other. Pause the discussion to ask a follow-up, then choose who should reply.',preview:'discussion',hint:'Pause lets the current reply finish. Resume lets the agents continue discussing for up to six more replies.'},
    EVIDENCE_STEP,SOURCES_STEP,QUESTION_STEP,REFLECTION_STEP,
  ]:[
    {...QUESTION_STEP,description:'Ask this perspective about its reasons, request an example, or push back. Agent info at the top explains the perspective and the comments it represents.'},
    EVIDENCE_STEP,SOURCES_STEP,REFLECTION_STEP,
  ];
  const [index,setIndex]=useState(0);
  const heading=useRef<HTMLHeadingElement>(null);
  const step=steps[index],last=index===steps.length-1;
  useEffect(()=>{heading.current?.focus();},[index]);
  return <Modal onClose={onClose} label={t(group?'Group chat guide':'1:1 chat guide')} className="conversation-tour">
    <header className="chat-tour-header"><div><p className="eyebrow">{t(group?'Group chat guide':'1:1 chat guide')}</p><p>{t('Step {current} of {total}',{current:index+1,total:steps.length})}</p></div><Close onClick={onClose}/></header>
    <div className="chat-tour-progress" aria-hidden="true">{steps.map((_,i)=><span key={i} className={i<=index?'complete':''}/>)}</div>
    <div className="chat-tour-body"><h2 tabIndex={-1} ref={heading}>{t(step.title)}</h2><p>{t(step.description)}</p>
      <div className={`chat-tour-preview ${step.preview}`} aria-hidden="true">
        {step.preview==='question'&&<><span className="chat-tour-info">ⓘ {t('Agent info')}</span><div className="chat-tour-input">{t('What matters most to this perspective?')}<span>↑</span></div><div className="chat-tour-tags"><span>{t('Ask for evidence')}</span><span>{t('Ask for an example')}</span></div></>}
        {step.preview==='recipients'&&<><small>{t('Choose who should reply')}</small><div className="chat-tour-tags"><span>{t('Select all')}</span><span>{t('Deselect all')}</span></div><div className="chat-tour-agents">{agents.map((agent,i)=><span key={agent.agent_id} className={i===0?'chosen':''}><Avatar id={agent.agent_id} size={24}/>{agent.title}{i===0?' ✓':''}</span>)}</div></>}
        {step.preview==='discussion'&&<><div className="chat-tour-discussion"><span>● {t('LIVE')}</span><strong>❚❚ {t('Pause')}</strong></div><div className="chat-tour-tags"><span>⏸ {t('PAUSED')}</span><span>▶ {t('Resume discussion')}</span></div></>}
        {step.preview==='evidence'&&<><div className="chat-tour-answer">{t('An agent’s answer appears here.')}</div><span className="chat-tour-evidence">♧ {t('Evidence')} · 2 ›</span></>}
        {step.preview==='sources'&&<><strong>♧ {t('Evidence of Reply')}</strong><div className="chat-tour-tabs"><span>{t('This reply')}</span><span>{t('Saved ·')} 1</span></div><div className="chat-tour-source"><span>{t('Original comment')}</span><span>＋ {t('Save evidence')}</span></div></>}
        {step.preview==='reflection'&&<><div className="chat-tour-flow"><span>{t('Converse')}</span><span aria-hidden="true">→</span><strong>{t('Reflection')}</strong></div><p>{t('Put what you think now into your own words.')}</p></>}
      </div>
      <p className="chat-tour-hint">{t(step.hint)}</p>
    </div>
    <footer className="chat-tour-footer"><button className="text-button" onClick={onClose}>{t('Skip guide')}</button><div><button className="secondary" disabled={index===0} onClick={()=>setIndex(i=>i-1)}>{t('Back')}</button><button className="primary" onClick={()=>last?onClose():setIndex(i=>i+1)}>{t(last?'Start chatting':'Next')}</button></div></footer>
  </Modal>;
}

export function ReflectionInvitation({scope,turns,onReflect}:{scope:string;turns:number;onReflect:()=>void}){
  const key=`${scope}:reflection-invitation:${Math.floor(turns/10)}`;
  const [collapsed,setCollapsed]=useState(()=>readGuidance(key));
  const collapse=()=>{rememberGuidance(key);setCollapsed(true);};
  const reflect=()=>{collapse();onReflect();};
  if(collapsed)return <div className="reflection-shortcut"><button className="inline-link" onClick={reflect}>{t('Go to Reflection →')}</button></div>;
  return <section className="reflection-invitation" aria-label={t("Reflect on your conversations")}>
    <p className="reflection-turns">{t('You’ve completed {count} conversation turns.',{count:turns})}</p>
    <h3>{t('Take the next step: Reflection')}</h3>
    <p>{t('If you feel you’ve had enough conversation, move to Reflection to organize your own thoughts. You can keep chatting if you have more to explore.')}</p>
    <div className="guidance-actions"><button className="primary" onClick={reflect}>{t('Go to Reflection →')}</button><button className="text-button" onClick={collapse}>{t("Keep chatting")}</button></div>
  </section>;
}
