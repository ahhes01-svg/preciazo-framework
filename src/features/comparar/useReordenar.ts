'use client';

import { useLayoutEffect, useRef } from 'react';

// Cuando una tienda responde y la lista se reordena, cada tarjeta que ya estaba se desliza a su
// nuevo puesto (240 ms) en lugar de saltar; si el salto es largo, aparece con un fundido breve en
// su lugar. Si una tienda responde a mitad de un deslizamiento, sale desde donde se ve. Solo se
// anima lo que está a la vista (con tope).
// Las animaciones se ven igual para todos, aunque el sistema pida reducir movimiento (decisión del
// dueño, como errores.js del sitio actual).
const TOPE = 24;
type Anim = Animation & { _desliza?: boolean };

export function useReordenar(clave: unknown) {
  const antes = useRef(new Map<string, { x: number; y: number }>());
  const anims = useRef(new Map<string, Anim>());
  useLayoutEffect(() => {
    const cards = [...document.querySelectorAll<HTMLElement>('.pz-res[data-id]')];
    const vh = window.innerHeight;
    const nuevas = new Map<string, { x: number; y: number }>();
    let movidas = 0;
    for (const c of cards) {
      const id = c.dataset.id!;
      const a = anims.current.get(id);
      let off = { x: 0, y: 0 };
      if (a && a.playState === 'running' && a._desliza) {
        const t = (getComputedStyle(c).translate || '').split(' ');
        off = { x: parseFloat(t[0]) || 0, y: parseFloat(t[1]) || 0 };
      }
      a?.cancel();
      anims.current.delete(id);
      const r = c.getBoundingClientRect();
      const ahora = { x: r.left + window.scrollX, y: r.top + window.scrollY };
      nuevas.set(id, ahora);
      const prev = antes.current.get(id);
      if (!prev || !c.animate) continue;   // tarjeta nueva: la anima su entrada en CSS
      const dx = prev.x + off.x - ahora.x, dy = prev.y + off.y - ahora.y;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
      const visible = (r.bottom > -200 && r.top < vh + 200) || (r.top + dy > -200 && r.top + dy < vh + 200);
      if (!visible || movidas >= TOPE) continue;
      movidas++;
      if (Math.abs(dy) > 320 || Math.abs(dx) > 640) {
        anims.current.set(id, c.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 160, easing: 'ease-out' }));
      } else {
        const an: Anim = c.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0px 0px' }], { duration: 240, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
        an._desliza = true;
        anims.current.set(id, an);
      }
    }
    antes.current = nuevas;
  }, [clave]);
}
