/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useRef, useState, useMemo, useEffect, useCallback } from 'react'
import {
  Camera,
  FlipHorizontal2,
  Images,
  Palette,
  RefreshCw,
  Sliders,
  Sparkles,
  Timer,
  Upload,
  X,
} from 'lucide-react'
import {
  snapPhoto,
  retryPhoto,
  setMode,
  setPreFilter,
  setTheme,
  deletePhoto,
  makeGif,
  hideGif,
  showGifPreview,
  hideGifPreview,
  downloadAllAsZip,
  setCustomPrompt,
  showToast,
  clearToast,
} from '../lib/actions'
import useStore from '../lib/store'
import imageData from '../lib/imageData'
import modes from '../lib/modes'
import ThemeMenu from './ThemeMenu'
import EffectBrowser from './EffectBrowser'
import PhotoModal from './PhotoModal'
import { GalleryActions, GalleryThumbnail, MobileGallerySheet } from './GalleryStrip'

const captureCanvas = document.createElement('canvas')
const captureCtx = captureCanvas.getContext('2d')

const QUICK_PRE_FILTERS = [
  { key: 'none', label: 'Original', cssFilter: 'none' },
  { key: 'filter_grayscale', label: 'Grayscale', cssFilter: modes.filter_grayscale.cssFilter },
  { key: 'filter_sepia', label: 'Sepia', cssFilter: modes.filter_sepia.cssFilter },
  { key: 'filter_high_contrast', label: 'High Contrast', cssFilter: modes.filter_high_contrast.cssFilter },
  { key: 'filter_negative', label: 'Negative', cssFilter: modes.filter_negative.cssFilter },
  { key: 'filter_warm', label: 'Warm', cssFilter: modes.filter_warm.cssFilter },
  { key: 'filter_cool', label: 'Cool', cssFilter: modes.filter_cool.cssFilter },
  { key: 'filter_vivid', label: 'Vivid', cssFilter: modes.filter_vivid.cssFilter },
]

