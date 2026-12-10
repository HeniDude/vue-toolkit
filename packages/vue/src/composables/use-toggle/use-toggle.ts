import { shallowRef, readonly, type Ref } from 'vue'

/** Creates independent boolean state with explicit update methods. */
export function useToggle(initialValue = false): {
    value: Readonly<Ref<boolean>>
    toggle: () => boolean
    setTrue: () => void
    setFalse: () => void
} {
    const value = shallowRef(initialValue)

    function toggle() {
        value.value = !value.value
        return value.value
    }

    function setTrue() {
        value.value = true
    }

    function setFalse() {
        value.value = false
    }

    return { value: readonly(value), toggle, setTrue, setFalse }
}
