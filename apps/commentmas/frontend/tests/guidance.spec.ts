import {test,expect,type Page} from '@playwright/test';

const initial='I support shorter weeks, but I want to understand who covers the remaining shifts.';
const singleId='a'.repeat(32),groupId='b'.repeat(32);
const agents=['g1','g2'].map((agent_id,i)=>({agent_id,title:i?'Plan service coverage':'Protect time off',subtitle:'A comment perspective',stance:'A position grounded in comments.',reasoning:'A reason.',full_stance:'A full position.',statistics:{comment_count:10,comment_share:.5,like_count:3,like_share:.5},arguments:[],variations:[],limitations:[],representative_comments:[]}));
function message(message_id:string,role:'user'|'agent',sender_id:string,reply_to:string|null=null){
  return {message_id,role,sender_id,reply_to,text:role==='user'?'How would that work?':'Coverage needs a plan.',created_at:'2026-12-06T00:00:00Z',segments:[],evidence:[],follow_up_questions:[]};
}
function room(room_id:string,participants:string[],turns=0,responders=participants){
  const messages:ReturnType<typeof message>[]=[];
  for(let i=0;i<turns;i++){
    const id=`question-${i}`;messages.push(message(id,'user','user'));
    responders.forEach(a=>messages.push(message(`${id}-${a}`,'agent',a,id)));
  }
  return {room_id,title:participants.length>1?'Compare priorities':'Time off and coverage',participants,initial_opinion:initial,created_at:'2026-12-06T00:00:00Z',updated_at:'2026-12-06T00:00:00Z',paused:true,active_job:null as string|null,message_count:messages.length,preview:'Coverage needs a plan.',auto_turns:0,auto_limit:6,messages,errors:[]};
}
function summary(value:ReturnType<typeof room>){
  const {messages,errors,...rest}=value;
  const counts=messages.filter(m=>m.role==='user').map(user=>new Set(messages.filter(m=>m.role==='agent'&&m.reply_to===user.message_id).map(m=>m.sender_id)).size);
  return {...rest,message_count:messages.length,completed_turns:counts.filter(n=>n>0).length,multi_agent_turns:counts.filter(n=>n>1).length};
}
async function setup(page:Page,{singleTurns=0,groupTurns=0,responders=['g1','g2'],active='single',autoReplies=0}:{singleTurns?:number;groupTurns?:number;responders?:string[];active?:'single'|'group';autoReplies?:number}={}){
  const single=room(singleId,['g1'],singleTurns),group=room(groupId,['g1','g2'],groupTurns,responders);
  for(let i=0;i<autoReplies;i++)group.messages.push(message(`auto-${i}`,'agent',i%2?'g1':'g2',group.messages.at(-1)?.message_id??null));
  const rooms=new Map([[singleId,single],[groupId,group]]);
  const calls:{path:string;body:any;language:string}[]=[];
  await page.addInitScript(({initial,id})=>{
    localStorage.setItem('review:guidance-fixture:initial',initial);
    localStorage.setItem('review:guidance-fixture:room',id);
  },{initial,id:active==='single'?singleId:groupId});
  await page.route('**/api/**',async route=>{
    const request=route.request(),path=new URL(request.url()).pathname,method=request.method(),body=method==='GET'?undefined:request.postDataJSON();
    const language=request.headers()['x-ui-language']||'en';
    calls.push({path,body,language});
    const reply=(data:unknown,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
    if(path==='/api/bootstrap')return reply({fingerprint:'guidance-fixture',video:{video_id:'example',title:'A shorter working week',url:'https://youtube.com/watch?v=example'},agents:language==='ko'?agents.map((a,i)=>({...a,title:i?'서비스 공백 대책':'휴일 확대',stance:'실제 댓글에 근거한 입장이에요.'})):agents,counts:{collected:20,keep:20,exclude:0,review:0,grouped:20,other:0,likes:6},other_statistics:{comment_count:0,comment_share:0,like_count:0,like_share:0},rooms:[...rooms.values()].map(summary)});
    if(path==='/api/rooms'&&method==='GET')return reply([...rooms.values()].map(summary));
    if(path==='/api/rooms'&&method==='POST'){
      const id=String(rooms.size+1).repeat(32),created=room(id,body.participants);rooms.set(id,created);return reply(created,201);
    }
    if(path==='/api/alignment')return reply({job_id:'alignment',status:'completed',result:{agents:agents.map(a=>({agent_id:a.agent_id,score:60,novelty:50,reason:'A shared concern.',new_point:'Coverage needs a plan.'}))}});
    const parts=path.split('/'),current=rooms.get(parts[3]);
    if(current&&parts.length===4){if(method==='PATCH')current.paused=body.paused;return reply(current);}
    if(current&&parts[4]==='ask'){
      const id=`question-${current.messages.length}`;current.messages.push({...message(id,'user','user'),text:body.text,recipient_ids:body.recipients} as ReturnType<typeof message>);
      body.recipients.forEach((aid:string)=>current.messages.push(message(`${id}-${aid}`,'agent',aid,id)));
      return reply({job_id:'ask',status:'completed',result:{}},202);
    }
    return reply({error:'Unmocked endpoint'},404);
  });
  await page.goto('/#converse');
  return {single,group,calls};
}

test('first single and group rooms each show a guide once, and reopening keeps drafts',async({page})=>{
  const {calls}=await setup(page);
  const singleGuide=page.getByRole('dialog',{name:'1:1 chat guide'});
  await expect(singleGuide).toContainText('Step 1 of 4');
  await expect(singleGuide.getByRole('heading')).toHaveText('Ask in your own words');
  await singleGuide.getByRole('button',{name:'Next',exact:true}).click();
  await expect(singleGuide.getByRole('heading')).toHaveText('Check the evidence behind a reply');
  await singleGuide.getByRole('button',{name:'Next',exact:true}).click();
  await expect(singleGuide.getByRole('heading')).toHaveText('Keep sources close');
  await singleGuide.getByRole('button',{name:'Back',exact:true}).click();
  await expect(singleGuide).toContainText('Step 2 of 4');
  await singleGuide.getByRole('button',{name:'Next',exact:true}).click();
  await singleGuide.getByRole('button',{name:'Next',exact:true}).click();
  await expect(singleGuide.getByRole('heading')).toHaveText('When to finish the conversation');
  await expect(singleGuide).toContainText('Reflection, to organize your own thoughts');
  await singleGuide.getByRole('button',{name:'Start chatting',exact:true}).click();
  const input=page.getByRole('textbox',{name:'Message',exact:true});
  await expect(input).toBeFocused();
  await input.fill('Keep this unfinished question.');
  await page.getByRole('button',{name:'Reflect',exact:true}).click();
  await page.getByRole('button',{name:'Converse',exact:true}).click();
  await expect(singleGuide).toHaveCount(0);
  await expect(input).toHaveValue('Keep this unfinished question.');
  await page.reload();await expect(singleGuide).toHaveCount(0);
  await expect(input).toHaveValue('Keep this unfinished question.');
  await page.getByRole('button',{name:'New chat',exact:false}).click();
  await page.getByRole('button',{name:/1:1 chat/}).click();
  await page.getByRole('radio').first().click();
  await page.getByRole('button',{name:'Start 1:1 chat',exact:true}).click();
  await expect(page.getByRole('heading',{name:'What would you like to ask?'})).toBeVisible();
  await expect(singleGuide).toHaveCount(0);
  await page.locator('.room-card').filter({hasText:'Compare priorities'}).click();
  const groupGuide=page.getByRole('dialog',{name:'Group chat guide'});
  await expect(groupGuide).toContainText('Step 1 of 6');
  await expect(groupGuide.getByRole('heading')).toHaveText('Choose who answers');
  for(const title of ['Pause to ask a follow-up','Check the evidence behind a reply','Keep sources close','Ask in your own words','When to finish the conversation']){
    await groupGuide.getByRole('button',{name:'Next',exact:true}).click();
    await expect(groupGuide.getByRole('heading')).toHaveText(title);
  }
  await groupGuide.getByRole('button',{name:'Start chatting',exact:true}).click();
  await page.reload();await expect(groupGuide).toHaveCount(0);
  expect(calls.filter(call=>call.path.endsWith('/ask'))).toHaveLength(0);
});

test('guide can be skipped and replayed without changing the draft or selected recipients',async({page})=>{
  await setup(page,{active:'group'});
  await expect(page.getByRole('dialog',{name:'Group chat guide'})).toBeVisible();
  await page.getByRole('button',{name:'Skip guide',exact:true}).click();
  const input=page.getByRole('textbox',{name:'Message',exact:true});
  await input.fill('Keep my question while I read the guide.');
  await page.getByRole('button',{name:'Deselect all',exact:true}).click();
  await page.getByRole('button',{name:'Plan service coverage',exact:true}).click();
  await page.getByRole('button',{name:'Chat guide',exact:true}).click();
  const guide=page.getByRole('dialog',{name:'Group chat guide'});
  await expect(guide).toBeVisible();
  await guide.getByRole('button',{name:'Skip guide',exact:true}).click();
  await expect(input).toHaveValue('Keep my question while I read the guide.');
  await expect(page.getByRole('group',{name:'Message recipients'})).toContainText('1 selected');
  await expect(page.getByRole('group',{name:'Message recipients'}).getByRole('button',{name:'Plan service coverage',exact:false})).toHaveAttribute('aria-pressed','true');
  await page.reload();await expect(guide).toHaveCount(0);
});

test('select all and deselect all keep the draft and route a question only to the chosen agent',async({page})=>{
  const {calls}=await setup(page,{active:'group'});
  await page.getByRole('button',{name:'Skip guide',exact:true}).click();
  const input=page.getByRole('textbox',{name:'Message',exact:true}),recipients=page.getByRole('group',{name:'Message recipients'});
  await input.fill('How will services stay open?');
  await recipients.getByRole('button',{name:'Deselect all',exact:true}).click();
  await expect(input).toHaveValue('How will services stay open?');
  await expect(recipients).toContainText('0 selected');
  await expect(page.getByRole('button',{name:'Send message',exact:true})).toBeDisabled();
  await recipients.getByRole('button',{name:'Select all',exact:true}).click();
  await expect(recipients).toContainText('2 selected');
  await recipients.getByRole('button',{name:'Deselect all',exact:true}).click();
  await recipients.getByRole('button',{name:'Plan service coverage',exact:true}).click();
  await page.getByRole('button',{name:'Send message',exact:true}).click();
  await expect(page.getByTestId('message-agent')).toHaveCount(1);
  expect(calls.find(c=>c.path.endsWith('/ask'))?.body.recipients).toEqual(['g2']);
});

test('reflection is suggested at 10 and 20 answered questions and excludes automatic agent replies',async({page})=>{
  await setup(page,{active:'group',groupTurns:9,autoReplies:12});
  const invitation=page.getByRole('region',{name:'Reflect on your conversations'});
  const input=page.getByRole('textbox',{name:'Message',exact:true});
  const send=page.getByRole('button',{name:'Send message',exact:true});
  await expect(page.getByTestId('message-agent')).toHaveCount(30);
  await expect(invitation).toHaveCount(0);
  await input.fill('One more question.');await send.click();
  await expect(invitation).toContainText('10 conversation turns');
  await invitation.getByRole('button',{name:'Keep chatting'}).click();
  await input.fill('My next question stays editable.');
  await page.reload();
  await expect(page.getByTestId('message-agent')).toHaveCount(32);
  await expect(invitation).toHaveCount(0);
  await expect(input).toHaveValue('My next question stays editable.');
  for(let turn=11;turn<=20;turn++){
    await input.fill(`Follow-up question ${turn}`);await send.click();
    await expect(page.getByTestId('message-user')).toHaveCount(turn);
    await expect(page.getByTestId('message-agent')).toHaveCount(turn*2+12);
    await expect(input).toBeEnabled();
    if(turn<20)await expect(invitation).toHaveCount(0);
  }
  await expect(invitation).toContainText('20 conversation turns');
  await expect(invitation.locator('blockquote')).toHaveCount(0);
  await expect(invitation).toContainText('move to Reflection to organize your own thoughts');
});

test('reflection suggestions work for a single conversation and preserve drafts when following the link',async({page})=>{
  await setup(page,{singleTurns:10});
  const invitation=page.getByRole('region',{name:'Reflect on your conversations'});
  await expect(invitation).toBeVisible();
  await page.getByRole('textbox',{name:'Message',exact:true}).fill('A follow-up I may return to.');
  await invitation.getByRole('button',{name:'Go to Reflection →'}).click();
  await expect(page.getByRole('heading',{name:'What do you think now?'})).toBeVisible();
  await page.getByRole('button',{name:'Converse',exact:true}).click();
  await expect(invitation).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Go to Reflection →'})).toBeVisible();
  await expect(page.getByRole('textbox',{name:'Message',exact:true})).toHaveValue('A follow-up I may return to.');
  await page.locator('.room-card').filter({hasText:'Compare priorities'}).click();
  await page.getByRole('button',{name:'Skip guide',exact:true}).click();
  await expect(invitation).toHaveCount(0);
});

test('reflection stays optional before ten turns even after both conversation types are used',async({page})=>{
  await setup(page,{singleTurns:1,groupTurns:1,active:'group'});
  await expect(page.getByTestId('message-agent')).toHaveCount(2);
  await expect(page.getByRole('region',{name:'Reflect on your conversations'})).toHaveCount(0);
  await page.getByRole('button',{name:'Reflect',exact:true}).click();
  await expect(page.getByRole('heading',{name:'What do you think now?'})).toBeVisible();
});

test('reflection invitation stays collapsed on mobile until the next ten-turn interval',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await setup(page,{groupTurns:10,active:'group'});
  const invitation=page.getByRole('region',{name:'Reflect on your conversations'});
  await expect(invitation).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
  await invitation.scrollIntoViewIfNeeded();
  await page.screenshot({path:'../screenshots/conversation-reflection-mobile.png'});
  await invitation.getByRole('button',{name:'Keep chatting'}).click();
  await page.reload();
  await expect(page.getByTestId('message-agent')).toHaveCount(20);
  await expect(invitation).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Go to Reflection →'})).toBeVisible();
});

