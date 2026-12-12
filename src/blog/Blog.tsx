import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, BookOpen, Clock, Search, X } from 'lucide-react';
import { asset, site } from '../site';
import { articles, articlePath, blogCategories, readingMinutes, type Article } from './articles';
import './blog.css';

function useBlogTitle(title: string) {
  useEffect(() => { const old = document.title; document.title = `${title} | ${site.name}`; return () => { document.title = old; }; }, [title]);
}
function ArticleMeta({ article }: {article: Article}) {
  return <div className="mbg-meta"><span className="mbg-category">{article.category}</span><span><Clock size={14} aria-hidden="true"/>{readingMinutes(article)} dk okuma</span></div>;
}
function ArticleCard({article}: {article: Article}) {
  return <article className="mbg-card"><Link className="mbg-card-link" to={articlePath(article)}><img src={asset(`images/${article.image}`)} alt={article.imageAlt} loading="lazy" width="960" height="640"/><div className="mbg-card-body"><ArticleMeta article={article}/><h3>{article.title}</h3><p>{article.summary}</p><span className="mbg-read">Yazıyı oku <ArrowUpRight size={16} aria-hidden="true"/></span></div></Link></article>;
}
function ArticleGrid({items}: {items: Article[]}) {return <div className="mbg-grid">{items.map(article => <ArticleCard key={article.slug} article={article}/>)}</div>;}
export function BlogPreview() {
  return <section className="wrap home-section mbg-home" aria-labelledby="mbg-home-heading"><div className="section-head"><div><p className="eyebrow">İLHAM & BİLGİ</p><h2 id="mbg-home-heading">Mevsim Çiçek Rehberi</h2></div><Link to="/blog">Tüm yazılar <ArrowUpRight size={15} aria-hidden="true"/></Link></div><ArticleGrid items={[articles[0],articles[1],articles[4]]}/></section>;
}
const normalize = (s:string) => s.toLocaleLowerCase('tr-TR').trim();
export function BlogPage() {
  useBlogTitle('Çiçek Rehberi');
  const [category,setCategory] = useState('');
  const [query,setQuery] = useState('');
  const visible = articles.filter(a => (!category || a.category===category) && (!query.trim() || normalize([a.title,a.summary,a.category,...a.sections.map(s=>s.heading+' '+s.text)].join(' ')).includes(normalize(query))));
  const showFeatured = !category && !query.trim();
  const featured = articles[0];
  return <section className="wrap mbg-page"><div className="page-intro mbg-intro"><p className="eyebrow">MEVSİM ÇİÇEKÇİLİK · İLHAM & BİLGİ</p><h1>Çiçek rehberi</h1><p>Her çiçeğin bir hikâyesi var. Özel günler, çiçeklerin anlamları, hediye fikirleri ve bakım önerileriyle seçiminize ilham verelim.</p></div>
  {showFeatured && <article className="mbg-featured"><Link to={articlePath(featured)} className="mbg-feature-image"><img src={asset(`images/${featured.image}`)} alt={featured.imageAlt} width="960" height="640"/></Link><div className="mbg-feature-copy"><p className="eyebrow">ÖNE ÇIKAN REHBER</p><ArticleMeta article={featured}/><h2><Link to={articlePath(featured)}>{featured.title}</Link></h2><p>{featured.summary}</p><Link to={articlePath(featured)} className="btn btn-brand">Rehberi keşfet <ArrowUpRight size={17} aria-hidden="true"/></Link></div></article>}
  <div className="mbg-toolbar"><div className="mbg-toolbar-top"><h2>Rehberleri keşfet</h2><label className="mbg-search"><Search size={18} aria-hidden="true"/><input aria-label="Rehberlerde ara" type="search" placeholder="Rehberlerde ara…" value={query} onChange={e=>setQuery(e.target.value)}/>{query && <button type="button" aria-label="Aramayı temizle" onClick={()=>setQuery('')}><X size={17}/></button>}</label></div><div className="mbg-filters" aria-label="Rehber kategorileri">{['',...blogCategories].map(c=><button type="button" key={c} aria-pressed={category===c} onClick={()=>setCategory(c)}>{c||'Tümü'}</button>)}</div><p className="mbg-count" role="status">{visible.length} rehber</p></div>
  {visible.length ? <ArticleGrid items={showFeatured ? visible.slice(1) : visible}/> : <div className="mbg-empty"><BookOpen size={30}/><h2>Aramanıza uygun rehber bulunamadı.</h2><button className="btn btn-outline" onClick={()=>{setCategory('');setQuery('');}}>Filtreleri temizle</button></div>}
  <div className="mbg-shop-cta"><div><p className="eyebrow">İLHAMINIZI ÇİÇEĞE DÖNÜŞTÜRÜN</p><h2>Her duyguya bir çiçek.</h2><p>Mevsim Çiçekçilik koleksiyonunu keşfedin.</p></div><Link className="btn btn-brand" to="/cicekler">Çiçekleri incele <ArrowUpRight size={17}/></Link></div></section>;
}
function ArticleDetail({article}: {article: Article}) {
  useBlogTitle(article.title);
  const related = [...articles.filter(a=>a.slug!==article.slug&&a.category===article.category),...articles.filter(a=>a.slug!==article.slug&&a.category!==article.category)].slice(0,3);
  return <div className="wrap mbg-page mbg-detail"><Link className="mbg-back" to="/blog"><ArrowLeft size={17}/> Tüm rehberler</Link><article className="mbg-article"><header><ArticleMeta article={article}/><h1>{article.title}</h1><p className="mbg-lead">{article.summary}</p></header><img className="mbg-cover" src={asset(`images/${article.image}`)} alt={article.imageAlt} width="960" height="640"/><div className="mbg-prose">{article.sections.map(section=><section key={section.heading}><h2>{section.heading}</h2><p>{section.text}</p></section>)}<aside className="mbg-tip"><strong>Mevsim Rehberi · Küçük bir öneri</strong><p>{article.tip}</p></aside>{article.sources && <section className="mbg-sources"><h2>Bilgi kaynakları</h2>{article.sources.map(s=><a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer">{s.label} <ArrowUpRight size={14}/></a>)}</section>}<Link className="btn btn-brand" to={article.category==='Organizasyon'?'/iletisim':'/cicekler'}>{article.category==='Organizasyon'?'Organizasyon talebi':'Çiçek koleksiyonunu keşfet'} <ArrowUpRight size={17}/></Link></div></article><section className="mbg-related"><div className="section-head"><div><p className="eyebrow">KEŞFETMEYE DEVAM EDİN</p><h2>İlginizi çekebilecek rehberler</h2></div></div><ArticleGrid items={related}/></section></div>;
}
export function BlogArticlePage() {const {slug}=useParams(); const article=articles.find(a=>a.slug===slug); return article ? <ArticleDetail key={article.slug} article={article}/> : <section className="wrap page-intro mbg-page"><h1>Rehber bulunamadı</h1><p>Aradığınız yazı mevcut değil.</p><Link className="mbg-back" to="/blog"><ArrowLeft size={17}/> Tüm rehberlere dön</Link></section>;}
