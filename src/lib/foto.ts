// Las fotos de productos se piden a través del servidor de imágenes del sitio (/api/img), como dice
// la política de privacidad: así el navegador de la persona no se conecta con las tiendas solo
// para mostrarlas. La API ya entrega muchas así; las que llegan directas de la tienda se envuelven
// aquí. El servidor las guarda (30 días en la red de Vercel).
export function foto(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  if (url.startsWith('/') || url.startsWith('data:')) return url;
  if (!/^https?:\/\//i.test(url)) return url;
  return `/api/img?u=${encodeURIComponent(url)}`;
}