test('language switches localize the UI and catalog while preserving drafts and recipients',async({page})=>{
  const {calls}=await setup(page,{active:'group',groupTurns:1});
  const input=page.getByRole('textbox',{name:'Message',exact:true});
  await input.fill('Do not translate or lose my draft.');
  await page.getByRole('button',{name:'Deselect all',exact:true}).click();
  await page.getByRole('button',{name:'Plan service coverage',exact:true}).click();
  await page.getByRole('combobox',{name:'Language',exact:true}).selectOption('ko');
  await expect(page.locator('html')).toHaveAttribute('lang','ko');
  await expect(page.getByRole('textbox',{name:'메시지',exact:true})).toHaveValue('Do not translate or lose my draft.');
  const recipients=page.getByRole('group',{name:'메시지를 받을 관점'});
  await expect(recipients).toContainText('1명 선택');
  await expect(recipients.getByRole('button',{name:'서비스 공백 대책',exact:false})).toHaveAttribute('aria-pressed','true');
  expect(calls.some(call=>call.path==='/api/bootstrap'&&call.language==='ko')).toBe(true);
  await page.reload();
  await expect(page.getByRole('combobox',{name:'언어',exact:true})).toHaveValue('ko');
  await expect(page.getByRole('textbox',{name:'메시지',exact:true})).toHaveValue('Do not translate or lose my draft.');
  await page.getByRole('combobox',{name:'언어',exact:true}).selectOption('en');
  await expect(page.getByRole('button',{name:'Deselect all',exact:true})).toBeVisible();
  await expect(page.getByRole('textbox',{name:'Message',exact:true})).toHaveValue('Do not translate or lose my draft.');
});

