import {test,expect,type Page} from '@playwright/test';

const analysisId='c'.repeat(32),roomId='a'.repeat(32),savedId='saved-'+'d'.repeat(32);
const initial='A full day off matters to me.';
const agents=[{agent_id:'g1',title:'Time off',subtitle:'A comment perspective',stance:'Protect time off.',reasoning:'Rest matters.',full_stance:'Protect time off.',statistics:{comment_count:10,comment_share:1,like_count:2,like_share:1},arguments:[],variations:[],limitations:[],representative_comments:[]}];
const reflection={before_excerpt:'A short excerpt.',after_excerpt:'Coverage',one_to_one:1,group:0,items:[{category:'changed',title:'Consider coverage',explanation:'You now consider coverage.',before_quote:'',now_quote:'Coverage',moment:null}]};
interface Person {uid:string;email:string;password:string;name:string;profile:any;reflections:Map<string,any>}
function fixture(){
  const people=new Map<string,Person>();
  const calls:{uid:string;path:string;method:string;body:any}[]=[];
  let failDrafts=0,failSignIn=false;
  function person(uid:string,email:string,name:string):Person{
    return {uid,email,name,password:'Password123!',profile:{initial_opinion:initial},reflections:new Map()};
  }
  people.set('alice@example.test',person('alice','alice@example.test','Alice'));
  people.set('bob@example.test',person('bob','bob@example.test','Bob'));
  const alice=people.get('alice@example.test')!;
  alice.reflections.set(savedId,{reflection_id:savedId,initial_opinion:initial,current_view:'Coverage matters too.',analysis:reflection,feedback:{},saved_at:'2026-12-06T00:00:00Z'});
  function token(user:Person){
    const now=Math.floor(Date.now()/1000);
    return [Buffer.from(JSON.stringify({alg:'RS256',typ:'JWT'})).toString('base64url'),Buffer.from(JSON.stringify({iss:'https://securetoken.google.com/demo-review',aud:'demo-review',auth_time:now,user_id:user.uid,sub:user.uid,iat:now,exp:now+3600,email:user.email,firebase:{identities:{email:[user.email]},sign_in_provider:'password'}})).toString('base64url'),'test-signature'].join('.');
  }
  const fromToken=(value:string)=>{try{const uid=JSON.parse(Buffer.from(value.split('.')[1],'base64url').toString()).sub;return [...people.values()].find(user=>user.uid===uid);}catch{return undefined;}};
  async function attach(page:Page){
    await page.route('https://identitytoolkit.googleapis.com/**',async route=>{
      const body=route.request().postDataJSON(),url=route.request().url();
      const reply=(data:unknown,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
      const error=(message:string)=>reply({error:{code:400,message,errors:[{message,domain:'global',reason:'invalid'}]}},400);
      if(url.includes('accounts:signUp')){
        if(people.has(body.email))return error('EMAIL_EXISTS');
        const user=person('new-'+people.size,body.email,'');user.password=body.password;people.set(user.email,user);
        return reply({idToken:token(user),refreshToken:user.uid,expiresIn:'3600',localId:user.uid,email:user.email});
      }
      if(url.includes('accounts:signInWithPassword')){
        if(failSignIn){failSignIn=false;return route.abort('internetdisconnected');}
        const user=people.get(body.email);if(!user||user.password!==body.password)return error('INVALID_LOGIN_CREDENTIALS');
        return reply({idToken:token(user),refreshToken:user.uid,expiresIn:'3600',localId:user.uid,email:user.email,registered:true,displayName:user.name});
      }
      if(url.includes('accounts:sendOobCode'))return reply({email:body.email});
      const user=fromToken(body.idToken);if(!user)return error('INVALID_ID_TOKEN');
      if(url.includes('accounts:update')){user.name=body.displayName;return reply({localId:user.uid,email:user.email,displayName:user.name});}
      return reply({users:[{localId:user.uid,email:user.email,displayName:user.name,emailVerified:false,passwordHash:'test',providerUserInfo:[{providerId:'password',rawId:user.email,email:user.email,displayName:user.name}],createdAt:'1700000000000',lastLoginAt:'1700000000000'}]});
    });
    await page.route('https://securetoken.googleapis.com/**',async route=>{
      const form=new URLSearchParams(route.request().postData()||'');
      const user=[...people.values()].find(user=>user.uid===form.get('refresh_token'))!;
      await route.fulfill({contentType:'application/json',body:JSON.stringify({access_token:token(user),expires_in:'3600',refresh_token:user.uid,token_type:'Bearer',id_token:token(user),user_id:user.uid,project_id:'demo-review'})});
    });
    await page.route('**/api/**',async route=>{
      const request=route.request(),path=new URL(request.url()).pathname,method=request.method();
      const user=fromToken((request.headers().authorization||'').replace('Bearer ',''));
      const body=method==='GET'?undefined:request.postDataJSON();
      const reply=(data:unknown,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
      if(path==='/api/session')return reply({account_storage:true,project_id:'demo-review'});
      if(!user)return reply({error:'Sign in to continue.'},401);
      calls.push({uid:user.uid,path,method,body});
      const video={analysis_id:analysisId,is_example:false,status:'ready',stage:'ready',title:`${user.name||user.uid}'s video`,video_id:'example',thumbnail_url:'/assets/videothumbnail.png',collected_count:10,agent_count:1,created_at:'2026-12-06',updated_at:'2026-12-06',detail:'Ready'};
      if(path==='/api/analyses')return reply({can_analyze:true,storage:'account',analyses:[video]});
      if(path==='/api/history')return reply({conversations:[{analysis_id:analysisId,room_id:roomId,title:`${user.name}'s conversation`,participants:['g1'],message_count:2,preview:'A saved reply.',updated_at:'2026-12-06',video_title:video.title,video_id:'example'}],reflections:[...user.reflections.values()].map(record=>({...record,analysis_id:analysisId,video_title:video.title,video_id:'example',current_excerpt:record.current_view,initial_excerpt:record.initial_opinion}))});
      if(path==='/api/bootstrap')return reply({fingerprint:'accounts-fixture',video:{video_id:'example',title:video.title,url:'https://youtube.com/watch?v=example'},agents,counts:{collected:10,keep:10,exclude:0,review:0,grouped:10,other:0,likes:2},other_statistics:{comment_count:0,comment_share:0,like_count:0,like_share:0},rooms:[],account_storage:true,is_example:false,profile:user.profile});
      if(path==='/api/profile'){
        if(failDrafts>0){failDrafts--;return reply({error:'Unable to complete the request. Please retry.'},503);}
        Object.assign(user.profile,body);return reply(user.profile);
      }
      if(path.startsWith('/api/reflections/')&&method==='GET')return user.reflections.has(path.split('/').at(-1)!)?reply(user.reflections.get(path.split('/').at(-1)!)):reply({error:'Reflection not found.'},404);
      if(path==='/api/reflections'&&method==='POST'){
        const id=body.reflection_id||'saved-'+'e'.repeat(32),saved_at=new Date().toISOString();user.reflections.set(id,{...body,reflection_id:id,saved_at});return reply({reflection_id:id,saved_at},201);
      }
      if(path==='/api/reflect')return reply({job_id:'reflect',status:'completed',result:reflection});
      if(path==='/api/alignment')return reply({job_id:'alignment',status:'completed',result:{agents:[{agent_id:'g1',score:70,novelty:60,reason:'Shared concern.',new_point:'Consider coverage.'}]}});
      if(path==='/api/rooms')return reply([]);
      return reply({error:'Unmocked endpoint'},404);
    });
  }
  return {attach,people,calls,get failDrafts(){return failDrafts;},set failDrafts(value:number){failDrafts=value;},set failSignIn(value:boolean){failSignIn=value;}};
}
async function openMyPage(page:Page){await page.getByRole('button',{name:'My account',exact:true}).click();await page.getByRole('button',{name:'My page',exact:true}).click();await expect(page.getByRole('heading',{name:'My page',exact:true})).toBeVisible();}
async function signIn(page:Page,email='alice@example.test'){
  await page.getByRole('tab',{name:'Sign in',exact:true}).click();
  await page.getByLabel('Email',{exact:true}).fill(email);await page.getByLabel('Password',{exact:true}).fill('Password123!');
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await expect(page.getByRole('textbox',{name:'YouTube video link',exact:true})).toBeVisible();
  await openMyPage(page);
}
async function signOut(page:Page){await page.getByRole('button',{name:'My account',exact:true}).click();await page.getByRole('button',{name:'Sign out',exact:true}).click();await expect(page.getByRole('tab',{name:'Create account',exact:true})).toBeVisible();}

test('registration validates confirmation, signs in and survives reload',async({page})=>{
  const f=fixture();await f.attach(page);await page.goto('/');
  await expect(page.getByRole('heading',{name:'Start your own journey'})).toBeVisible();expect(f.calls).toHaveLength(0);
  await page.getByLabel('Name',{exact:true}).fill('New reader');await page.getByLabel('Email',{exact:true}).fill('new@example.test');
  await page.getByLabel('Password',{exact:true}).fill('Password123!');await page.getByLabel('Confirm password',{exact:true}).fill('Different123!');
  await page.getByRole('button',{name:'Create account',exact:true}).click();await expect(page.getByRole('alert')).toContainText('do not match');
  await page.getByLabel('Confirm password',{exact:true}).fill('Password123!');await page.getByRole('button',{name:'Create account',exact:true}).click();
  await expect(page.getByRole('textbox',{name:'YouTube video link',exact:true})).toBeVisible();
  await expect(page.getByRole('heading',{name:'My page',exact:true})).toHaveCount(0);
  expect(f.calls.some(call=>call.path==='/api/history')).toBe(false);
  await openMyPage(page);
  await page.reload();await expect(page.getByRole('heading',{name:'My page',exact:true})).toBeVisible();
  await page.screenshot({path:'../screenshots/personal-library-desktop.png'});
});

test('sign-out and another account do not reveal the previous account records',async({page})=>{
  const f=fixture();await f.attach(page);await page.goto('/');await signIn(page);
  await expect(page.getByRole('heading',{name:"Alice's video",exact:true})).toBeVisible();
  await page.getByRole('tab',{name:/Reflections/}).click();await expect(page.getByRole('button',{name:/Read reflection/})).toHaveCount(1);
  await signOut(page);await signIn(page,'bob@example.test');
  await expect(page.getByRole('heading',{name:"Bob's video",exact:true})).toBeVisible();await expect(page.getByText("Alice's video",{exact:true})).toHaveCount(0);
  await page.getByRole('tab',{name:/Reflections/}).click();await expect(page.getByRole('button',{name:/Read reflection/})).toHaveCount(0);
});

test('profile opens My page from a workspace and home stays focused on videos',async({page})=>{
  const f=fixture();await f.attach(page);await page.goto('/');await signIn(page);
  await page.getByRole('button',{name:'Open analysis →',exact:true}).click();
  await page.getByRole('button',{name:'Reflect',exact:true}).click();
  await page.getByRole('textbox',{name:'Your current view',exact:true}).fill('Keep my draft when I open My page.');
  await openMyPage(page);
  await expect.poll(()=>f.people.get('alice@example.test')!.profile.reflection_draft?.current).toBe('Keep my draft when I open My page.');
  await expect(page.getByRole('textbox',{name:'YouTube video link',exact:true})).toHaveCount(0);
  await expect(page.getByRole('tab',{name:/My videos/})).toBeVisible();
  await page.getByRole('button',{name:'Back to home',exact:false}).click();
  await expect(page.getByRole('textbox',{name:'YouTube video link',exact:true})).toBeVisible();
  await expect(page.getByRole('tab',{name:/My videos/})).toHaveCount(0);
  await signOut(page);
});

test('My page remains reachable through the circular profile on a phone',async({page})=>{
  const f=fixture();await f.attach(page);await page.setViewportSize({width:390,height:844});await page.goto('/');await signIn(page);
  await page.getByRole('combobox',{name:'Language',exact:true}).selectOption('ko');
  await expect(page.getByRole('heading',{name:'마이페이지',exact:true})).toBeVisible();
  await expect(page.getByRole('tab',{name:/내 영상/})).toBeVisible();
  await expect(page.getByRole('button',{name:'내 계정',exact:true}).locator('span')).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
  await page.screenshot({path:'../screenshots/my-page-korean-mobile.png'});
  await page.getByRole('button',{name:'홈으로 돌아가기',exact:false}).click();
  await expect(page.getByRole('textbox',{name:'유튜브 영상 링크',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'내 계정',exact:true}).click();
  await page.getByRole('button',{name:'마이페이지',exact:true}).click();
  await expect(page.getByRole('heading',{name:'마이페이지',exact:true})).toBeVisible();
});

test('account drafts restore in another browser and flush before sign-out',async({page,browser})=>{
  const f=fixture();await f.attach(page);await page.goto('/');await signIn(page);
  await page.getByRole('button',{name:'Open analysis →',exact:true}).click();await page.getByRole('button',{name:'Reflect',exact:true}).click();
  await page.getByRole('textbox',{name:'Your current view',exact:true}).fill('My last sentence before signing out.');
  await signOut(page);
  expect(f.people.get('alice@example.test')!.profile.reflection_draft.current).toBe('My last sentence before signing out.');
  const context=await browser.newContext(),second=await context.newPage();await f.attach(second);await second.goto('/');await signIn(second);
  await second.getByRole('button',{name:'Open analysis →',exact:true}).click();await second.getByRole('button',{name:'Reflect',exact:true}).click();
  await expect(second.getByRole('textbox',{name:'Your current view',exact:true})).toHaveValue('My last sentence before signing out.');
  await context.close();
});

test('saved reflections reopen and save changes without duplicate records',async({page})=>{
  const f=fixture();await f.attach(page);await page.goto('/');await signIn(page);await page.getByRole('tab',{name:/Reflections/}).click();
  await page.getByRole('button',{name:/Read reflection/}).click();await expect(page.getByRole('heading',{name:'Consider coverage',exact:true})).toBeVisible();
  await expect(page.locator('.initial-view p')).toHaveText(initial);await expect(page.locator('.current-view p')).toHaveText('Coverage matters too.');
  await page.getByRole('button',{name:'✓ Saved · Save again',exact:true}).click();
  await expect.poll(()=>f.calls.filter(call=>call.path==='/api/reflections'&&call.method==='POST').length).toBe(1);
  expect(f.people.get('alice@example.test')!.reflections.size).toBe(1);
  expect(f.calls.find(call=>call.path==='/api/reflections'&&call.method==='POST')?.body.reflection_id).toBe(savedId);
});

test('a failed draft sync can be retried without losing the page or draft',async({page})=>{
  const f=fixture();await f.attach(page);await page.goto('/');await signIn(page);await page.getByRole('button',{name:'Open analysis →',exact:true}).click();await page.getByRole('button',{name:'Reflect',exact:true}).click();
  f.failDrafts=1;await page.getByRole('textbox',{name:'Your current view',exact:true}).fill('A draft that must survive a network error.');
  await expect(page.getByRole('status').filter({hasText:'could not sync'})).toBeVisible();
  await expect(page.getByRole('textbox',{name:'Your current view',exact:true})).toHaveValue('A draft that must survive a network error.');
  await page.getByRole('button',{name:'Try again',exact:true}).click();
  await expect.poll(()=>f.people.get('alice@example.test')!.profile.reflection_draft.current).toBe('A draft that must survive a network error.');
  await expect(page.locator('.draft-status')).toHaveCount(0);
});

test('Korean account entry is usable on a phone',async({page})=>{
  const f=fixture();await f.attach(page);await page.setViewportSize({width:390,height:844});await page.goto('/?lang=ko');
  await expect(page.getByRole('heading',{name:'나만의 여정을 시작하세요'})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
  await page.screenshot({path:'../screenshots/signup-korean-mobile.png'});
  await page.getByRole('tab',{name:'로그인',exact:true}).click();
  await page.getByRole('button',{name:'비밀번호를 잊으셨나요?'}).click();
  await expect(page.getByRole('heading',{name:'비밀번호 재설정',exact:true})).toBeVisible();
});

test('an account server mismatch shows recovery instead of exposing local records',async({page})=>{
  const f=fixture();await f.attach(page);
  await page.route('**/api/session',route=>route.fulfill({contentType:'application/json',body:JSON.stringify({account_storage:false,project_id:''})}));
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('temporarily unavailable');
  await expect(page.getByRole('button',{name:'Try again',exact:true})).toBeVisible();
  await expect(page.getByRole('heading',{name:'My page',exact:true})).toHaveCount(0);
  expect(f.calls).toHaveLength(0);
});

test('signing out during an outage can retain a local draft without trapping the user',async({page})=>{
  const f=fixture();f.people.get('alice@example.test')!.profile.reflection_draft={current:'An older cloud draft.'};
  await f.attach(page);await page.goto('/');await signIn(page);
  await page.getByRole('button',{name:'Open analysis →',exact:true}).click();await page.getByRole('button',{name:'Reflect',exact:true}).click();
  f.failDrafts=10;
  await page.getByRole('textbox',{name:'Your current view',exact:true}).fill('Keep this draft even while offline.');
  await page.getByRole('button',{name:'My account',exact:true}).click();await page.getByRole('button',{name:'Sign out',exact:true}).click();
  await expect(page.getByRole('alert')).toContainText('could not be saved');
  await page.getByRole('button',{name:'Sign out and keep the draft on this device',exact:true}).click();
  await expect(page.getByRole('tab',{name:'Create account',exact:true})).toBeVisible();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('review:alice:accounts-fixture:reflection')||'{}').current)).toBe('Keep this draft even while offline.');
  f.failDrafts=0;await signIn(page);
  await page.getByRole('button',{name:'Open analysis →',exact:true}).click();await page.getByRole('button',{name:'Reflect',exact:true}).click();
  await expect(page.getByRole('textbox',{name:'Your current view',exact:true})).toHaveValue('Keep this draft even while offline.');
  await expect.poll(()=>f.people.get('alice@example.test')!.profile.reflection_draft.current).toBe('Keep this draft even while offline.');
  await expect(page.locator('.draft-status')).toHaveCount(0);
});

test('fresh sign-in opens the service home even when the login URL has My page',async({page})=>{
  const f=fixture();await f.attach(page);await page.goto('/#mypage');
  await page.getByRole('tab',{name:'Sign in',exact:true}).click();
  await page.getByLabel('Email',{exact:true}).fill('alice@example.test');await page.getByLabel('Password',{exact:true}).fill('Password123!');
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await expect(page.getByRole('textbox',{name:'YouTube video link',exact:true})).toBeVisible();
  await expect(page.getByRole('heading',{name:'My library',exact:true})).toHaveCount(0);
  await expect(page.getByRole('heading',{name:'My page',exact:true})).toHaveCount(0);
  expect(f.calls.some(call=>call.path==='/api/history')).toBe(false);
  await expect(page).toHaveURL(/\/$/);
  await openMyPage(page);await expect(page.getByRole('tab',{name:/Reflections/})).toBeVisible();
});

test('personal reflection keeps full original wording and saves without interpretation controls',async({page})=>{
  const f=fixture();await f.attach(page);await page.goto('/');await signIn(page);
  await page.getByRole('button',{name:'Open analysis →',exact:true}).click();await page.getByRole('button',{name:'Reflect',exact:true}).click();
  const current='Coverage matters too.\n\nI still want a full day off, with a plan that is fair to everyone.';
  await page.getByRole('textbox',{name:'Your current view',exact:true}).fill(current);
  await page.getByRole('button',{name:'Review what changed'}).click();
  await expect(page.locator('.initial-view p')).toHaveText(initial);
  await expect(page.locator('.current-view p')).toHaveText(current);
  await expect(page.getByRole('heading',{name:'Consider coverage',exact:true})).toBeVisible();
  await expect(page.locator('.item-question,.item-actions,.item-edit')).toHaveCount(0);
  await expect(page.locator('.current-view .opinion-highlight')).toHaveCount(1);
  await page.getByRole('button',{name:'✓ Save my reflection',exact:true}).click();
  await expect.poll(()=>f.calls.filter(call=>call.path==='/api/reflections'&&call.method==='POST').length).toBe(1);
  const saved=f.calls.find(call=>call.path==='/api/reflections'&&call.method==='POST')!.body;
  expect(saved.current_view).toBe(current);expect(saved.initial_opinion).toBe(initial);expect(saved.feedback).toEqual({});
  await page.getByRole('button',{name:'✎ Edit my current view',exact:true}).click();
  await expect(page.getByRole('textbox',{name:'Your current view',exact:true})).toHaveValue(current);
});
