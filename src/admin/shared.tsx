import type {ReactNode} from 'react';
export const dates=(s:string)=>new Intl.DateTimeFormat('tr-TR',{dateStyle:'short',timeStyle:'short'}).format(new Date(s));
export const money=(s:string)=>Math.round(Number(s.replace(',','.'))*100);
export const message=(e:unknown)=>e instanceof Error?e.message:'İşlem başarısız.';
export function Head({title,desc,action}:{title:string;desc:string;action?:ReactNode}){return <div className="mvs-admin-head"><div><h1>{title}</h1><p>{desc}</p></div>{action}</div>}
export function Badge({value,children}:{value:string;children:ReactNode}){return <span className={`mvs-admin-badge ad-${value}`}>{children}</span>}
export function Notice({children}:{children:ReactNode}){return <p className="mvs-admin-notice" role="status">{children}</p>}
export function Empty({children}:{children:ReactNode}){return <div className="mvs-admin-empty">{children}</div>}
