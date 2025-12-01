import { useState } from 'react'

export default function useLocalStorage(key, initialValue) {
  let stored = null
  try {
    stored = JSON.parse(localStorage.getItem(key))
  } catch (e) {
    stored = null
  }
  const [value, setValue] = useState(stored || initialValue)

  const save = (val) => {
    setValue(val)
    localStorage.setItem(key, JSON.stringify(val))
  }

  return [value, save]
}
