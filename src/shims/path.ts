// Browser shim for Node.js 'path' module
// Only the dirname function is used by zbar.js in its Node.js code path.
// In the browser, Emscripten's ENVIRONMENT_IS_WEB guard prevents this from
// being called, but esbuild still needs the module to resolve.

export function dirname(p: string): string {
  return p.replace(/\/[^/]*$/, '') || '/';
}

export function join(...parts: string[]): string {
  return parts.join('/').replace(/\/+/g, '/');
}

export const sep = '/';
export const delimiter = ':';

export default { dirname, join, sep, delimiter };
