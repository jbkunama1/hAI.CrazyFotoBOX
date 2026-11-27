/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import pLimit from 'p-limit'

const limit = pLimit(2)

export default function generateEffect({ prompt, inputFile, signal }) {
  return limit(async () => {
    const response = await fetch('/api/generate-effect', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ prompt, inputFile }),
      signal,
    })

    const data = await response.json().catch(() => ({}))

    if (!response.ok) {
      throw new Error(data.error || `Serverfehler (${response.status})`)
    }

    if (!data.image) {
      throw new Error('Kein Bild in der Server-Antwort enthalten.')
    }

    return data.image
  })
}
