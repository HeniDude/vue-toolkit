import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { build } from 'esbuild'

const root = fileURLToPath(new URL('../../', import.meta.url))

export async function bundleSize(module, name, withVue = false) {
    const result = await build({
        stdin: {
            contents:
                name === '*' ? `export * from '${module}'` : `export { ${name} } from '${module}'`,
            resolveDir: root,
        },
        bundle: true,
        write: false,
        minify: true,
        treeShaking: true,
        format: 'esm',
        platform: 'browser',
        target: 'es2022',
        external: withVue ? [] : ['vue'],
        define: { 'process.env.NODE_ENV': '"production"' },
        logLevel: 'silent',
    })
    const output = result.outputFiles[0].contents
    return {
        bytes: output.byteLength,
        gzipBytes: gzipSync(output).byteLength,
        weakMaps: (result.outputFiles[0].text.match(/new WeakMap/g) ?? []).length,
    }
}
