import {useEffect,useRef,useState} from 'react';
import {useAccount} from './AccountContext';
import {t} from './i18n';

export default function AccountMenu({onMyPage,onInitial}:{onMyPage?:()=>void;onInitial?:()=>void}){
  const account=useAccount(),[open,setOpen]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const ref=useRef<HTMLDivElement>(null);
  useEffect(()=>{if(!open)return;const close=(event:Event)=>{if(event instanceof KeyboardEvent?event.key==='Escape':!ref.current?.contains(event.target as Node))setOpen(false);};document.addEventListener('mousedown',close);document.addEventListener('keydown',close);return()=>{document.removeEventListener('mousedown',close);document.removeEventListener('keydown',close);};},[open]);
  if(!account)return null;
  const name=account.user.displayName||account.user.email||t('My account');
  async function logout(withoutSync=false){setBusy(true);setError('');try{await account!.logout(withoutSync);}catch{setError(t('Your latest work could not be saved. Please try signing out again.'));}finally{setBusy(false);}}
  return <div className="account-menu" ref={ref}>
    <button className="account-trigger" title={name} aria-label={t('My account')} aria-expanded={open} onClick={()=>setOpen(value=>!value)}><span aria-hidden="true">{name.slice(0,1).toUpperCase()}</span></button>
    {open&&<div className="account-popover"><strong>{name}</strong><p>{account.user.email}</p><button onClick={()=>{setOpen(false);if(onMyPage)onMyPage();else location.hash='mypage';}}>{t('My page')}</button>{onInitial&&<button onClick={()=>{setOpen(false);onInitial();}}>{t('Edit initial view')}</button>}<button disabled={busy} onClick={()=>void logout()}>{t(busy?'Saving before sign-out…':'Sign out')}</button>{error&&<><p role="alert">{error}</p><button disabled={busy} onClick={()=>void logout(true)}>{t('Sign out and keep the draft on this device')}</button></>}</div>}
  </div>;
}
