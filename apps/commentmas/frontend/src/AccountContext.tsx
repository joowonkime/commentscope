import {createContext,useContext} from 'react';
import type {User} from 'firebase/auth';

export const AccountContext=createContext<{user:User;logout:(withoutSync?:boolean)=>Promise<void>}|null>(null);
export const useAccount=()=>useContext(AccountContext);
