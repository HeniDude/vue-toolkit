import { build } from 'esbuild'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdir, readFile, writeFile, copyFile, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const packageRoot = join(root, 'packages/vue')
const requireVue = createRequire(join(packageRoot, 'package.json'))
const vitest = join(dirname(requireVue.resolve('vitest/package.json')), 'vitest.mjs')
const typescript = requireVue.resolve('typescript/bin/tsc')
const directory = join(root, '.cache/vue-compat')
await mkdir(directory, { recursive: true })

function run(command, args, cwd = root) {
    const result = spawnSync(command, args, {
        cwd,
        stdio: 'inherit',
        env: { ...process.env, CI: 'true' },
    })
    if (result.error) throw result.error
    assert.equal(result.status, 0, `${command} ${args.join(' ')} failed`)
}
const versions = process.argv.slice(2)
if (!versions.length) versions.push('3.0.0', '3.1.0', '3.2.0', '3.3.0', '3.4.0', '3.5.0', '3.5.46')
assert.ok(
    versions.every((version) => /^3\.\d+\.\d+$/.test(version)),
    'Pass exact stable Vue 3 versions',
)
const archive = join(directory, 'toolkit.tgz')
run('pnpm', ['--dir', packageRoot, 'pack', '--out', archive])

for (const version of versions) {
    console.log(`\nChecking Vue ${version}`)
    const fixture = join(directory, `vue-${version}`)
    await mkdir(fixture, { recursive: true })
    await writeFile(
        join(fixture, 'package.json'),
        JSON.stringify(
            {
                private: true,
                type: 'module',
                dependencies: {
                    vue: version,
                    '@vue/server-renderer': version,
                    '@henicanan/vue-toolkit': `file:${archive}`,
                },
            },
            null,
            2,
        ),
    )
    await rm(join(fixture, 'node_modules/@henicanan/vue-toolkit'), {
        recursive: true,
        force: true,
    })
    run(
        'npm',
        ['install', '--ignore-scripts', '--no-audit', '--no-fund', '--package-lock=false'],
        fixture,
    )
    const requireFixture = createRequire(join(fixture, 'package.json'))
    const vue = requireFixture.resolve('vue')
    const renderer = requireFixture.resolve('@vue/server-renderer')
    const vueManifest = JSON.parse(
        await readFile(requireFixture.resolve('vue/package.json'), 'utf8'),
    )
    const rendererManifest = JSON.parse(
        await readFile(requireFixture.resolve('@vue/server-renderer/package.json'), 'utf8'),
    )
    const vueTypes = resolve(dirname(requireFixture.resolve('vue/package.json')), vueManifest.types)
    const rendererTypes = resolve(
        dirname(requireFixture.resolve('@vue/server-renderer/package.json')),
        rendererManifest.types,
    )
    const config = join(fixture, 'vitest.config.mjs')
    await writeFile(
        config,
        `export default ${JSON.stringify(
            {
                root: packageRoot,
                resolve: {
                    alias: [
                        { find: 'vue', replacement: vue },
                        { find: '@vue/server-renderer', replacement: renderer },
                    ],
                },
                test: { include: ['tests/**/*.test.ts'] },
            },
            null,
            2,
        )}`,
    )
    run(process.execPath, [vitest, 'run', '--config', config])
    await writeFile(
        join(fixture, 'tsconfig.source.json'),
        JSON.stringify(
            {
                extends: join(packageRoot, 'tsconfig.json'),
                compilerOptions: {
                    paths: { vue: [vueTypes], '@vue/server-renderer': [rendererTypes] },
                },
            },
            null,
            2,
        ),
    )
    run(process.execPath, [typescript, '--project', join(fixture, 'tsconfig.source.json')])
    for (const name of ['consumer.ts', 'consumer.mjs']) {
        await copyFile(join(root, 'scripts/fixtures/vue', name), join(fixture, name))
    }
    await writeFile(
        join(fixture, 'tsconfig.json'),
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
    const ts = requireVue('typescript')
    const configPath = join(fixture, 'tsconfig.json')
    const parsed = ts.getParsedCommandLineOfConfigFile(
        configPath,
        {},
        {
            ...ts.sys,
            onUnRecoverableConfigFileDiagnostic: (diagnostic) => {
                throw new Error(ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'))
            },
        },
    )
    const program = ts.createProgram(parsed.fileNames, parsed.options)
    const diagnostics = ts.getPreEmitDiagnostics(program)
    // Early Vue 3 releases have an upstream generic constraint error with modern TypeScript.
    // Check every declaration, tolerating only that exact dependency diagnostic.
    const failures = diagnostics.filter(
        (diagnostic) =>
            !(
                ['3.0.0', '3.1.0', '3.2.0'].includes(version) &&
                diagnostic.code === 2344 &&
                diagnostic.file?.fileName.endsWith('/@vue/runtime-core/dist/runtime-core.d.ts') &&
                ts.flattenDiagnosticMessageText(diagnostic.messageText, ' ') ===
                    "Type 'HostElement' does not satisfy the constraint 'RendererElement'."
            ),
    )
    if (failures.length) {
        console.error(
            ts.formatDiagnosticsWithColorAndContext(failures, {
                getCanonicalFileName: (file) => file,
                getCurrentDirectory: () => fixture,
                getNewLine: () => '\n',
            }),
        )
    }
    assert.equal(failures.length, 0, 'Packed consumer types failed')
    await build({
        entryPoints: [join(fixture, 'consumer.ts')],
        bundle: true,
        write: false,
        format: 'esm',
        platform: 'browser',
        target: 'es2022',
        define: { 'process.env.NODE_ENV': '"production"' },
    })
    run(process.execPath, [join(fixture, 'consumer.mjs')])
}
