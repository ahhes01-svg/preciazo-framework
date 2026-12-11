'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { VerificacionSchema, type Cupon } from '@/lib/api';
import { Icono, ICONOS } from '@/components/marco/iconos';
import { useSesion } from '@/features/cuenta/Sesion';
import { TIPOS, fechaCupon, fechaHora, opcionesTienda, opcionesTipo } from './formato';
import './cupones.css';

// Íconos propios de esta sección (Lucide).
const I = {
  usuario: 'M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2|M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  ayuda: 'M12 12m-10 0a10 10 0 1 0 20 0a10 10 0 1 0 -20 0|M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3|M12 17h.01',
  copiar: 'M10 8h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2Z|M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2',
  sello: 'M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z|m9 12 2 2 4-4',
  girando: 'M21 12a9 9 0 1 1-6.219-8.56',
};
const CLASE: Record<Cupon['kind'], { icono: string; clase: string }> = {
  coupon: { icono: ICONOS.cupon, clase: 'is-todos' },
  card: { icono: ICONOS.tarjeta, clase: 'is-tarjeta' },
  personal: { icono: I.usuario, clase: 'is-personal' },
};
const ESTADOS: Record<string, { texto: string; icono: string; clase: string }> = {
  confirmed: { texto: 'Vigente', icono: ICONOS.check, clase: 'is-vigente' },
  not_found: { texto: 'Vigencia no confirmada', icono: ICONOS.alerta, clase: 'is-dudoso' },
  unavailable: { texto: 'Fuente no disponible', icono: I.ayuda, clase: 'is-sin-fuente' },
};

// Mismo comportamiento que la sección del sitio actual: al abrirla (y con «Actualizar») se
// comprueba cada cupón en su fuente (/api/coupons); mientras tanto dice «Verificando…».
export function Cupones({ cupones }: { cupones: Cupon[] }) {
  const { avisar } = useSesion();
  const [tienda, setTienda] = useState('');
  const [tipo, setTipo] = useState('');
  const [verificando, setVerificando] = useState(true);
  const [estados, setEstados] = useState<Record<string, string>>({});
  const [comprobado, setComprobado] = useState<string | null>(null);
  const tiendas = useMemo(() => opcionesTienda(cupones), [cupones]);
  const tipos = useMemo(() => opcionesTipo(cupones), [cupones]);
  const visibles = cupones.filter((c) => (!tienda || c.store === tienda) && (!tipo || c.kind === tipo));

  const verificar = useCallback(async () => {
    setVerificando(true);
    try {
      const r = await fetch('/api/coupons', { cache: 'no-store' });
      const d = VerificacionSchema.parse(await r.json());
      if (!r.ok) throw new Error('No se pudo verificar.');
      setEstados(Object.fromEntries(d.verifications.map((v) => [v.id, v.status])));
      setComprobado(d.checkedAt ?? new Date().toISOString());
    } catch {
      setEstados(Object.fromEntries(cupones.map((c) => [c.id, 'unavailable'])));
      setComprobado(new Date().toISOString());
    } finally {
      setVerificando(false);
    }
  }, [cupones]);
  useEffect(() => { void verificar(); }, [verificar]);

  const copiar = async (codigo: string) => {
    try { await navigator.clipboard.writeText(codigo); avisar(`Cupón ${codigo} copiado.`); }
    catch { avisar('No se pudo copiar. Selecciona el código manualmente.'); }
  };

  return (
    <section className="pz-cup">
      <div className="pz-cup-cab">
        <div>
          <h1 className="titulo">Cupones y beneficios</h1>
          <p className="sub">Códigos publicados por las tiendas y los bancos en sus términos oficiales. Revisa las condiciones antes de pagar.</p>
        </div>
        <button type="button" className="pz-cup-actualizar" onClick={() => void verificar()} disabled={verificando}>
          <span className={verificando ? 'pz-cup-gira' : undefined}><Icono d={verificando ? I.girando : ICONOS.recargar} size={16} /></span> Actualizar
        </button>
      </div>

      <div className="pz-cup-aviso" role="note">
        <span className="pz-cup-aviso-icono"><Icono d={I.sello} size={20} /></span>
        <div>
          <p className="pz-cup-aviso-t">Verifica el beneficio antes de pagar</p>
          <p className="pz-cup-aviso-p">«Vigente» significa que la tienda o el banco lo publica para estas fechas; puede agotarse antes y no garantiza que tu cuenta o producto califique.</p>
          {comprobado ? <p className="pz-cup-aviso-f">Última comprobación: {fechaHora(comprobado)}</p> : null}
        </div>
      </div>

      <div className="pz-cup-filtros">
        <label className="pz-cup-campo">
          <span>Tienda</span>
          <select value={tienda} onChange={(e) => setTienda(e.target.value)}>
            <option value="">Todas las tiendas</option>
            {tiendas.map((t) => <option key={t.tienda} value={t.tienda}>{t.tienda} ({t.cantidad})</option>)}
          </select>
        </label>
        <label className="pz-cup-campo">
          <span>Tipo de beneficio</span>
          <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
            <option value="">Todos los tipos</option>
            {tipos.map((t) => <option key={t.tipo} value={t.tipo}>{t.etiqueta} ({t.cantidad})</option>)}
          </select>
        </label>
      </div>

      {visibles.length ? (
        <ul className="pz-cup-grilla">
          {visibles.map((c) => {
            const k = CLASE[c.kind];
            const e = ESTADOS[estados[c.id] ?? 'unavailable'] ?? ESTADOS.unavailable;
            const fecha = c.validUntil || c.verifiedAt;
            return (
              <li key={c.id} className="pz-cup-tarjeta">
                <div className="pz-cup-etiquetas">
                  <span className="pz-cup-tienda">{c.store}</span>
                  <div className="pz-cup-estados">
                    <span className={`pz-cup-b ${k.clase}`}><Icono d={k.icono} size={14} />{TIPOS[c.kind].corto}</span>
                    <span className={`pz-cup-b ${e.clase}`}><span className={verificando ? 'pz-cup-late' : undefined}><Icono d={e.icono} size={14} /></span>{verificando ? 'Verificando…' : e.texto}</span>
                  </div>
                </div>
                <p className="pz-cup-beneficio">{c.benefit}</p>
                <h2 className="pz-cup-titulo">{c.title}</h2>
                <p className="pz-cup-desc">{c.description}</p>
                {c.code ? (
                  <div className="pz-cup-codigo">
                    <div>
                      <p>Código</p>
                      <code>{c.code}</code>
                    </div>
                    <button type="button" onClick={() => void copiar(c.code!)} aria-label={`Copiar cupón ${c.code}`}><Icono d={I.copiar} size={16} /> Copiar</button>
                  </div>
                ) : null}
                <p className="pz-cup-cond">{c.conditions}</p>
                <div className="pz-cup-pie">
                  <p>{fecha ? `${c.validUntil ? 'Vence: ' : 'Verificado: '}${fechaCupon(fecha)}` : ''}</p>
                  <a href={c.sourceUrl} target="_blank" rel="noreferrer">Ver fuente <Icono d={ICONOS.externo} size={14} /></a>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="pz-cup-vacio">
          <p className="pz-cup-vacio-t">No hay beneficios con estos filtros</p>
          <p>Cambia la tienda o el tipo de beneficio para ver otras opciones verificadas.</p>
        </div>
      )}
    </section>
  );
}
