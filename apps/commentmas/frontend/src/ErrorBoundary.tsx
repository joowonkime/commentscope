import {Component,type ReactNode} from 'react';
import {t} from './i18n';

export default class ErrorBoundary extends Component<{children:ReactNode},{failed:boolean}>{
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  render(){
    if(this.state.failed)return <main className="session-loading"><div role="alert"><h1>{t('Something interrupted this screen')}</h1><p>{t('Your saved records are still in your account. Reload to continue.')}</p><button className="primary" onClick={()=>location.reload()}>{t('Reload')}</button></div></main>;
    return this.props.children;
  }
}