export default function App() {
  const photos = useStore.use.photos()
  const customPrompt = useStore.use.customPrompt()
  const activeMode = useStore.use.activeMode()
  const activePreFilter = useStore.use.activePreFilter()
  const theme = useStore.use.theme()
  const gifInProgress = useStore.use.gifInProgress()
  const gifUrl = useStore.use.gifUrl()
  const isPreviewingGif = useStore.use.isPreviewingGif()
  const inputDelay = useStore.use.inputDelay()
  const outputDelay = useStore.use.outputDelay()
  const toast = useStore.use.toast()

  const [videoActive, setVideoActive] = useState(false)
  const [cameraError, setCameraError] = useState(null)
  const [focusedId, setFocusedId] = useState(null)
  const [didJustSnap, setDidJustSnap] = useState(false)
  const [focusIndicator, setFocusIndicator] = useState({ x: 0, y: 0, visible: false })
  const [previewFrame, setPreviewFrame] = useState(0)
  const [facingMode, setFacingMode] = useState('user')
  const [isMirrored, setIsMirrored] = useState(true)
  const [timerSeconds, setTimerSeconds] = useState(0)
  const [countdown, setCountdown] = useState(null)

  const [isThemeOpen, setIsThemeOpen] = useState(false)
  const [isMobileEffectsOpen, setIsMobileEffectsOpen] = useState(false)
  const [isMobileGalleryOpen, setIsMobileGalleryOpen] = useState(false)

  const videoRef = useRef(null)
  const fileInputRef = useRef(null)
  const audioCtxRef = useRef(null)
  const countdownIntervalRef = useRef(null)

  const activeModeInfo = useMemo(() => {
    if (activeMode === 'custom') {
      return {
        name: 'Eigener Effekt',
        emoji: '✏️',
        category: 'Studio',
        isInstantFilter: false,
        prompt: customPrompt || 'Beschreibe deinen Effekt...',
      }
    }
    return modes[activeMode]
  }, [activeMode, customPrompt])

  // Effective live CSS filter shown on the camera viewfinder
  const liveCssFilter = useMemo(() => {
    if (activeModeInfo?.isInstantFilter) {
      return activeModeInfo.cssFilter
    }
    if (activePreFilter && activePreFilter !== 'none' && modes[activePreFilter]?.cssFilter) {
      return modes[activePreFilter].cssFilter
    }
    return 'none'
  }, [activeModeInfo, activePreFilter])

  const playSound = useCallback((type) => {
    try {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)()
      }
      const ctx = audioCtxRef.current
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {})
      }
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()

      if (type === 'boom') {
        osc.type = 'triangle'
        osc.frequency.setValueAtTime(160, ctx.currentTime)
        osc.frequency.exponentialRampToValueAtTime(42, ctx.currentTime + 0.3)
        gain.gain.setValueAtTime(0.35, ctx.currentTime)
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3)
      } else {
        osc.type = 'sine'
        osc.frequency.setValueAtTime(520, ctx.currentTime)
        gain.gain.setValueAtTime(0.08, ctx.currentTime)
        gain.gain.exponentialRampToValueAtTime(0.005, ctx.currentTime + 0.1)
      }

      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start()
      osc.stop(ctx.currentTime + 0.35)
    } catch {
      // ignore audio restrictions
    }
  }, [])

  const vibrate = useCallback((ms) => {
    if (navigator.vibrate) navigator.vibrate(ms)
  }, [])

  const startVideo = useCallback(async (mode = facingMode) => {
    setCameraError(null)
    try {
      if (videoRef.current?.srcObject) {
        videoRef.current.srcObject.getTracks().forEach((track) => track.stop())
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1080 },
          height: { ideal: 1080 },
          facingMode: { ideal: mode },
        },
        audio: false,
      })
      setVideoActive(true)
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        videoRef.current.onloadedmetadata = () => {
          videoRef.current?.play().catch((e) => console.error('Play error', e))
        }
      }
      const track = stream.getVideoTracks()[0]
      const settings = track.getSettings()
      const size = Math.min(settings.width || 720, settings.height || 720)
      captureCanvas.width = Math.min(size, 1080)
      captureCanvas.height = captureCanvas.width
    } catch (err) {
      console.error('Camera error', err)
      setCameraError('Kamera konnte nicht gestartet werden. Du kannst stattdessen ein Foto hochladen.')
      showToast('Kamera nicht verfügbar – nutze alternativ den Foto-Upload.', 'error')
    }
  }, [facingMode])

  const toggleCamera = useCallback(() => {
    const nextMode = facingMode === 'user' ? 'environment' : 'user'
    setFacingMode(nextMode)
    setIsMirrored(nextMode === 'user')
    startVideo(nextMode)
  }, [facingMode, startVideo])

  const performCapture = useCallback(() => {
    const video = videoRef.current
    if (!video || !videoActive) return
    const { videoWidth, videoHeight } = video
    if (!videoWidth || !videoHeight) return

    const squareSize = captureCanvas.width || 720
    const sourceSize = Math.min(videoWidth, videoHeight)
    const sourceX = (videoWidth - sourceSize) / 2
    const sourceY = (videoHeight - sourceSize) / 2

    playSound('boom')
    vibrate(100)
    setDidJustSnap(true)
    setTimeout(() => setDidJustSnap(false), 380)

    captureCtx.clearRect(0, 0, squareSize, squareSize)
    captureCtx.setTransform(1, 0, 0, 1, 0, 0)
    if (isMirrored) {
      captureCtx.scale(-1, 1)
      captureCtx.drawImage(
        video,
        sourceX,
        sourceY,
        sourceSize,
        sourceSize,
        -squareSize,
        0,
        squareSize,
        squareSize
      )
    } else {
      captureCtx.drawImage(
        video,
        sourceX,
        sourceY,
        sourceSize,
        sourceSize,
        0,
        0,
        squareSize,
        squareSize
      )
    }

    snapPhoto(captureCanvas.toDataURL('image/jpeg', 0.92))
  }, [isMirrored, playSound, vibrate, videoActive])

  const triggerShutter = useCallback(() => {
    if (!videoActive) {
      startVideo()
      return
    }
    if (countdown !== null) return

    if (timerSeconds === 0) {
      performCapture()
      return
    }

    let remaining = timerSeconds
    setCountdown(remaining)
    playSound('tick')

    countdownIntervalRef.current = setInterval(() => {
      remaining -= 1
      if (remaining <= 0) {
        clearInterval(countdownIntervalRef.current)
        countdownIntervalRef.current = null
        setCountdown(null)
        performCapture()
      } else {
        setCountdown(remaining)
        playSound('tick')
      }
    }, 1000)
  }, [videoActive, countdown, timerSeconds, performCapture, playSound, startVideo])

  useEffect(() => {
    return () => {
      if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current)
    }
  }, [])

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return
      if (e.code === 'Space' && videoActive) {
        e.preventDefault()
        triggerShutter()
      }
      if (e.code === 'KeyC' && videoActive) toggleCamera()
      if (e.code === 'KeyM' && videoActive) setIsMirrored((prev) => !prev)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [videoActive, triggerShutter, toggleCamera])

  useEffect(() => {
    if (!isPreviewingGif) return
    const readyPhotos = photos.filter((p) => !p.isBusy && !p.error && imageData.outputs[p.id])
    if (readyPhotos.length === 0) return

    let timeout
    const nextFrame = () => {
      setPreviewFrame((prev) => {
        const isCurrentlyOutput = prev % 2 !== 0
        const next = (prev + 1) % (readyPhotos.length * 2)
        const delay = isCurrentlyOutput ? inputDelay : outputDelay
        timeout = setTimeout(nextFrame, delay)
        return next
      })
    }

    timeout = setTimeout(nextFrame, outputDelay)
    return () => clearTimeout(timeout)
  }, [isPreviewingGif, photos, inputDelay, outputDelay])

  const previewImage = useMemo(() => {
    if (!isPreviewingGif) return null
    const readyPhotos = photos.filter((p) => !p.isBusy && !p.error && imageData.outputs[p.id])
    if (readyPhotos.length === 0) return null
    const photoIndex = Math.floor(previewFrame / 2) % readyPhotos.length
    const isOutput = previewFrame % 2 !== 0
    const photoId = readyPhotos[photoIndex].id
    return isOutput ? imageData.outputs[photoId] : imageData.inputs[photoId]
  }, [isPreviewingGif, previewFrame, photos])

  const handleFocus = async (e) => {
    if (!videoRef.current || !videoActive) return
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    setFocusIndicator({ x, y, visible: true })
    setTimeout(() => setFocusIndicator((prev) => ({ ...prev, visible: false })), 750)
    const track = videoRef.current.srcObject?.getVideoTracks()[0]
    if (track && track.applyConstraints) {
      try {
        const normX = isMirrored ? 1 - x / rect.width : x / rect.width
        await track.applyConstraints({
          advanced: [{ pointsOfInterest: [{ x: normX, y: y / rect.height }] }],
        })
      } catch {
        // unsupported on some browsers
      }
    }
  }

  const handleUploadFile = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const size = Math.min(img.width, img.height, 1080)
        const sourceSize = Math.min(img.width, img.height)
        const sx = (img.width - sourceSize) / 2
        const sy = (img.height - sourceSize) / 2
        captureCanvas.width = size
        captureCanvas.height = size
        captureCtx.setTransform(1, 0, 0, 1, 0, 0)
        captureCtx.drawImage(img, sx, sy, sourceSize, sourceSize, 0, 0, size, size)
        playSound('boom')
        snapPhoto(captureCanvas.toDataURL('image/jpeg', 0.92))
      }
      img.src = String(reader.result)
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  const cycleTimer = () => {
    setTimerSeconds((prev) => (prev === 0 ? 3 : prev === 3 ? 5 : 0))
  }

  const focusedPhoto = useMemo(
    () => photos.find((p) => p.id === focusedId) || null,
    [photos, focusedId]
  )

  const readyPhotos = useMemo(
    () => photos.filter((p) => !p.isBusy && !p.error && imageData.outputs[p.id]),
    [photos]
  )

  const latestThumb = useMemo(() => {
    const first = photos[0]
    if (!first) return null
    return first.isBusy || first.error ? imageData.inputs[first.id] : imageData.outputs[first.id]
  }, [photos])

  const downloadImage = () => {
    const url = gifUrl || (focusedId ? imageData.outputs[focusedId] : null)
    if (!url) return
    const a = document.createElement('a')
    a.href = url
    a.download = `fotobox-${Date.now()}.${gifUrl ? 'gif' : 'png'}`
    a.click()
  }

  const shareImage = async () => {
    const url = gifUrl || (focusedId ? imageData.outputs[focusedId] : null)
    if (!url) return
    try {
      const blob = await (await fetch(url)).blob()
      const ext = gifUrl ? 'gif' : 'png'
      const file = new File([blob], `fotobox.${ext}`, { type: blob.type })
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: 'Meine CRAzY PFS FotoBOX Aufnahme',
        })
      } else {
        showToast('Teilen wird von diesem Browser nicht unterstützt – nutze stattdessen Speichern.', 'info')
      }
    } catch (e) {
      if (e?.name !== 'AbortError') {
        showToast('Teilen fehlgeschlagen.', 'error')
      }
    }
  }

  return (
    <div
      className="flex h-[100dvh] w-full flex-col overflow-hidden safe-top"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      {/* Hidden file input for photo upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleUploadFile}
        className="hidden"
      />

      {/* Compact Top App Bar (<= 54px height for mobile 15% sticky budget) */}
      <header
        className="flex h-13 shrink-0 items-center justify-between gap-4 border-b px-4 lg:px-6"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
            aria-hidden="true"
          >
            <Camera className="h-4 w-4" />
          </span>
          <span className="truncate font-display text-base font-bold tracking-tight whitespace-nowrap">
            CRAzY FotoBOX
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Eigenes Foto hochladen"
            className="flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 text-xs font-medium transition-colors"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <Upload className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">Foto laden</span>
          </button>

          <button
            type="button"
            onClick={() => setIsThemeOpen(true)}
            title="Design-Theme wechseln"
            aria-label="Design-Theme wechseln"
            className="flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 text-xs font-medium transition-colors"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <Palette className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <span className="hidden sm:inline">Themes</span>
          </button>
        </div>
      </header>

      {/* Main Responsive Workspace: Mobile-First Stack -> Desktop Studio Split */}
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[1fr_380px] xl:grid-cols-[1fr_420px]">
        {/* Primary Camera & Filmstrip Column */}
        <section className="flex min-h-0 flex-col justify-between overflow-hidden">
          {/* Camera Stage */}
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-4 py-3 lg:py-5">
            <div
              onClick={handleFocus}
              className="relative aspect-square w-full max-w-[440px] max-h-[54dvh] lg:max-w-[500px] lg:max-h-[56dvh] overflow-hidden rounded-3xl border shadow-xl"
              style={{
                backgroundColor: '#09090b',
                borderColor: 'var(--border-strong)',
              }}
            >
              <video
                ref={videoRef}
                muted
                autoPlay
                playsInline
                className="h-full w-full object-cover transition-[filter] duration-150"
                style={{
                  transform: isMirrored ? 'rotateY(180deg)' : 'none',
                  filter: liveCssFilter,
                }}
              />

              {/* Focus Reticle */}
              {focusIndicator.visible && (
                <div
                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 h-16 w-16 rounded-xl border-2 transition-opacity"
                  style={{
                    top: focusIndicator.y,
                    left: focusIndicator.x,
                    borderColor: 'var(--accent)',
                  }}
                />
              )}

              {/* Countdown Overlay */}
              {countdown !== null && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/35 backdrop-blur-[2px]">
                  <span className="font-display text-8xl font-extrabold text-white drop-shadow-lg tabular-nums">
                    {countdown}
                  </span>
                </div>
              )}

              {/* Shutter Flash */}
              {didJustSnap && <div className="animate-flash pointer-events-none absolute inset-0 bg-white" />}

              {/* Active Effect Caption Scrim (top-left of viewfinder) */}
              {videoActive && (
                <div className="pointer-events-none absolute left-3 top-3 max-w-[66%] rounded-xl bg-black/55 px-3 py-1.5 text-white backdrop-blur-md">
                  <div className="flex items-center gap-1.5 text-xs font-semibold truncate">
                    <span aria-hidden="true">{activeModeInfo?.emoji}</span>
                    <span className="truncate">{activeModeInfo?.name}</span>
                  </div>
                  {!activeModeInfo?.isInstantFilter && activePreFilter !== 'none' && (
                    <div className="text-[11px] text-white/75 truncate">
                      Vorfilter: {modes[activePreFilter]?.name}
                    </div>
                  )}
                </div>
              )}

              {/* Floating Camera Utility Controls (top-right of viewfinder) */}
              {videoActive && (
                <div className="absolute right-3 top-3 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      toggleCamera()
                    }}
                    title="Kamera wechseln (C)"
                    aria-label="Kamera wechseln"
                    className="flex h-11 w-11 items-center justify-center rounded-xl bg-black/55 text-white backdrop-blur-md transition-colors hover:bg-black/75"
                  >
                    <RefreshCw className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      setIsMirrored((m) => !m)
                    }}
                    title="Spiegeln (M)"
                    aria-label="Spiegeln umschalten"
                    className="flex h-11 w-11 items-center justify-center rounded-xl backdrop-blur-md transition-colors"
                    style={{
                      backgroundColor: isMirrored ? 'var(--accent)' : 'rgba(0,0,0,0.55)',
                      color: isMirrored ? 'var(--accent-contrast)' : '#ffffff',
                    }}
                  >
                    <FlipHorizontal2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      cycleTimer()
                    }}
                    title="Selbstauslöser"
                    aria-label="Selbstauslöser einstellen"
                    className="flex h-11 w-11 flex-col items-center justify-center rounded-xl backdrop-blur-md transition-colors"
                    style={{
                      backgroundColor: timerSeconds > 0 ? 'var(--accent)' : 'rgba(0,0,0,0.55)',
                      color: timerSeconds > 0 ? 'var(--accent-contrast)' : '#ffffff',
                    }}
                  >
                    <Timer className="h-4 w-4" />
                    {timerSeconds > 0 && (
                      <span className="font-mono text-[9px] font-bold leading-none mt-0.5">
                        {timerSeconds}s
                      </span>
                    )}
                  </button>
                </div>
              )}

              {/* Initial Start Camera Overlay */}
              {!videoActive && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center text-white bg-gradient-to-b from-black/55 via-black/70 to-black/85">
                  <div
                    className="flex h-14 w-14 items-center justify-center rounded-2xl"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                  >
                    <Camera className="h-7 w-7" />
                  </div>
                  <div className="space-y-1 max-w-xs">
                    <h1 className="font-display text-xl font-bold text-balance">
                      Kamera starten
                    </h1>
                    <p className="text-xs leading-relaxed text-white/75">
                      {cameraError ||
                        'Wähle Filter für sofortige Farbanpassungen oder verwandle deine Fotos mit über 90 KI-Effekten.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        startVideo()
                      }}
                      className="flex min-h-[46px] items-center gap-2 rounded-xl px-5 text-sm font-semibold transition-transform active:scale-95"
                      style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                    >
                      <Camera className="h-4 w-4" />
                      <span>Kamera aktivieren</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        fileInputRef.current?.click()
                      }}
                      className="flex min-h-[46px] items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 text-sm font-medium text-white backdrop-blur-md transition-colors hover:bg-white/20"
                    >
                      <Upload className="h-4 w-4" />
                      <span>Foto wählen</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Live Pre-Filter Bar (Basic Color Adjustments before applying complex AI effects) */}
            {!activeModeInfo?.isInstantFilter && (
              <div className="w-full max-w-[500px]">
                <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto py-0.5">
                  <span
                    className="flex shrink-0 items-center gap-1 pr-1 text-[11px] font-medium"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    <Sliders className="h-3.5 w-3.5" />
                    Vorfilter:
                  </span>
                  {QUICK_PRE_FILTERS.map((f) => {
                    const active = activePreFilter === f.key
                    return (
                      <button
                        key={f.key}
                        type="button"
                        onClick={() => setPreFilter(f.key)}
                        className="min-h-[34px] shrink-0 whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors"
                        style={{
                          backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-surface)',
                          borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                          color: active ? 'var(--accent)' : 'var(--text-secondary)',
                        }}
                      >
                        {f.label}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Desktop Shutter Bar */}
            <div className="hidden lg:flex items-center gap-4 pt-1">
              <button
                type="button"
                onClick={triggerShutter}
                disabled={countdown !== null}
                aria-label="Foto aufnehmen"
                title="Auslösen (Leertaste)"
                className="group relative flex h-16 w-16 items-center justify-center rounded-full border-4 transition-transform active:scale-90 disabled:opacity-60"
                style={{
                  borderColor: 'var(--accent)',
                  backgroundColor: 'var(--bg-surface)',
                }}
              >
                <span
                  className="h-12 w-12 rounded-full transition-transform group-hover:scale-95"
                  style={{ backgroundColor: 'var(--accent)' }}
                />
              </button>
              <div className="text-left">
                <div className="text-sm font-semibold">{activeModeInfo?.name}</div>
                <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {activeModeInfo?.isInstantFilter
                    ? 'Sofort-Filter · Leertaste zum Auslösen'
                    : 'KI-Effekt · Leertaste zum Auslösen'}
                </div>
              </div>
            </div>
          </div>

          {/* Desktop Filmstrip Gallery */}
          <div
            className="hidden lg:flex h-32 shrink-0 items-center gap-4 border-t px-6"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="no-scrollbar flex flex-1 items-center gap-3 overflow-x-auto py-2">
              {photos.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Deine aufgenommenen Fotos erscheinen hier. Wähle rechts einen Filter oder KI-Effekt und drücke den Auslöser.
                </p>
              ) : (
                photos.map((photo) => (
                  <GalleryThumbnail
                    key={photo.id}
                    photo={photo}
                    onSelect={setFocusedId}
                    onDelete={deletePhoto}
                    onRetry={retryPhoto}
                  />
                ))
              )}
            </div>

            <GalleryActions
              hasReadyPhotos={readyPhotos.length > 0}
              gifInProgress={gifInProgress}
              onDownloadZip={downloadAllAsZip}
              onShowPreview={showGifPreview}
              onMakeGif={makeGif}
            />
          </div>

          {/* Mobile Ergonomic Thumb-Zone Dock */}
          <div
            className="flex lg:hidden shrink-0 items-center justify-between gap-3 border-t px-4 py-2.5 safe-bottom"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            {/* Left: Effects & Filters Sheet Trigger */}
            <button
              type="button"
              onClick={() => setIsMobileEffectsOpen(true)}
              className="flex min-h-[48px] flex-1 items-center gap-2 overflow-hidden rounded-2xl border px-3 text-left transition-colors active:scale-[0.98]"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <Sparkles className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                  {activeModeInfo?.name}
                </div>
                <div className="truncate text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  {activeModeInfo?.category || 'Effekte'}
                </div>
              </div>
            </button>

            {/* Center: Tactile Shutter */}
            <button
              type="button"
              onClick={triggerShutter}
              disabled={countdown !== null}
              aria-label="Foto aufnehmen"
              className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-4 transition-transform active:scale-90 disabled:opacity-60"
              style={{
                borderColor: 'var(--accent)',
                backgroundColor: 'var(--bg-surface)',
              }}
            >
              <span
                className="h-12 w-12 rounded-full"
                style={{ backgroundColor: 'var(--accent)' }}
              />
            </button>

            {/* Right: Gallery Sheet Trigger */}
            <button
              type="button"
              onClick={() => setIsMobileGalleryOpen(true)}
              className="flex min-h-[48px] flex-1 items-center justify-end gap-2.5 overflow-hidden rounded-2xl border px-3 transition-colors active:scale-[0.98]"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="min-w-0 text-right">
                <div className="truncate text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Galerie
                </div>
                <div className="font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  {photos.length} {photos.length === 1 ? 'Bild' : 'Bilder'}
                </div>
              </div>
              {latestThumb ? (
                <img
                  src={latestThumb}
                  alt="Letzte Aufnahme"
                  referrerPolicy="no-referrer"
                  className="h-9 w-9 shrink-0 rounded-lg object-cover border"
                  style={{ borderColor: 'var(--border-subtle)' }}
                />
              ) : (
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                  style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-muted)' }}
                >
                  <Images className="h-4 w-4" />
                </span>
              )}
            </button>
          </div>
        </section>

        {/* Desktop Always-Open Studio Sidebar */}
        <aside
          className="hidden lg:flex min-h-0 flex-col border-l"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <EffectBrowser
            activeMode={activeMode}
            onSelectMode={(key) => setMode(key)}
            customPrompt={customPrompt}
            onChangeCustomPrompt={setCustomPrompt}
          />
        </aside>
      </div>

      {/* Mobile Effects & Filters Bottom Sheet */}
      {isMobileEffectsOpen && (
        <div className="fixed inset-0 z-50 flex items-end lg:hidden">
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-xs animate-fade-in"
            onClick={() => setIsMobileEffectsOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-label="Effekte und Filter"
            className="relative z-10 flex h-[82dvh] w-full flex-col rounded-t-3xl border-t shadow-2xl animate-sheet-up safe-bottom"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="mx-auto mt-3 h-1 w-10 shrink-0 rounded-full" style={{ backgroundColor: 'var(--border-strong)' }} />
            <EffectBrowser
              activeMode={activeMode}
              onSelectMode={(key, shouldClose) => {
                setMode(key)
                if (shouldClose) setIsMobileEffectsOpen(false)
              }}
              customPrompt={customPrompt}
              onChangeCustomPrompt={setCustomPrompt}
              onClose={() => setIsMobileEffectsOpen(false)}
              isMobileSheet
            />
          </div>
        </div>
      )}

      {/* Mobile Gallery Bottom Sheet */}
      <MobileGallerySheet
        isOpen={isMobileGalleryOpen}
        onClose={() => setIsMobileGalleryOpen(false)}
        photos={photos}
        gifInProgress={gifInProgress}
        onSelect={setFocusedId}
        onDelete={deletePhoto}
        onRetry={retryPhoto}
        onDownloadZip={downloadAllAsZip}
        onShowPreview={showGifPreview}
        onMakeGif={makeGif}
      />

      {/* Theme Switcher Modal/Popover */}
      <ThemeMenu
        isOpen={isThemeOpen}
        onClose={() => setIsThemeOpen(false)}
        activeTheme={theme}
        onSelectTheme={setTheme}
      />

      {/* Photo Lightbox & GIF Preview Modal */}
      <PhotoModal
        focusedPhoto={focusedPhoto}
        gifUrl={gifUrl}
        isPreviewingGif={isPreviewingGif}
        previewImage={previewImage}
        onClose={() => {
          hideGif()
          setFocusedId(null)
        }}
        onDownload={downloadImage}
        onShare={shareImage}
        onCreateGifFromPreview={() => {
          hideGifPreview()
          makeGif()
        }}
      />

      {/* In-App Toast Notification */}
      {toast && (
        <div className="pointer-events-none fixed inset-x-4 top-16 z-50 flex justify-center">
          <div
            role="status"
            className="pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl border px-4 py-3 text-xs font-medium shadow-xl animate-sheet-up"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: toast.type === 'error' ? '#ef4444' : 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
          >
            <span className="leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={clearToast}
              aria-label="Hinweis schließen"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
              style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
