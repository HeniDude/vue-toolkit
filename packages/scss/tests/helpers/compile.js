import { fileURLToPath } from 'node:url'
import { compileString } from 'sass'
import { expect } from 'vitest'

export const scssRoot = fileURLToPath(new URL('../../', import.meta.url))

export function compile(source) {
    const warnings = []
    const result = compileString(source, {
        loadPaths: [scssRoot],
        style: 'compressed',
        logger: { warn: (message) => warnings.push(message) },
    })
    expect(warnings).toEqual([])
    return result.css
}
