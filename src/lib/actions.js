/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { GIFEncoder, quantize, applyPalette } from 'gifenc'
import JSZip from 'jszip'
import useStore from './store'
import imageData from './imageData'
import gen from './llm'
import modes from './modes'
import { applyTheme } from './themes'

const get = useStore.getState
const set = useStore.setState
const gifSize = 512

let toastTimer = null

export const showToast = (message, type = 'info') => {
  if (toastTimer) clearTimeout(toastTimer)
  set((state) => {
    state.toast = { message, type, id: Date.now() }
  })
  toastTimer = setTimeout(() => {
    set((state) => {
      state.toast = null
    })
  }, 4200)
}

export const clearToast = () => {
  if (toastTimer) clearTimeout(toastTimer)
  set((state) => {
    state.toast = null
  })
}

export const setTheme = (themeId) => {
  const applied = applyTheme(themeId)
  set((state) => {
    state.theme = applied
  })
}

export const setPreFilter = (filterKey) => {
  set((state) => {
    state.activePreFilter = filterKey
  })
}

export const init = () => {
  if (get().didInit) {
    return
  }

  applyTheme(get().theme)

  set((state) => {
    state.didInit = true
  })
}

const applyCssFilterToDataUrl = async (base64Data, cssFilter) => {
  const img = new Image()
  await new Promise((resolve, reject) => {
    img.onload = resolve
    img.onerror = reject
    img.src = base64Data
  })

  const canvas = document.createElement('canvas')
  canvas.width = img.width
  canvas.height = img.height
  const ctx = canvas.getContext('2d')

  if (cssFilter && cssFilter !== 'none') {
    ctx.filter = cssFilter
  }
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)

  // Fallback pixel-level processing if browser ignores ctx.filter (older WebKit)
  if (cssFilter && cssFilter !== 'none' && ctx.filter === 'none') {
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height)
    const d = imgData.data
    const isGray = cssFilter.includes('grayscale')
    const isSepia = cssFilter.includes('sepia')
    const isInvert = cssFilter.includes('invert')
    const isHighContrast = cssFilter.includes('contrast(165%') || cssFilter.includes('contrast(150%')

    for (let i = 0; i < d.length; i += 4) {
      let r = d[i]
      let g = d[i + 1]
      let b = d[i + 2]

      if (isGray) {
        const avg = 0.299 * r + 0.587 * g + 0.114 * b
        r = g = b = avg
      }
      if (isSepia) {
        const sr = Math.min(255, r * 0.393 + g * 0.769 + b * 0.189)
        const sg = Math.min(255, r * 0.349 + g * 0.686 + b * 0.168)
        const sb = Math.min(255, r * 0.272 + g * 0.534 + b * 0.131)
        r = sr
        g = sg
        b = sb
      }
      if (isHighContrast) {
        const factor = 1.6
        r = Math.min(255, Math.max(0, (r - 128) * factor + 128))
        g = Math.min(255, Math.max(0, (g - 128) * factor + 128))
        b = Math.min(255, Math.max(0, (b - 128) * factor + 128))
      }
      if (isInvert) {
        r = 255 - r
        g = 255 - g
        b = 255 - b
      }
      d[i] = r
      d[i + 1] = g
      d[i + 2] = b
    }
    ctx.putImageData(imgData, 0, 0)
  }

  return canvas.toDataURL('image/png')
}

export const downloadAllAsZip = async () => {
  const { photos } = get()
  const readyPhotos = photos.filter((p) => !p.isBusy && !p.error && imageData.outputs[p.id])
  if (readyPhotos.length === 0) return

  const zip = new JSZip()
  const folder = zip.folder('fotobox-export')

  readyPhotos.forEach((photo, index) => {
    const input = imageData.inputs[photo.id]
    const output = imageData.outputs[photo.id]

    if (input) {
      const inputData = input.split(',')[1]
      folder.file(`photo-${index + 1}-original.jpg`, inputData, { base64: true })
    }

    if (output) {
      const outputData = output.split(',')[1]
      folder.file(`photo-${index + 1}-${photo.mode}.png`, outputData, { base64: true })
    }
  })

  const content = await zip.generateAsync({ type: 'blob' })
  const url = URL.createObjectURL(content)
  const a = document.createElement('a')
  a.href = url
  a.download = `fotobox-alle-bilder-${Date.now()}.zip`
  a.click()
  URL.revokeObjectURL(url)
  showToast(`${readyPhotos.length} Fotos als ZIP exportiert.`, 'success')
}

