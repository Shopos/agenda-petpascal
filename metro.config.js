const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Requerido por expo-sqlite en web: worker.ts importa './wa-sqlite/wa-sqlite.wasm'
// y Metro solo lo resuelve como asset si la extensión está declarada.
config.resolver.assetExts.push('wasm');

// Requerido por expo-sqlite en web: SharedArrayBuffer necesita las cabeceras
// COOP/COEP. Solo aplica al servidor de desarrollo (`npx expo start --web`);
// si algún día se despliega a producción, el servidor de hosting debe
// servirlas también (ver docs: Cross-Origin-Embedder-Policy / Opener-Policy).
config.server.enhanceMiddleware = (middleware) => {
  return (req, res, next) => {
    res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    middleware(req, res, next);
  };
};

module.exports = config;
