import { access } from 'node:fs/promises'
import { dirname, parse, join } from 'node:path'

export type PackageManager = 'npm' | 'pnpm' | 'yarn'

const lockFiles: Record<PackageManager, string> = {
    npm: 'package-lock.json',
    pnpm: 'pnpm-lock.yaml',
    yarn: 'yarn.lock',
}

export async function detectPackageManagers(
    projectRoot: string,
): Promise<PackageManager[]> {
    const filesystemRoot = parse(projectRoot).root
    let currentDirectory = projectRoot

    while (true) {
        const detected: PackageManager[] = []

        for (const [manager, lockFile] of Object.entries(lockFiles) as [
            PackageManager,
            string,
        ][]) {
            try {
                await access(join(currentDirectory, lockFile))
                detected.push(manager)
            }
            catch {
                // Lock file does not exist in this directory.
            }
        }

        if (detected.length > 0) {
            return detected
        }

        if (currentDirectory === filesystemRoot) {
            return []
        }

        currentDirectory = dirname(currentDirectory)
    }
}