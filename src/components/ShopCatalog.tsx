import { Link, useSearchParams } from "react-router-dom";
import { asset, site } from "../site";
import { useEffect, useState } from "react";
import { addToCart, format } from "./cart";
import { colors, sizes } from "./catalog";
import { useDemo } from "../demo/store";



export function ShopCatalog() {
  const {products,categories:occasions}=useDemo();
  const bouquets=products.filter(p=>p.active);
  const maxBudget=Math.max(2000,...bouquets.map(p=>Math.ceil(p.prices[0]/100/50)*50));
  const [occasion, setOccasion] = useState("");
  const [color, setColor] = useState("");
  const [budget, setBudget] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [params] = useSearchParams();
  const [order, setOrder] = useState("order");
  const [chosen, setChosen] = useState<Record<string, number>>({});
  const [status, setStatus] = useState("");

  useEffect(() => {
    const wanted = params.get("occasion");
    setOccasion(wanted && occasions.some((o) => o.key === wanted) ? wanted : "");
  }, [params, occasions]);

  const shown = bouquets
    .filter(
      (b) =>
        (!query || `${b.name} ${b.text}`.toLocaleLowerCase("tr").includes(query.toLocaleLowerCase("tr"))) &&
        (!occasion || b.occasions.includes(occasion)) &&
        (!color || b.color === color) &&
        b.prices[0] <= (budget ?? maxBudget) * 100,
    )
    .sort((a, b) =>
      order === "asc"
        ? a.prices[0] - b.prices[0]
        : order === "desc"
          ? b.prices[0] - a.prices[0]
          : 0,
    );

  return (
    <div className="shop wrap">
      <form
        className="shop-filters"
        aria-label="Çiçekleri filtrele"
        onSubmit={(event) => event.preventDefault()}
      >
        <div className="shop-filters__field"><label htmlFor="search">Çiçek ara</label><input id="search" className="search-input" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Örn. gül, lale..."/></div>
        <fieldset className="shop-filters__occasions">
          <legend>Özel gün</legend>
          <div>
            {[{ key: "", label: "Tümü" }, ...occasions].map((o) => (
              <label key={o.key} className="chip">
                <input
                  type="radio"
                  name="occasion"
                  value={o.key}
                  checked={occasion === o.key}
                  onChange={() => setOccasion(o.key)}
                />{" "}
                {o.label}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="shop-filters__row">
          <div className="shop-filters__field">
            <label htmlFor="shop-color">Renk</label>
            <select
              id="shop-color"
              value={color}
              onChange={(event) => setColor(event.target.value)}
            >
              <option value="">Tümü</option>
              {colors.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div className="shop-filters__field">
            <label htmlFor="shop-budget">
              En yüksek bütçe : <output htmlFor="shop-budget">{budget ?? maxBudget} TL</output>
            </label>
            <input
              id="shop-budget"
              type="range"
              min={0}
              max={maxBudget}
              step={50}
              value={Math.min(budget ?? maxBudget,maxBudget)}
              onChange={(event) => setBudget(Number(event.target.value))}
            />
          </div>
          <div className="shop-filters__field">
            <label htmlFor="shop-sort">Sırala</label>
            <select id="shop-sort" value={order} onChange={(event) => setOrder(event.target.value)}>
              <option value="order">Önerilen</option>
              <option value="asc">Artan fiyat</option>
              <option value="desc">Azalan fiyat</option>
            </select>
          </div>
        </div>
        <p className="shop-filters__count" role="status">
          {shown.length === 0
            ? "Ürün bulunamadı"
            : `${shown.length} ürün`}
        </p>
      </form>
      <ul className="shop__grid">
        {shown.map((b) => {
          const size = chosen[b.key] ?? 1;
          return (
            <li key={b.key} id={b.key} className="bouquet">
              <img
                src={asset(b.photo)}
                sizes="(min-width: 1024px) 18rem, (min-width: 640px) 45vw, 100vw"
                alt={b.alt}
                width={960}
                height={640}
                loading="lazy"
                decoding="async"
                className="bouquet__img"
              />
              <div className="bouquet__body">
                <h2 className="bouquet__name"><Link to={`/cicekler/${b.key}`}>{b.name}</Link></h2>
                <p className="bouquet__text">{b.text}</p>
                <fieldset className="bouquet__sizes">
                  <legend className="sr-only">Buket boyutu {b.name}</legend>
                  {sizes.map((label, index) => (
                    <label key={label} className="size">
                      <input
                        type="radio"
                        name={`taille-${b.key}`}
                        checked={size === index}
                        onChange={() => setChosen({ ...chosen, [b.key]: index })}
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </fieldset>
                <div className="bouquet__buy">
                  <p className="bouquet__price">{format(b.prices[size])}</p>
                  {site.features.cart ? <button
                    type="button"
                    className="btn btn-brand"
                    onClick={() => {
                      addToCart({
                        id: JSON.stringify([b.key,size,""]),
                        productKey:b.key, sizeIndex:size, note:"",
                        name: b.name,
                        detail: `Boyut: ${sizes[size]}`,
                        price: b.prices[size],
                      });
                      setStatus(
                        `${b.name} sepete eklendi.`,
                      );
                    }}
                  >
                    Sepete ekle
                  </button> : <Link className="btn btn-brand" to={`/cicekler/${b.key}`}>Ürünü incele</Link>}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {shown.length === 0 && (
        <p className="shop__empty">
          Aramanıza uygun ürün bulunamadı. Filtreleri değiştirerek tekrar deneyin.
        </p>
      )}
      <p className="shop-status" role="status">
        {status}
      </p>
    </div>
  );
}