export const snapPhoto = async (rawB64) => {
  const id = crypto.randomUUID()
  const { activeMode, activePreFilter, customPrompt } = get()
  const modeConfig = activeMode === 'custom' ? null : modes[activeMode]

  // Always keep raw unfiltered capture as original for Before/After comparison
  imageData.inputs[id] = rawB64

  // Instant Filter mode (from Filters category) -> zero-latency local Canvas render
  if (modeConfig?.isInstantFilter) {
    set((state) => {
      state.photos.unshift({ id, mode: activeMode, preFilter: 'none', isBusy: true, error: null })
    })

    try {
      const filteredOutput = await applyCssFilterToDataUrl(rawB64, modeConfig.cssFilter)
      imageData.outputs[id] = filteredOutput
      set((state) => {
        state.photos = state.photos.map((photo) =>
          photo.id === id ? { ...photo, isBusy: false } : photo
        )
      })
    } catch (error) {
      console.error('Filter error:', error)
      set((state) => {
        state.photos = state.photos.map((photo) =>
          photo.id === id ? { ...photo, isBusy: false, error: 'Filter konnte nicht angewendet werden.' } : photo
        )
      })
    }
    return
  }

  // AI Effect mode (optionally with a Pre-Filter applied before AI)
  const promptText =
    activeMode === 'custom'
      ? customPrompt.trim() || 'Verbessere dieses Foto kreativ mit filmischer Beleuchtung.'
      : modeConfig?.prompt || ''

  set((state) => {
    state.photos.unshift({
      id,
      mode: activeMode,
      preFilter: activePreFilter,
      isBusy: true,
      error: null,
    })
  })

  try {
    let inputForAi = rawB64
    if (activePreFilter && activePreFilter !== 'none' && modes[activePreFilter]?.cssFilter) {
      inputForAi = await applyCssFilterToDataUrl(rawB64, modes[activePreFilter].cssFilter)
    }

    const result = await gen({
      prompt: promptText,
      inputFile: inputForAi,
    })

    imageData.outputs[id] = result

    set((state) => {
      state.photos = state.photos.map((photo) =>
        photo.id === id ? { ...photo, isBusy: false, error: null } : photo
      )
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Bildgenerierung fehlgeschlagen.'
    console.error('Snap error:', error)
    set((state) => {
      state.photos = state.photos.map((photo) =>
        photo.id === id ? { ...photo, isBusy: false, error: message } : photo
      )
    })
    showToast(message, 'error')
  }
}

export const retryPhoto = async (id) => {
  const photo = get().photos.find((p) => p.id === id)
  const rawB64 = imageData.inputs[id]
  if (!photo || !rawB64) return

  const modeConfig = photo.mode === 'custom' ? null : modes[photo.mode]
  const promptText =
    photo.mode === 'custom'
      ? get().customPrompt.trim() || 'Verbessere dieses Foto kreativ.'
      : modeConfig?.prompt || ''

  set((state) => {
    state.photos = state.photos.map((p) =>
      p.id === id ? { ...p, isBusy: true, error: null } : p
    )
  })

  try {
    let inputForAi = rawB64
    if (photo.preFilter && photo.preFilter !== 'none' && modes[photo.preFilter]?.cssFilter) {
      inputForAi = await applyCssFilterToDataUrl(rawB64, modes[photo.preFilter].cssFilter)
    }

    const result = await gen({ prompt: promptText, inputFile: inputForAi })
    imageData.outputs[id] = result
    set((state) => {
      state.photos = state.photos.map((p) =>
        p.id === id ? { ...p, isBusy: false, error: null } : p
      )
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Erneuter Versuch fehlgeschlagen.'
    set((state) => {
      state.photos = state.photos.map((p) =>
        p.id === id ? { ...p, isBusy: false, error: message } : p
      )
    })
    showToast(message, 'error')
  }
}

export const deletePhoto = (id) => {
  set((state) => {
    state.photos = state.photos.filter((photo) => photo.id !== id)
  })

  delete imageData.inputs[id]
  delete imageData.outputs[id]
}

export const setMode = (mode) =>
  set((state) => {
    state.activeMode = mode
  })

const processImageToCanvas = async (base64Data, size) => {
  const img = new Image()
  await new Promise((resolve, reject) => {
    img.onload = resolve
    img.onerror = reject
    img.src = base64Data
  })

  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  canvas.width = size
  canvas.height = size

  const imgAspect = img.width / img.height
  const canvasAspect = 1

  let drawWidth
  let drawHeight
  let drawX
  let drawY

  if (imgAspect > canvasAspect) {
    drawHeight = size
    drawWidth = drawHeight * imgAspect
    drawX = (size - drawWidth) / 2
    drawY = 0
  } else {
    drawWidth = size
    drawHeight = drawWidth / imgAspect
    drawX = 0
    drawY = (size - drawHeight) / 2
  }

  ctx.clearRect(0, 0, size, size)
  ctx.drawImage(img, drawX, drawY, drawWidth, drawHeight)

  return ctx.getImageData(0, 0, size, size)
}

const addFrameToGif = (gif, imgData, size, delay) => {
  const palette = quantize(imgData.data, 256)
  const indexed = applyPalette(imgData.data, palette)

  gif.writeFrame(indexed, size, size, {
    palette,
    delay,
  })
}

export const makeGif = async () => {
  const { photos, inputDelay, outputDelay } = get()
  const readyPhotos = photos.filter((photo) => !photo.isBusy && !photo.error && imageData.outputs[photo.id])
  if (readyPhotos.length === 0) return

  set((state) => {
    state.gifInProgress = true
  })

  try {
    const gif = new GIFEncoder()

    for (const photo of readyPhotos) {
      const inputImageData = await processImageToCanvas(
        imageData.inputs[photo.id],
        gifSize
      )
      addFrameToGif(gif, inputImageData, gifSize, inputDelay)

      const outputImageData = await processImageToCanvas(
        imageData.outputs[photo.id],
        gifSize
      )
      addFrameToGif(gif, outputImageData, gifSize, outputDelay)
    }

    gif.finish()

    const gifUrl = URL.createObjectURL(
      new Blob([gif.buffer], { type: 'image/gif' })
    )

    set((state) => {
      state.gifUrl = gifUrl
    })
  } catch (error) {
    console.error('Error creating GIF:', error)
    showToast('GIF konnte nicht erstellt werden.', 'error')
    return null
  } finally {
    set((state) => {
      state.gifInProgress = false
    })
  }
}

export const showGifPreview = () => set({ isPreviewingGif: true })
export const hideGifPreview = () => set({ isPreviewingGif: false })

export const hideGif = () =>
  set((state) => {
    state.gifUrl = null
    state.isPreviewingGif = false
  })

export const setCustomPrompt = (prompt) =>
  set((state) => {
    state.customPrompt = prompt
  })

export const setInputDelay = (delay) => set({ inputDelay: delay })
export const setOutputDelay = (delay) => set({ outputDelay: delay })

init()
