const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');
const path = require('path');

const app = express();

// Serve the UI
app.use(express.static(path.join(__dirname, 'public')));

// Proxy endpoint mounted at /p
app.use('/p', createProxyMiddleware({
  changeOrigin: true,
  secure: false,
  ws: true,
  router: (req) => {
    const targetUrl = req.query.url;
    return targetUrl ? (targetUrl.startsWith('http') ? targetUrl : 'https://' + targetUrl) : null;
  },
  pathRewrite: {
    '^/p': ''
  },
  onProxyRes: (proxyRes, req, res) => {
    // Remove frame-busting headers
    delete proxyRes.headers['x-frame-options'];
    delete proxyRes.headers['X-Frame-Options'];
    delete proxyRes.headers['content-security-policy'];
    delete proxyRes.headers['Content-Security-Policy'];
    // Rewrite redirects to go through proxy
    const loc = proxyRes.headers['location'];
    if (loc) {
      proxyRes.headers['location'] = '/p?url=' + encodeURIComponent(loc);
    }
  },
  logLevel: 'debug'
}));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🚀 Shuttle HTTP Proxy v3 running at http://localhost:${PORT}`));
