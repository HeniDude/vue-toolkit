#!/usr/bin/env node

import {
    cancel,
    intro,
    isCancel,
    log,
    multiselect,
    outro,
    select,
} from '@clack/prompts'
import { relative } from 'node:path'
import { defineCommand, runMain } from 'citty'

import { installPackage } from './utils/install.js'
import { findProjectRoot } from './utils/project.js'
import {
    detectPackageManagers,
    type PackageManager,
} from './utils/package-manager.js'

const main = defineCommand({
    meta: {
        name: 'vue-toolkit',
        version: '0.1.0',
        description: 'CLI installer for Vue Toolkit',
    },

    async run() {
        intro('Vue Toolkit')

        const projectRoot = await findProjectRoot()

        if (!projectRoot) {
            cancel('No package.json found. Run the CLI inside a Node.js project.')
            return
        }

        const detectedManagers = await detectPackageManagers(projectRoot)

        let packageManager: PackageManager

        if (detectedManagers.length === 1) {
            packageManager = detectedManagers[0]
        }
        else {
            const selectedManager = await select({
                message: 'Select your package manager',
                options: [
                    { value: 'pnpm', label: 'pnpm' },
                    { value: 'npm', label: 'npm' },
                    { value: 'yarn', label: 'yarn' },
                ],
            })

            if (isCancel(selectedManager)) {
                cancel('Installation cancelled.')
                return
            }

            packageManager = selectedManager
        }

        const selected = await multiselect({
            message: 'What would you like to install?',
            options: [
                {
                    value: 'vue',
                    label: 'Vue Toolkit',
                    hint: 'Vue components, composables and utilities',
                },
                {
                    value: 'scss-mixins',
                    label: 'SCSS Mixins',
                    hint: 'Reusable SCSS mixins',
                },
                {
                    value: 'scss-breakpoints',
                    label: 'SCSS Breakpoints',
                    hint: 'Responsive breakpoint utilities',
                },
            ],
            required: true,
        })

        if (isCancel(selected)) {
            cancel('Installation cancelled.')
            return
        }

        if (selected.includes('vue')) {
            try {
                log.info('Installing Vue Toolkit...')

                await installPackage(
                    packageManager,
                    '@henicanan/vue-toolkit',
                    projectRoot,
                )
            }
            catch (error) {
                log.error(
                    error instanceof Error
                        ? error.message
                        : 'Unknown installation error',
                )

                cancel('Vue Toolkit installation failed.')
                return
            }
        }

        outro([
            'Installation completed.',
            `Project: ${relative(process.cwd(), projectRoot) || '.'}`,
            `Package manager: ${packageManager}`,
            `Selected modules: ${selected.join(', ')}`,
        ].join('\n'))
    },
})

void runMain(main)