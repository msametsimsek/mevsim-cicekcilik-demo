import { Link } from 'react-router-dom';
import { Instagram, MapPin, Phone } from 'lucide-react';
import { site } from '../site';
import { useCookieConsent } from '../privacy/CookieConsent';
export function Footer() {
  const { openPreferences } = useCookieConsent();
  return <footer className="store-footer"><div className="wrap footer-grid">
    <div><h2 className="font-display text-3xl">{site.name}</h2><p>{site.tagline}</p><p>{site.founded}’den beri Çorum’da.</p></div>
    <div><h3>Keşfet</h3><Link to="/cicekler">Çiçek koleksiyonu</Link><Link to="/blog">Çiçek rehberi</Link><Link to="/iletisim">Organizasyon & iletişim</Link><Link to="/bilgilendirme">Teslimat ve bilgilendirme</Link><Link to="/kvkk">KVKK aydınlatma metni</Link><Link to="/cerez-politikasi">Çerez politikası</Link><button type="button" className="footer-privacy-button" onClick={openPreferences}>Çerez tercihleri</button></div>
    <div><h3>İletişim</h3><p>{site.address}</p><a className="mevsim-inline-link" href={`tel:${site.phone.replace(/\s/g,'')}`}><Phone size={16}/> {site.phone}</a><a className="mevsim-inline-link" href={site.instagram} target="_blank" rel="noopener noreferrer"><Instagram size={16}/> @mevsimcicekcorum</a><a className="mevsim-inline-link" href={site.maps} target="_blank" rel="noopener noreferrer"><MapPin size={16}/> Google Haritalar</a></div>
  </div><div className="wrap footer-bottom"><span>© {new Date().getFullYear()} {site.name}</span><a href="https://megriva.com" target="_blank" rel="noopener noreferrer">Dijital deneyim <strong>megriva.</strong></a></div></footer>;
}
