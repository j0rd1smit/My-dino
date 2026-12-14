// Single import point for three.js so every module shares one copy.
// vendor/three.min.js is three r187 (three.module.js + three.core.js) bundled
// and minified with esbuild — see notes/architecture.md for how to update it.
export * from '../vendor/three.min.js';
