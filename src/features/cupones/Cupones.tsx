'use client';

import { useMemo, useState } from 'react';
import type { Cupon } from '@/lib/api';
import { TIPOS, fechaCorta, opcionesTienda, opcionesTipo } from './formato';
import styles from './cupones.module.css';

export function Cupones({ cupones, actualizado }: { cupones: Cupon[]; actualizado: string }) {
  const [tienda, setTienda] = useState('');
  const [tipo, setTipo] = useState('');
  const tiendas = useMemo(() => opcionesTienda(cupones), [cupones]);
  const tipos = useMemo(() => opcionesTipo(cupones), [cupones]);
  const visibles = cupones.filter((c) => (!tienda || c.store === tienda) && (!tipo || c.kind === tipo));

  return (
    <>
      <div className={styles.aviso} role="note">
        <strong>Verifica el beneficio antes de pagar</strong>
        <p>«Vigente» significa que la tienda o el banco lo publica para estas fechas; puede agotarse antes y no garantiza que tu cuenta o producto califique.</p>
        <p className={styles.fecha}>Última comprobación: {fechaCorta(actualizado)}</p>
      </div>

      <div className={styles.filtros}>
        <label>
          <span>Tienda</span>
          <select value={tienda} onChange={(e) => setTienda(e.target.value)}>
            <option value="">Todas las tiendas ({cupones.length})</option>
            {tiendas.map((t) => <option key={t.tienda} value={t.tienda}>{t.tienda} ({t.cantidad})</option>)}
          </select>
        </label>
        <label>
          <span>Tipo de beneficio</span>
          <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
            <option value="">Todos los tipos</option>
            {tipos.map((t) => <option key={t.tipo} value={t.tipo}>{t.etiqueta} ({t.cantidad})</option>)}
          </select>
        </label>
      </div>

      <p className={styles.cuenta} aria-live="polite">{visibles.length} {visibles.length === 1 ? 'beneficio' : 'beneficios'}</p>
      {visibles.length ? (
        <ul className={styles.grilla}>
          {visibles.map((c) => <Tarjeta key={c.id} c={c} />)}
        </ul>
      ) : (
        <p className={styles.vacio}>No hay beneficios con estos filtros. <button type="button" onClick={() => { setTienda(''); setTipo(''); }}>Quitar filtros</button></p>
      )}
    </>
  );
}

function Tarjeta({ c }: { c: Cupon }) {
  const [copiado, setCopiado] = useState(false);
  const copiar = async () => {
    if (!c.code) return;
    try {
      await navigator.clipboard.writeText(c.code);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 1800);
    } catch { /* sin permiso del portapapeles: el código sigue a la vista */ }
  };
  return (
    <li className={styles.tarjeta}>
      <div className={styles.etiquetas}>
        <span className={styles.tienda}>{c.store}</span>
        <span className={`${styles.tipo} ${styles[c.kind]}`}>{TIPOS[c.kind].corto}</span>
        <span className={styles.vigente}>Vigente</span>
      </div>
      <p className={styles.beneficio}>{c.benefit}</p>
      <h2 className={styles.titulo}>{c.title}</h2>
      {c.description ? <p className={styles.desc}>{c.description}</p> : null}
      {c.code ? (
        <div className={styles.codigo}>
          <div>
            <span>Código</span>
            <strong>{c.code}</strong>
          </div>
          <button type="button" onClick={copiar} aria-label={`Copiar el código ${c.code}`}>{copiado ? 'Copiado' : 'Copiar'}</button>
        </div>
      ) : null}
      {c.conditions ? <p className={styles.condiciones}>{c.conditions}</p> : null}
      <div className={styles.pie}>
        <span>{c.validUntil ? `Vence: ${fechaCorta(c.validUntil)}` : ''}</span>
        <a href={c.sourceUrl} target="_blank" rel="noopener nofollow">Ver fuente</a>
      </div>
    </li>
  );
}
