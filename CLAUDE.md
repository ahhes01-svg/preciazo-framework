# Instrucciones del proyecto

- Responder y escribir textos de la interfaz, comentarios y commits **en español** (Perú).
- Next.js 16 (App Router) + React 19 + TypeScript estricto. Antes de usar una API de Next.js,
  leer la documentación instalada en `node_modules/next/dist/docs/`.
- **No tocar la base de datos desde aquí.** Los datos vienen de la API de `preciazo-peru`
  (`src/lib/api.ts`); cada respuesta se valida con un esquema Zod.
- Mantener las mismas rutas que el sitio actual (`/descuentos/<grupo>/<sub>`, `/cupones`, …).
- Las secciones se migran en el orden de `docs/AUDITORIA.md`; al terminar una, compararla con el
  sitio actual (mismos datos, escritorio y móvil) y actualizar la auditoría.
- Antes de publicar: `npm run typecheck && npm test && npm run build`.
- Migración: el dueño autorizó (10 dic 2026) publicar directo en `main`, sin ramas ni PR, una vez
  que las comprobaciones pasan y la sección se comparó con el sitio actual. Lo que toque
  preciazo-peru (el sitio en producción) sigue necesitando su «sí» explícito.
