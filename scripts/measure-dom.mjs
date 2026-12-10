import { setMaxListeners } from 'node:events'
import { mkdir, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const variant = process.argv[2] ?? 'current'
if (!/^[a-z-]+$/.test(variant)) throw new Error('Use an alphabetic benchmark variant name')
const root = new URL('../', import.meta.url)
const directory = new URL('.cache/dom-bench/', root)
const vueRequire = createRequire(new URL('packages/vue/package.json', root))
await mkdir(directory, { recursive: true })
const config = {
    entryPoints: [fileURLToPath(new URL('scripts/helpers/dom-cases.mjs', root))],
    bundle: true,
    write: false,
    minify: true,
    target: 'es2022',
    platform: 'browser',
    alias: { vue: vueRequire.resolve('vue/dist/vue.runtime.esm-bundler.js') },
    define: { 'process.env.NODE_ENV': '"production"' },
}
const esm = await build({ ...config, format: 'esm' })
const module = new URL(`${variant}.mjs`, directory)
await writeFile(module, esm.outputFiles[0].text)
const browser = await build({ ...config, format: 'iife', globalName: 'DomBench' })
await writeFile(
    new URL(`${variant}.html`, directory),
    `<!doctype html>
<html lang="en"><meta charset="utf-8"><title>Vue Toolkit DOM benchmarks</title>
<body><h1>Vue Toolkit DOM benchmarks</h1><pre id="report">Running native observer benchmarks...</pre>
<script>${browser.outputFiles[0].text.replaceAll('</script', '<\\/script')}</script>
<script>DomBench.runDomMeasurements().then(value => {
    window.domMeasurements = value;
    document.getElementById('report').textContent = JSON.stringify(value, null, 2);
}).catch(error => { window.benchmarkError = String(error); document.getElementById('report').textContent = String(error); });</script>
</body></html>`,
)
// Node's limit is advisory; the benchmark intentionally creates 1,000 listeners.
setMaxListeners(0)
const { runDomMeasurements } = await import(module.href)
console.log(
    JSON.stringify(
        {
            ...(await runDomMeasurements()),
            browserFixture: fileURLToPath(new URL(`${variant}.html`, directory)),
        },
        null,
        2,
    ),
)
