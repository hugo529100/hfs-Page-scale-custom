exports.version = 2.5
exports.description = "Accessibility helper that lets users customize max-width and fonts for better readability."
exports.apiRequired = 14.0
exports.frontend_js = 'main.js'
exports.frontend_css = 'style.css'
exports.repo = "hugo529100/hfs-Page-scale-custom"

const path = require('path')

// Bundled font, used whenever no custom font is selected.
const BUILTIN_FONT = path.join(__dirname, 'public', 'font.ttf')

exports.config = {
  maxWidth: {
    type: 'string',
    label: 'Max width',
    defaultValue: '220em',
    frontend: true,
    helperText: 'E.g. 100em, 1200px'
  },
  enableFont: {
    type: 'boolean',
    label: 'Enable custom font',
    defaultValue: false,
    frontend: true,
    helperText: 'Turn on to use the bundled font.ttf or the selected font file. When off, the browser native font is used.'
  },
  fontFile: {
    type: 'real_path',
    label: 'Font File',
    files: true,
    folders: false,
    defaultPath: path.join(__dirname, 'public'),
    defaultValue: BUILTIN_FONT,
    fileMask: '*.ttf|*.otf|*.woff|*.woff2',
    showIf: values => values.enableFont,
    helperText: 'Defaults to the bundled font.ttf. Clearing this field also falls back to the bundled font.ttf. The selected font is cached in the plugin storage folder.'
  }
}

exports.init = async api => {
  const fs = api.require('fs/promises')
  const storageDir = api.storageDir || path.join(__dirname, 'storage')
  const cacheFile = path.join(storageDir, 'font.ttf')

  let cachedFontActive = false
  let builtinRevision = 0
  let fontRevision = 0

  try {
    builtinRevision = Math.round((await fs.stat(BUILTIN_FONT)).mtimeMs)
  } catch (err) {
    api.log('Built-in font not found:', BUILTIN_FONT, err)
  }
  fontRevision = builtinRevision

  // Copy the selected font into storage, so the plugin folder can be updated
  // without losing the user's choice. The public route below serves it.
  async function syncFont(enableFont, fontFile) {
    if (!enableFont || !fontFile) {
      cachedFontActive = false
      fontRevision = builtinRevision
      await fs.rm(cacheFile, { force: true }).catch(() => {})
      return
    }
    try {
      await fs.mkdir(storageDir, { recursive: true })
      const [src, dst] = await Promise.allSettled([
        fs.readFile(fontFile),
        fs.readFile(cacheFile)
      ])
      if (src.status !== 'fulfilled') throw src.reason
      if (dst.status !== 'fulfilled' || !src.value.equals(dst.value))
        await fs.writeFile(cacheFile, src.value)
      const stat = await fs.stat(cacheFile)
      cachedFontActive = true
      fontRevision = Math.round(stat.mtimeMs)
    } catch (err) {
      cachedFontActive = false
      fontRevision = builtinRevision
      api.log('Error handling font file:', err)
    }
  }

  let last = {
    enableFont: api.getConfig('enableFont'),
    fontFile: api.getConfig('fontFile'),
  }
  await syncFont(last.enableFont, last.fontFile)

  api.subscribeConfig(['enableFont', 'fontFile'], values => {
    if (values.enableFont === last.enableFont && values.fontFile === last.fontFile) return
    last = { enableFont: values.enableFont, fontFile: values.fontFile }
    void syncFont(values.enableFont, values.fontFile)
  })

  // Serve the active font. The route overrides the static public/font.ttf.
  api.registerPublicRoute('font.ttf', async ctx => {
    try {
      const file = cachedFontActive ? cacheFile : BUILTIN_FONT
      const data = await fs.readFile(file)
      ctx.type = getFontMime(data)
      ctx.set('Cache-Control', 'public, max-age=31536000, immutable')
      ctx.body = data
    } catch (err) {
      api.log('Error serving font:', err)
      ctx.status = 404
    }
  })

  return {
    onFrontendConfig(config) {
      return { ...config, fontVersion: String(fontRevision) }
    }
  }
}

function getFontMime(data) {
  const sig = data.subarray(0, 4).toString('latin1')
  if (sig === 'wOF2') return 'font/woff2'
  if (sig === 'wOFF') return 'font/woff'
  if (sig === 'OTTO') return 'font/otf'
  return 'font/ttf'
}
