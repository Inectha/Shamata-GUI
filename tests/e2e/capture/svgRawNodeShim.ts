import * as fs from 'node:fs';
import Module from 'node:module';

type NodeModuleWithInternals = typeof Module & {
  _resolveFilename: (
    request: string,
    parent: NodeModule | undefined,
    isMain: boolean,
    options?: unknown
  ) => string;
  _extensions: Record<string, (mod: NodeModule & { exports: unknown }, filename: string) => void>;
};

const modInternal = Module as NodeModuleWithInternals;
const origResolve = modInternal._resolveFilename;
const origSvgExt = modInternal._extensions['.svg'];

if (!origSvgExt) {
  modInternal._resolveFilename = function resolveSvgRaw(request, parent, isMain, options) {
    if (request.endsWith('.svg?raw')) {
      return origResolve.call(this, request.slice(0, -4), parent, isMain, options);
    }
    return origResolve.call(this, request, parent, isMain, options);
  };
  modInternal._extensions['.svg'] = (mod, filename) => {
    mod.exports = fs.readFileSync(filename, 'utf8');
  };
}
