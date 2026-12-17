import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, X } from 'lucide-react';
import { announcements, campaigns, safeImage } from '../api/storeApi';
import { safeExternalUrl } from '../api/urlSafety';
import { useStoreRequest } from '../api/useStoreRequest';
import type { CampaignDto } from '../api/generated/models';
export function AnnouncementBar() {
  const result = useStoreRequest('announcements', announcements);
  const active = result.data ?? [];
  const groupRef = useRef<HTMLDivElement>(null);
  const [duration, setDuration] = useState(30);
  const repetitions = active.length === 1 ? 3 : active.length === 2 ? 2 : 1;
  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    const measure = () => { const width = group.getBoundingClientRect().width; if (width > 0) setDuration(width / 65); };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(group);
    return () => observer.disconnect();
  }, [active]);
  if (!active.length) return null;
  return <div className="announcement announcement-managed">
    <div className="announcement-readable">{active.map(a => <span key={a.id}>{a.text}</span>)}</div>
    <div className="announcement-track" aria-hidden="true" style={{ animationDuration: `${duration}s` }}>
      {[0, 1].map(copy => <div className="announcement-group" key={copy} ref={copy === 0 ? groupRef : undefined}>{Array.from({ length: repetitions }, (_, repeat) => active.map(a => <span className="announcement-item" key={`${repeat}-${a.id}`}>{a.text}</span>))}</div>)}
    </div>
  </div>;
}
const seen = new Set<string>();
function CampaignLink({ campaign, onClick, className }: { campaign: CampaignDto; onClick?: () => void; className: string }) {
  const href = campaign.buttonUrl?.trim();
  if (!href || !campaign.buttonText?.trim()) return null;
  const content = <>{campaign.buttonText}<ArrowUpRight size={16}/></>;
  if (href.startsWith('/') && !href.startsWith('//') && !href.includes('\\')) return <Link className={className} to={href} onClick={onClick}>{content}</Link>;
  const external = safeExternalUrl(href);
  return external ? <a className={className} href={external} rel="noopener noreferrer" target="_blank" onClick={onClick}>{content}</a> : null;
}
function CampaignPopup({ campaign }: { campaign: CampaignDto }) {
  const key = `${campaign.id}-${campaign.revision}`;
  const dialog = useRef<HTMLDialogElement>(null);
  const [dismissed, setDismissed] = useState(() => seen.has(key));
  const image = safeImage(campaign.imageUrl);
  useEffect(() => { const el = dialog.current; if (!dismissed && el && !el.open) el.showModal(); return () => { if (el?.open) el.close(); }; }, [dismissed]);
  function dismiss() { seen.add(key); setDismissed(true); }
  if (dismissed) return null;
  return <dialog ref={dialog} className="store-campaign-popup" aria-labelledby="campaign-title" onCancel={e => { e.preventDefault(); dismiss(); }} onClick={e => { if (e.target === e.currentTarget) dismiss(); }}>
    <div className="store-campaign-body"><button type="button" className="store-campaign-close" aria-label="Kampanyayı kapat" onClick={dismiss}><X size={21}/></button>
      {image && <img className="store-campaign-image" src={image} alt="" referrerPolicy="no-referrer" onError={e => { e.currentTarget.hidden = true; }}/>}
      <p className="eyebrow">MEVSİM ÇİÇEK · KAMPANYA</p><h2 id="campaign-title">{campaign.title}</h2><p>{campaign.description}</p><CampaignLink campaign={campaign} onClick={dismiss} className="btn btn-brand"/>
    </div>
  </dialog>;
}
export function HomeCampaigns() {
  const banners = useStoreRequest('banners', signal => campaigns('Banner', signal));
  const popups = useStoreRequest('popups', signal => campaigns('Popup', signal));
  const popup = popups.data?.[0];
  return <>{(banners.data ?? []).map(c => <section key={c.id} className="wrap campaign-strip">
    {safeImage(c.imageUrl) && <img className="store-banner-image" src={safeImage(c.imageUrl)} alt="" referrerPolicy="no-referrer" onError={e => { e.currentTarget.hidden = true; }}/>}
    <div><p className="eyebrow">DUYURU</p><strong>{c.title}</strong><p>{c.description}</p></div><CampaignLink campaign={c} className="btn btn-outline"/>
  </section>)}{popup && <CampaignPopup key={`${popup.id}-${popup.revision}`} campaign={popup}/>}</>;
}
