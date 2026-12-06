// =========================================================================
// SERVICE WORKER — ONESIGNAL PUSH + WEB SHARE TARGET (COMPROVANTE DO BANCO)
// =========================================================================
const SHARE_CACHE_NAME = 'bolao-share-target-v1';

self.addEventListener('fetch', (event) => {
  try {
    const req = event.request;
    if (!req || req.method !== 'POST') return;

    const url = new URL(req.url);
    if (!url.pathname.endsWith('/share-comprovante')) return;

    event.respondWith((async () => {
      const scopeUrl = (self.registration && self.registration.scope) || (url.origin + '/');
      try {
        const formData = await req.formData();
        let file = formData.get('comprovante');
        if (!file || typeof file === 'string' || !file.size) {
          file = null;
          for (const val of formData.values()) {
            if (val && typeof val !== 'string' && typeof val.arrayBuffer === 'function' && val.size > 0) {
              file = val;
              break;
            }
          }
        }

        const title = String(formData.get('title') || '').trim();
        const text = String(formData.get('text') || '').trim();
        const sharedUrl = String(formData.get('url') || '').trim();

        const cache = await caches.open(SHARE_CACHE_NAME);
        const fileKey = new URL('./__shared_comprovante_file__', scopeUrl).href;
        const metaKey = new URL('./__shared_comprovante_meta__', scopeUrl).href;

        await cache.delete(fileKey);
        await cache.delete(metaKey);

        const meta = {
          hasFile: Boolean(file),
          fileName: file ? String(file.name || 'comprovante_compartilhado') : '',
          fileType: file ? String(file.type || 'application/octet-stream') : '',
          fileSize: file ? Number(file.size || 0) : 0,
          title,
          text,
          url: sharedUrl,
          sharedAt: Date.now()
        };

        if (file) {
          const buf = await file.arrayBuffer();
          await cache.put(
            fileKey,
            new Response(buf, {
              headers: {
                'Content-Type': meta.fileType || 'application/octet-stream',
                'X-File-Name': encodeURIComponent(meta.fileName)
              }
            })
          );
        }

        await cache.put(
          metaKey,
          new Response(JSON.stringify(meta), {
            headers: { 'Content-Type': 'application/json; charset=utf-8' }
          })
        );

        return Response.redirect(new URL('./?compartilhado=1', scopeUrl).href, 303);
      } catch (err) {
        return Response.redirect(new URL('./?compartilhado=erro', scopeUrl).href, 303);
      }
    })());
  } catch (_) {}
});

importScripts("https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js");