test('Korean conversation guidance and reflection work on a phone',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.addInitScript(()=>localStorage.setItem('review:language','ko'));
  await setup(page,{active:'group'});
  const intro=page.getByRole('dialog',{name:'그룹 대화 사용 가이드'});
  await expect(intro).toContainText('답변할 에이전트를 선택하세요');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
  await page.screenshot({path:'../screenshots/chat-guide-korean-mobile.png'});
  await intro.getByRole('button',{name:'가이드 건너뛰기',exact:true}).click();
  await expect(page.getByRole('button',{name:'전체 선택',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'전체 해제',exact:true}).click();
  await expect(page.getByRole('button',{name:'메시지 보내기',exact:true})).toBeDisabled();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
  await page.getByRole('button',{name:'Reflect',exact:true}).click();
  await expect(page.getByRole('heading',{name:'지금은 어떻게 생각하나요?'})).toBeVisible();
  await expect(page.getByRole('textbox',{name:'현재 생각',exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
  await page.screenshot({path:'../screenshots/korean-reflect-mobile.png'});
});

test('the Korean reflection suggestion stays optional and preserves the message draft',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('review:language','ko'));
  await setup(page,{active:'group',groupTurns:10});
  const invitation=page.getByRole('region',{name:'대화를 바탕으로 내 생각 돌아보기'});
  await expect(invitation).toContainText('10턴의 대화를 나눴어요');
  await page.getByRole('textbox',{name:'메시지',exact:true}).fill('조금 더 물어보고 싶어요.');
  await expect(page.getByRole('button',{name:'메시지 보내기',exact:true})).toBeEnabled();
  await invitation.getByRole('button',{name:'계속 대화하기'}).click();
  await expect(invitation).toHaveCount(0);
  await expect(page.getByRole('textbox',{name:'메시지',exact:true})).toHaveValue('조금 더 물어보고 싶어요.');
});
