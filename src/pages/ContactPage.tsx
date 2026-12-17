import { useState, type FormEvent } from 'react';
import { MapPin, Phone, Mail, Instagram, ArrowUpRight } from 'lucide-react';
import { site } from '../site';
import { useCookieConsent } from '../privacy/CookieConsent';
import { privacyConfig } from '../privacy/config';
import { PrivacyNoticeLink } from '../privacy/PrivacyPages';
import './contact-page.css';

const phoneContacts = [
  { label: 'Mağaza telefonu', number: site.phone },
  { label: 'Cep telefonu', number: site.mobile },
  { label: 'Alternatif telefon', number: site.secondaryMobile },
];

function StoreLocation() {
  const { mapAllowed, openPreferences } = useCookieConsent();
  return (
    <section className="mc-location mc-card" aria-labelledby="mc-location-title">
      {mapAllowed ? <iframe
        title={`${site.name} mağaza konumu`}
        src={site.mapEmbed}
        loading="lazy"
        referrerPolicy="no-referrer"
        allowFullScreen
      /> : <div className="mc-map-placeholder"><MapPin size={32} aria-hidden="true"/><strong>Mağaza konumu</strong><p>{privacyConfig.mapEnabled ? 'Gömülü Google Haritalar içeriğini görüntülemek için harita tercihine izin verin.' : 'Konumu aşağıdaki Google Haritalar bağlantısıyla görüntüleyebilirsiniz.'}</p>{privacyConfig.mapEnabled && <button className="btn btn-outline" type="button" onClick={openPreferences}>Harita tercihleri</button>}</div>}
      <div className="mc-location-body">
        <span className="mc-icon" aria-hidden="true"><MapPin size={20} /></span>
        <div className="mc-location-copy">
          <p className="mc-kicker">MAĞAZAMIZ · ÇORUM MERKEZ</p>
          <h2 id="mc-location-title">{site.name}</h2>
          <p className="mc-address">{site.address}</p>
          <a className="mc-map-link" href={site.maps} target="_blank" rel="noopener noreferrer">
            Google Haritalar’da aç <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}

function ContactDetails() {
  return (
    <section className="mc-details" aria-labelledby="mc-details-title">
      <h2 id="mc-details-title">Bize ulaşın</h2>
      <div className="mc-card mc-phones">
        {phoneContacts.map(({ label, number }) => (
          <a className="mc-contact-link" key={label} href={`tel:${number.replace(/\s/g, '')}`}>
            <span className="mc-icon" aria-hidden="true"><Phone size={18} /></span>
            <span className="mc-contact-copy"><span>{label}</span><strong>{number}</strong></span>
            <ArrowUpRight className="mc-link-arrow" size={16} aria-hidden="true" />
          </a>
        ))}
      </div>
      <div className="mc-social-grid">
        <a className="mc-card mc-social-link" href={`mailto:${site.email}`}>
          <span className="mc-social-top"><span className="mc-icon" aria-hidden="true"><Mail size={18} /></span><ArrowUpRight size={16} aria-hidden="true" /></span>
          <span className="mc-contact-copy"><span>E-posta</span><strong>{site.email}</strong></span>
        </a>
        <a className="mc-card mc-social-link" href={site.instagram} target="_blank" rel="noopener noreferrer">
          <span className="mc-social-top"><span className="mc-icon" aria-hidden="true"><Instagram size={18} /></span><ArrowUpRight size={16} aria-hidden="true" /></span>
          <span className="mc-contact-copy"><span>Instagram</span><strong>@mevsimcicekcorum</strong></span>
        </a>
      </div>
    </section>
  );
}

function ContactForm() {
  const [status, setStatus] = useState('');
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const details = new FormData(e.currentTarget);
    const body = Array.from(details.entries()).map(([key, value]) => key + ': ' + String(value)).join('\n');
    window.location.href = `mailto:${site.email}?subject=${encodeURIComponent('Organizasyon talebi')}&body=${encodeURIComponent(body)}`;
    setStatus('E-posta uygulamanız açılırsa taslağı kontrol edip gönderin.');
  }
  return (
    <section className="mc-card mc-form-card" aria-labelledby="mc-form-title">
      <div className="mc-form-heading">
        <p className="mc-kicker">ORGANİZASYON & ÖZEL GÜNLER</p>
        <h2 id="mc-form-title">Talebinizi iletin</h2>
        <p>Söz, nişan, düğün, açılış ve diğer özel günleriniz için bize ulaşın.</p>
      </div>
      <form className="product-info mc-form" onSubmit={submit}>
        <PrivacyNoticeLink context="contact"/>
        <label>Ad soyad<input name="Ad soyad" maxLength={100} required autoComplete="name" placeholder="Adınız ve soyadınız" /></label>
        <label>Telefon<input name="Telefon" maxLength={30} type="tel" required autoComplete="tel" placeholder="Telefon numaranız" /></label>
        <label>Talep türü<select name="Talep"><option>Söz / Nişan</option><option>Düğün</option><option>Organizasyon</option><option>Açılış</option><option>Diğer</option></select></label>
        <label>Mesaj<textarea name="Mesaj" maxLength={1500} required rows={5} placeholder="Talebinizin detaylarını yazın" /></label>
        <button type="submit" className="btn btn-brand">E-posta taslağı hazırla</button>
        <p className="store-muted">E-posta uygulamanızda taslak açılır; gönderimi siz tamamlayın.</p>
        <p className="mc-form-status" role="status">{status}</p>
      </form>
    </section>
  );
}

export function ContactPage() {
  return (
    <section className="wrap page-intro mc-page">
      <p className="eyebrow">MEVSİM ÇİÇEKÇİLİK · ÇORUM</p>
      <h1>Organizasyon & iletişim</h1>
      <div className="mc-layout">
        <div className="mc-left">
          <StoreLocation />
          <ContactDetails />
        </div>
        <ContactForm />
      </div>
    </section>
  );
}
