import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const directory = join(root, '.cache/packages')
const consumer = join(directory, 'consumer')
await mkdir(consumer, { recursive: true })
function run(command, args, cwd = root, capture = false) {
    const result = spawnSync(command, args, {
        cwd,
        encoding: 'utf8',
        stdio: capture ? 'pipe' : 'inherit',
        env: { ...process.env, CI: 'true' },
    })
    if (result.error) throw result.error
    assert.equal(result.status, 0, result.stderr || `${command} failed`)
    return result.stdout
}
const dependencies = {
    vue: '3.5.46',
    '@vue/server-renderer': '3.5.46',
    sass: '1.109.0',
}
for (const name of ['vue', 'utils', 'scss']) {
    const packageRoot = join(root, 'packages', name)
    const manifest = JSON.parse(await readFile(join(packageRoot, 'package.json'), 'utf8'))
    assert.equal(manifest.private, undefined)
    assert.equal(manifest.publishConfig.access, 'public')
    const archive = join(directory, `${name}.tgz`)
    run('pnpm', ['--dir', packageRoot, 'pack', '--out', archive])
    const files = run('tar', ['-tzf', archive], root, true).trim().split('\n')
    const allowed =
        name === 'scss'
            ? /^package\/(?:package.json|README.md|LICENSE|(?:mixins|breakpoints)\/[^/]+\.scss)$/
            : /^package\/(?:package.json|README.md|LICENSE|dist\/index\.(?:js|js.map|d.ts))$/
    assert.ok(
        files.every((file) => allowed.test(file)),
        `Unexpected archive files: ${files.filter((file) => !allowed.test(file))}`,
    )
    for (const required of ['package.json', 'README.md', 'LICENSE']) {
        assert.ok(files.includes(`package/${required}`), `${manifest.name} missing ${required}`)
    }
    assert.equal(
        await readFile(join(packageRoot, 'LICENSE'), 'utf8'),
        await readFile(join(root, 'LICENSE'), 'utf8'),
    )
    assert.deepEqual(
        Object.keys(manifest.dependencies ?? {}),
        [],
        'Library runtime dependencies must be reviewed',
    )
    dependencies[manifest.name] = `file:${archive}`
    await rm(join(consumer, 'node_modules', manifest.name), {
        recursive: true,
        force: true,
    })
    console.log(`${manifest.name}: ${files.length} archive files verified`)
}
for (const name of ['packages/cli', 'playground/app']) {
    const manifest = JSON.parse(await readFile(join(root, name, 'package.json'), 'utf8'))
    assert.equal(manifest.private, true, `${name} must not be published`)
}
await writeFile(
    join(consumer, 'package.json'),
    JSON.stringify({ private: true, type: 'module', dependencies }, null, 2),
)
run(
    'npm',
    ['install', '--ignore-scripts', '--no-audit', '--no-fund', '--package-lock=false'],
    consumer,
)
for (const name of ['consumer.ts', 'consumer.mjs']) {
    await copyFile(join(root, 'scripts/fixtures/packages', name), join(consumer, name))
}
await writeFile(
    join(consumer, 'tsconfig.json'),
    JSON.stringify(
        {
            compilerOptions: {
                target: 'ES2022',
                module: 'ESNext',
                moduleResolution: 'Bundler',
                strict: true,
                noEmit: true,
                skipLibCheck: false,
                types: [],
                lib: ['ES2022', 'DOM'],
            },
            include: ['consumer.ts'],
        },
        null,
        2,
    ),
)
const requireVue = createRequire(join(root, 'packages/vue/package.json'))
run(process.execPath, [
    requireVue.resolve('typescript/bin/tsc'),
    '-p',
    join(consumer, 'tsconfig.json'),
])
run(process.execPath, [join(consumer, 'consumer.mjs')], consumer)
