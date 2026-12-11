import {useState,type FormEvent} from 'react';
import {createUserWithEmailAndPassword,EmailAuthProvider,linkWithCredential,sendPasswordResetEmail,signInWithEmailAndPassword,updateProfile} from 'firebase/auth';
import {auth} from './firebase';
import {getLanguage,t} from './i18n';
import LanguageSwitcher from './LanguageSwitcher';

export function authMessage(error:unknown){
  const code=(error as {code?:string})?.code;
  const messages:Record<string,string>={
    'auth/email-already-in-use':'An account already exists for this email. Please sign in.',
    'auth/invalid-email':'Enter a valid email address.',
    'auth/weak-password':'Choose a stronger password with at least 8 characters.',
    'auth/password-does-not-meet-requirements':'This password does not meet the account password requirements.',
    'auth/invalid-credential':'The email or password is incorrect.',
    'auth/user-not-found':'The email or password is incorrect.',
    'auth/wrong-password':'The email or password is incorrect.',
    'auth/too-many-requests':'Too many attempts. Please wait a moment and try again.',
    'auth/network-request-failed':'We could not connect. Check your connection and try again.',
    'auth/operation-not-allowed':'Account access is temporarily unavailable. Please try again later.',
    'auth/user-disabled':'This account is unavailable. Please contact the project owner.',
  };
  return t(messages[code??'']??'We could not complete sign-in. Please try again.');
}

export default function AuthPage({busy,onBusy}:{busy:boolean;onBusy:(value:boolean)=>void}){
  const [mode,setMode]=useState<'signup'|'signin'|'reset'>('signup');
  const [name,setName]=useState(''),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[confirmation,setConfirmation]=useState('');
  const [error,setError]=useState(''),[notice,setNotice]=useState('');
  function change(next:typeof mode){setMode(next);setError('');setNotice('');setPassword('');setConfirmation('');}
  async function submit(event:FormEvent){
    event.preventDefault();if(busy||!auth)return;setError('');setNotice('');
    if(mode==='signup'&&password!==confirmation){setError(t('The passwords do not match.'));return;}
    onBusy(true);auth.languageCode=getLanguage();
    try{
      if(mode==='reset'){
        await sendPasswordResetEmail(auth,email.trim());
        setNotice(t('If an account exists for this email, you will receive a password reset link.'));
      }else if(mode==='signup'){
        const credential=EmailAuthProvider.credential(email.trim(),password);
        const result=auth.currentUser?.isAnonymous?await linkWithCredential(auth.currentUser,credential):await createUserWithEmailAndPassword(auth,email.trim(),password);
        // A failed display-name update must not turn a successful registration into a second signup.
        await updateProfile(result.user,{displayName:name.trim()}).catch(()=>{});
      }else await signInWithEmailAndPassword(auth,email.trim(),password);
      // Fresh sign-in starts the service; saved records remain in My page.
      if(mode!=='reset')history.replaceState(null,'',location.pathname+location.search);
    }catch(error){setError(authMessage(error));}finally{onBusy(false);}
  }
  return <div className="auth-page">
    <header className="auth-header"><img src="/assets/logo.png" alt="Re.View" width="107" height="48"/><LanguageSwitcher/></header>
    <main className="auth-layout"><section className="auth-intro"><p className="eyebrow">{t('Your perspectives, all in one place')}</p><h1>{t('Explore a video.')}<br/><em>{t('Keep your journey.')}</em></h1><p>{t('Save the videos you choose, the conversations you have, and the reflections you write in your own account.')}</p><div className="auth-benefits"><span>{t('Your video library')}</span><span>{t('Conversations you can return to')}</span><span>{t('Reflections that stay with you')}</span></div></section>
    <section className="auth-card" aria-labelledby="auth-title">
      {mode!=='reset'&&<div className="auth-tabs" role="tablist" aria-label={t('Account access')}><button role="tab" aria-selected={mode==='signup'} disabled={busy} onClick={()=>change('signup')}>{t('Create account')}</button><button role="tab" aria-selected={mode==='signin'} disabled={busy} onClick={()=>change('signin')}>{t('Sign in')}</button></div>}
      <h2 id="auth-title">{t(mode==='signup'?'Start your own journey':mode==='signin'?'Welcome back':'Reset your password')}</h2>
      <p>{t(mode==='reset'?'Enter your email and we will send a reset link.':'Your records are saved privately to your account.')}</p>
      <form onSubmit={event=>void submit(event)}>
        {mode==='signup'&&<label>{t('Name')}<input name="name" autoComplete="name" value={name} onChange={event=>setName(event.target.value)} maxLength={50} required disabled={busy}/></label>}
        <label>{t('Email')}<input name="email" type="email" autoComplete="email" value={email} onChange={event=>setEmail(event.target.value)} maxLength={254} required disabled={busy}/></label>
        {mode!=='reset'&&<label>{t('Password')}<input name="password" aria-label={t('Password')} aria-describedby={mode==='signup'?'password-help':undefined} type="password" autoComplete={mode==='signup'?'new-password':'current-password'} value={password} onChange={event=>setPassword(event.target.value)} minLength={mode==='signup'?8:undefined} maxLength={128} required disabled={busy}/>{mode==='signup'&&<small id="password-help">{t('Use at least 8 characters.')}</small>}</label>}
        {mode==='signup'&&<label>{t('Confirm password')}<input name="confirm-password" type="password" autoComplete="new-password" value={confirmation} onChange={event=>setConfirmation(event.target.value)} minLength={8} maxLength={128} required disabled={busy}/></label>}
        {error&&<p className="auth-error" role="alert">{error}</p>}{notice&&<p className="auth-notice" role="status">{notice}</p>}
        <button className="primary" type="submit" disabled={busy}>{t(busy?'Please wait…':mode==='signup'?'Create account':mode==='signin'?'Sign in':'Send reset link')}</button>
      </form>
      <button className="text-button auth-reset" disabled={busy} onClick={()=>change(mode==='reset'?'signin':'reset')}>{t(mode==='reset'?'Back to sign in':'Forgot your password?')}</button>
    </section></main>
  </div>;
}
