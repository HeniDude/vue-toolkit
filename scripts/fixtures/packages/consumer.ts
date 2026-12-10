import { useToggle, useDebounce } from '@henicanan/vue-toolkit'
import { clamp, deepClone, chunk, pick, groupBy } from '@henicanan/vue-toolkit-utils'
import { ref, type Ref } from 'vue'

const toggle: Readonly<Ref<boolean>> = useToggle().value
const delayed: Readonly<Ref<string>> = useDebounce(ref('test'))
const value: number = clamp(1, 0, 2)
const copy: { name: string } = deepClone({ name: 'test' })
const chunks: number[][] = chunk([1, 2, 3], 2)
const selected: { name: string } = pick({ name: 'test', id: 1 }, ['name'])
const groups = groupBy([{ name: 'test' }], (item) => item.name)
// @ts-expect-error unknown object keys must be rejected
pick({ name: 'test' }, ['missing'])
void [toggle, delayed, value, copy, chunks, selected, groups]
