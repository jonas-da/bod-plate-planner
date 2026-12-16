import { optimizeAll } from './optimizer.js';

self.onmessage = (e) => {
  const { id, cfg } = e.data;
  try {
    self.postMessage({ id, results: optimizeAll(cfg) });
  } catch (err) {
    self.postMessage({ id, error: String(err && err.message || err) });
  }
};
