import manifest from '../package.json' with { type: 'json' };

declare const __SECTILE_VIRTUAL_VERSION__: string;

export const sectileVirtualVersion = __SECTILE_VIRTUAL_VERSION__;
export const benchmarkVersions = manifest.dependencies;
export const reactStack = 'React ' + benchmarkVersions.react;
export const vueStack = 'Vue ' + benchmarkVersions.vue;
