import {execa} from "execa";

import type {PackageManager} from "./package-manager";

const commands: Record<
    PackageManager,
    {
        command: string
        args: string[]
    }
> = {
    npm: {
        command: 'npm',
        args: ['install'],
    },
    pnpm: {
        command: 'pnpm',
        args: ['add'],
    },
    yarn: {
        command: 'yarn',
        args: ['add'],
    },
}

export async function installPackage(
    packageManager: PackageManager,
    packageName: string,
    projectRoot: string,
): Promise<void> {
    const { command, args } = commands[packageManager]

    await execa(command, [...args, packageName], {
        cwd: projectRoot,
        stdio: 'inherit'
    })
}