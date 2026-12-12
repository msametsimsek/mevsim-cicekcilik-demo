import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowUpRight,X} from 'lucide-react';
import {useDemo} from '../demo/store';
import type {Campaign} from '../demo/types';
export function AnnouncementBar(){
 const {announcements}=useDemo();
 const active=announcements.filter(a=>a.active&&a.text.trim());
 const groupRef=useRef<HTMLDivElement>(null);
 const [duration,setDuration]=useState(30);
 const repetitions=active.length===1?3:active.length===2?2:1;
 useEffect(()=>{
  const group=groupRef.current;
  if(!group)return;
  const measure=()=>{const width=group.getBoundingClientRect().width;if(width>0)setDuration(width/65);};
  measure();
  const observer=new ResizeObserver(measure);
  observer.observe(group);
  return()=>observer.disconnect();
 },[active.length]);
 if(!active.length)return null;
 return <div className="announcement announcement-managed">
  <div className="announcement-readable">{active.map(a=><span key={a.id}>{a.text}</span>)}</div>
  <div className="announcement-track" aria-hidden="true" style={{animationDuration:`${duration}s`}}>
   {[0,1].map(copy=><div className="announcement-group" key={copy} ref={copy===0?groupRef:undefined}>
    {Array.from({length:repetitions},(_,repeat)=>active.map(a=><span className="announcement-item" key={`${repeat}-${a.id}`}>{a.text}</span>))}
   </div>)}
  </div>
 </div>;
}
const seen=new Set<string>();
function popupSeen(key:string){try{return seen.has(key)||sessionStorage.getItem(key)==='1';}catch{return seen.has(key);}}
function markPopup(key:string){seen.add(key);try{sessionStorage.setItem(key,'1');}catch{/* session storage unavailable */}}
function CampaignPopup({campaign}:{campaign:Campaign}){
 const key=`florea-popup-${campaign.id}-${campaign.revision}`;const dialog=useRef<HTMLDialogElement>(null);const [dismissed,setDismissed]=useState(()=>popupSeen(key));
 useEffect(()=>{const el=dialog.current;if(!dismissed&&el&&!el.open)el.showModal();return()=>{if(el?.open)el.close();};},[dismissed]);
 function dismiss(){markPopup(key);setDismissed(true);}
 if(dismissed)return null;
 return <dialog ref={dialog} className="store-campaign-popup" aria-labelledby="campaign-title" onCancel={e=>{e.preventDefault();dismiss();}} onClick={e=>{if(e.target===e.currentTarget)dismiss();}}><div className="store-campaign-body"><button type="button" className="store-campaign-close" aria-label="Kampanyayı kapat" onClick={dismiss}><X size={21}/></button><p className="eyebrow">MEVSİM ÇİÇEK · KAMPANYA</p><h2 id="campaign-title">{campaign.title}</h2><p>{campaign.text}</p>{campaign.href&&<Link className="btn btn-brand" to={campaign.href} onClick={dismiss}>{campaign.buttonText}<ArrowUpRight size={16}/></Link>}</div></dialog>;
}
export function HomeCampaigns(){const {campaigns}=useDemo();const active=campaigns.filter(c=>c.active),popup=active.find(c=>c.placement==='popup');return <>{active.filter(c=>c.placement==='banner').map(c=><section key={c.id} className="wrap campaign-strip"><div><p className="eyebrow">DUYURU</p><strong>{c.title}</strong><p>{c.text}</p></div>{c.href&&<Link className="btn btn-outline" to={c.href}>{c.buttonText}<ArrowUpRight size={16}/></Link>}</section>)}{popup&&<CampaignPopup key={`${popup.id}-${popup.revision}`} campaign={popup}/>}</>;}
