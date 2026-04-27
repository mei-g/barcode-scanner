// Browser shim for Node.js 'fs' module
// zbar.js references fs only in its Node.js code path which is guarded
// by ENVIRONMENT_IS_NODE. In the browser this code is never executed,
// but esbuild still needs the module to resolve.

export const readFileSync = (): never => {
  throw new Error('fs.readFileSync is not available in the browser');
};

export default { readFileSync };
