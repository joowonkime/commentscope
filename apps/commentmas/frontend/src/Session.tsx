import {t,useLanguage} from './i18n';
import {useEffect, useState} from 'react';
import {auth, firebaseEnabled, firebaseProjectId, startSession} from './firebase';
import {onIdTokenChanged,signOut,type User} from 'firebase/auth';
import {flushPendingSaves,setAccount} from './api';
import {AccountContext} from './AccountContext';
import AuthPage from './AuthPage';
import App from './App';

export default function Session() {
  useLanguage();
  const [ready, setReady] = useState(!firebaseEnabled);
  const [error, setError] = useState('');
  const [user,setUser]=useState<User|null>(null),[busy,setBusy]=useState(false);
  useEffect(() => {
    let active = true;
    let unsubscribe=()=>{};
    const server=firebaseEnabled?fetch('/api/session').then(async response=>{
      if(!response.ok)throw new Error('Account server unavailable');
      const config=await response.json();
      if(!config.account_storage||config.project_id!==firebaseProjectId)throw new Error('Account server mismatch');
    }):Promise.resolve();
    Promise.all([startSession(),server]).then(() => {
      if (!active) return;
      if(!auth){setReady(true);return;}
      unsubscribe=onIdTokenChanged(auth,value=>{
        if(!active)return;
        setAccount(value&&!value.isAnonymous?value:null);setUser(value);setReady(true);setError('');
      },()=>{if(active)setError(t('We could not open your session. Please try again.'));});
    }).catch(() => {if (active) setError(t('Your account workspace is temporarily unavailable. Please reconnect to try again.'));});
    return () => {active = false;unsubscribe();};
  }, []);
  async function logout(withoutSync=false){if(!withoutSync)await flushPendingSaves();if(auth)await signOut(auth);history.replaceState(null,'',location.pathname+location.search);}
  if(ready&&!firebaseEnabled)return <App/>;
  if(ready&&user&&!user.isAnonymous&&!busy)return <AccountContext.Provider value={{user,logout}}><App key={user.uid}/></AccountContext.Provider>;
  if(ready&&!error)return <AuthPage busy={busy} onBusy={setBusy}/>;
  return <main className="session-loading" aria-busy={!error}>
    {error ? <div role="alert"><p>{error}</p><button className="primary" onClick={() => location.reload()}>{t("Try again")}</button></div> : t("Opening Re.View…")}
  </main>;
}
