# Preciazo — frontend en Next.js

Nuevo frontend de Preciazo (comparador de precios del Perú) en **Next.js + React + TypeScript**.
Reemplaza por partes al frontend del sitio actual ([preciazo-peru](https://github.com/ahhes01-svg/preciazo-peru)),
que sigue en producción mientras dura la migración.

## Cómo funciona

- **La API y el motor siguen en `preciazo-peru`.** Este proyecto no toca la base de datos: lee la
  API del sitio actual (`/api/*` se reescribe hacia allá en `next.config.ts`, mismo origen para el
  navegador).
- **Las direcciones son las mismas** que en el sitio actual: `/`, `/descuentos`,
  `/descuentos/<categoría>/<subcategoría>`, `/monitoreados`, `/cupones`.
- **Lo que no está migrado** enlaza a la misma ruta del sitio actual.

Plan, auditoría y orden de migración: [`docs/AUDITORIA.md`](docs/AUDITORIA.md).

## Estructura

```
src/
  app/          rutas (App Router)
  components/   piezas compartidas (cabecera, avisos)
  features/     una carpeta por sección: buscador, descuentos, cupones, monitoreados, cuenta
  lib/          cliente tipado de la API (validado con Zod) y configuración
tests/          pruebas (Vitest)
docs/           auditoría y decisiones
```

## Uso

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # pruebas
npm run typecheck  # TypeScript
npm run build      # compilación de producción
```

Variable opcional: `PRECIAZO_API_ORIGIN` (por defecto `https://preciazo-peru.vercel.app`).
