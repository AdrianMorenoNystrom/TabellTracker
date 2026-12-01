import type {Plugin} from 'vite';
export function footballDevelopmentServer(config:{url:string;anonKey:string}):Plugin;
export function serverEnv(root:string,name:string):string|undefined;
export function fileStore(directory:string,options?:{clock?:()=>number}):any;
