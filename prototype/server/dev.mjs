import { handler, handles } from './http.mjs';
export function accountApi() {
  function install(server) {
    server.middlewares.use((req, res, next) => (handles(req.url.split('?')[0]) ? handler(req, res) : next()));
  }
  return { name: 'turant-local-accounts', configureServer: install, configurePreviewServer: install };
}
