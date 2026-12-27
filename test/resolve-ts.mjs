import { registerHooks } from 'node:module';

// Source files import each other without an extension, which Node doesn't resolve by itself
registerHooks({
  resolve: (specifier, context, next) =>
    next(/^\..*\/[^.]+$/.test(specifier) ? `${specifier}.ts` : specifier, context)
});
