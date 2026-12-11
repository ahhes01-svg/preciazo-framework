'use client';

import { useState } from 'react';
import './logo.css';

// Logo de la tienda (o sus iniciales) y, salvo soloLogo, su nombre y una nota.
const EXT: Record<string, string> = { estilos: 'ico', movistar: 'svg', claro: 'svg' };
export function LogoTienda({ storeId, store, caption, soloLogo }: { storeId: string; store: string; caption?: string; soloLogo?: boolean }) {
  const [error, setError] = useState(false);
  const ini = store.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  const logo = (
    <span className="pz-res-tienda-logo" aria-hidden="true">
      {!error ? <img src={`/store-logos/${storeId}.${EXT[storeId] || 'png'}`} alt="" referrerPolicy="no-referrer" onError={() => setError(true)} /> : <span>{ini}</span>}
    </span>
  );
  if (soloLogo) return logo;
  return (
    <span className="pz-res-tienda">
      {logo}
      <span className="pz-res-tienda-txt"><span className="pz-res-tienda-n">{store}</span>{caption ? <span className="pz-res-tienda-c">{caption}</span> : null}</span>
    </span>
  );
}
