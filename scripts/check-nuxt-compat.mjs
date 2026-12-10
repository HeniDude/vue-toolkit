import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const fixture = join(root, '.cache/nuxt-compat')
await mkdir(fixture, { recursive: true })
function run(command, args) {
    const result = spawnSync(command, args, {
        cwd: fixture,
        stdio: 'inherit',
        env: { ...process.env, CI: 'true', NUXT_TELEMETRY_DISABLED: '1' },
    })
    if (result.error) throw result.error
    assert.equal(result.status, 0, `${command} ${args.join(' ')} failed`)
}
const archive = join(fixture, 'toolkit.tgz')
run('pnpm', ['--dir', join(root, 'packages/vue'), 'pack', '--out', archive])
await writeFile(
    join(fixture, 'package.json'),
    JSON.stringify(
        {
            private: true,
            type: 'module',
            dependencies: {
                nuxt: '3.21.11',
                '@henidude/vue-toolkit': `file:${archive}`,
            },
        },
        null,
        2,
    ),
)
await rm(join(fixture, 'node_modules/@henidude/vue-toolkit'), {
    recursive: true,
    force: true,
})
run('npm', ['install', '--no-audit', '--no-fund', '--package-lock=false'])
for (const name of ['app.vue', 'nuxt.config.ts']) {
    await copyFile(join(root, 'scripts/fixtures/nuxt3', name), join(fixture, name))
}
const cli = join(fixture, 'node_modules/nuxt/bin/nuxt.mjs')
run(process.execPath, [cli, 'prepare'])
run(process.execPath, [cli, 'generate'])
const html = await readFile(join(fixture, '.output/public/index.html'), 'utf8')
assert.match(html, /<main id="compatibility">true:light:false<\/main>/)
console.log('Nuxt 3.21.11 production build and prerendered SSR passed')
