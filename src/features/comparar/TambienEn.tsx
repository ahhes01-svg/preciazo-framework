import { Icono, ICONOS } from '@/components/marco/iconos';

// Tiendas que no se pueden consultar automáticamente (bloquean las consultas de programas y su
// robots.txt prohíbe el buscador). No se muestran precios: el botón abre el buscador de la tienda
// con el mismo producto en el navegador de la persona. Su buscador es el de Magento:
// /catalogsearch/result/?q= (a veces lleva a la categoría o a la marca).
const TIENDAS = [
  { nombre: 'Tiendas EFE', url: (q: string) => `https://www.efe.com.pe/catalogsearch/result/?q=${encodeURIComponent(q)}` },
  { nombre: 'La Curacao', url: (q: string) => `https://www.lacuracao.pe/catalogsearch/result/?q=${encodeURIComponent(q)}` },
];

export function TambienEn({ q }: { q: string }) {
  return (
    <aside className="pz-tambien" aria-labelledby="pz-tambien-t">
      <div>
        <h3 id="pz-tambien-t" className="pz-tambien-t">Búscalo también en</h3>
        <p className="pz-tambien-p">Aún no comparamos sus precios. Te llevamos a su buscador con «{q}».</p>
      </div>
      <div className="pz-tambien-btns">
        {TIENDAS.map((t) => (
          <a key={t.nombre} className="pz-tambien-btn" href={t.url(q)} target="_blank" rel="noopener noreferrer nofollow">
            {t.nombre}<Icono d={ICONOS.externo} size={14} /><span className="pz-sr"> (se abre en otra pestaña)</span>
          </a>
        ))}
      </div>
    </aside>
  );
}
