import {access} from 'node:fs/promises'
import {parse, join, dirname} from 'node:path'

export async function findProjectRoot(
    startDirectory: string = process.cwd(),
): Promise<string | null> {
    const filesystemRoot = parse(startDirectory).root
    let currentDirectory = startDirectory

    while (true) {
        try {
            await access(join(currentDirectory, 'package.json'))
            return currentDirectory
        }
        catch {
            if (currentDirectory === filesystemRoot) {
                return null
            }

            currentDirectory = dirname(currentDirectory)
        }
    }
}