(() => {
  const zoomKey = 'hfs_page_zoom'
  const config = HFS.getPluginConfig?.() || {}
  const normalizeZoom = val => {
    const n = parseFloat(val)
    if (!Number.isFinite(n)) return null
    return Math.min(1.5, Math.max(0.5, n)).toFixed(1)
  }
  let zoom = normalizeZoom(localStorage.getItem(zoomKey)) || '1.0'

  // Keep the zoom value available to CSS (used to compensate zoomed player offsets).
  const setZoomVars = val => {
    document.documentElement.style.zoom = val
    document.documentElement.style.setProperty('--page-scale-zoom', val)
    document.documentElement.classList.toggle('page-scale-zoomed', Math.abs(parseFloat(val) - 1) > 0.001)
  }

  const applyZoom = val => {
    const next = normalizeZoom(val)
    if (!next) return
    zoom = next
    setZoomVars(zoom)
    localStorage.setItem(zoomKey, zoom)
  }

  const insertZoomControls = () => {
    const themeSelect = document.getElementById('option-theme')
    if (!themeSelect || document.getElementById('zoom-control')) return

    const control = document.createElement('div')
    control.id = 'zoom-control'
    control.style.display = 'flex'
    control.style.gap = '0.4em'
    control.style.flexWrap = 'wrap'
    control.style.alignItems = 'center'
    control.style.marginTop = '1em'

    const label = document.createElement('label')
    label.textContent = 'Scale:'

    const minusBtn = document.createElement('button')
    minusBtn.textContent = '-'
    minusBtn.addEventListener('click', () => {
      const newZoom = Math.max(0.5, parseFloat(zoom) - 0.1).toFixed(1)
      applyZoom(newZoom)
    })

    const plusBtn = document.createElement('button')
    plusBtn.textContent = '+'
    plusBtn.addEventListener('click', () => {
      const newZoom = Math.min(1.5, parseFloat(zoom) + 0.1).toFixed(1)
      applyZoom(newZoom)
    })

    const resetBtn = document.createElement('button')
    resetBtn.textContent = '1.0'
    resetBtn.title = 'Reset scale to 1.0'
    resetBtn.setAttribute('aria-label', 'Reset scale to 1.0')
    resetBtn.addEventListener('click', () => {
      applyZoom('1.0')
    })

    control.append(label, minusBtn, resetBtn, plusBtn)
    themeSelect.parentNode.insertBefore(control, themeSelect.nextSibling)
  }

  // apply zoom on load
  setZoomVars(zoom)

  // apply max-width from the plugin configuration
  const maxWidth = typeof config.maxWidth === 'string' ? config.maxWidth.trim() : ''
  if (maxWidth && (!window.CSS || !CSS.supports || CSS.supports('max-width', maxWidth)))
    document.documentElement.style.setProperty('--page-scale-max-width', maxWidth)

  // load the active font: custom (cached in storage) or the bundled font.ttf
  const loadFont = () => {
    if (window.__FONT_LOADED__) return
    window.__FONT_LOADED__ = true

    let fontPath = (HFS.getPluginPublic?.() || '/~/plugins/Page-scale-custom/') + 'font.ttf'
    if (config.fontVersion) fontPath += '?v=' + encodeURIComponent(config.fontVersion)

    // Preload the font to avoid FOUT (Flash of Unstyled Text)
    const preloadLink = document.createElement('link')
    preloadLink.rel = 'preload'
    preloadLink.href = fontPath
    preloadLink.as = 'font'
    preloadLink.crossOrigin = 'anonymous'
    document.head.appendChild(preloadLink)

    const font = new FontFace('CustomFont', `url("${fontPath}")`, {
      display: 'swap' // Use swap to avoid blocking rendering
    })

    font.load().then(loadedFont => {
      document.fonts.add(loadedFont)
      const style = document.createElement('style')
      style.innerHTML = `
        body, input, textarea, select, button {
          font-family: 'CustomFont', sans-serif !important;
        }
      `
      document.head.appendChild(style)
      localStorage.setItem('fontLoaded', '1')
    }).catch(err => console.error("Failed to load custom font:", err))
  }

  // Off means native browser font; on means bundled font.ttf or the selected font.
  if (config.enableFont) loadFont()

  // observe DOM changes to insert controls dynamically
  const observer = new MutationObserver(() => insertZoomControls())
  observer.observe(document.body, { childList: true, subtree: true })

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => insertZoomControls())
  } else {
    insertZoomControls()
  }
})()
