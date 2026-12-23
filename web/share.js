import {captioned, silenceImage, silenceLabel} from './png.js'
import {tr} from './language.js'

const SITE_URL = 'https://sai8951.github.io/sonus-pictus/'

export function postText(title) {
  const name = title.trim().replace(/[\r\n]+/g, ' ')
  const quoted = name.startsWith('『') && name.endsWith('』') ? name : '『' + name + '』'
  return [quoted, SITE_URL, '#SonusPictus Play now!'].join('\n')
}

function safeTitle(value) {
  let stem = value.normalize("NFC")
    .replace(/[\p{Bidi_Control}\u200b\u2060\ufeff]/gu, "")
    .replace(/[<>:"/\\|?*\p{Cc}\u2028\u2029]/gu, "_")
    .trim()
    .replace(/(?:\.png\s*)+$/iu, "")
    .replace(/^[. ]+/u, "");
  if (/^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³]) *(?:\.|$)/iu.test(stem)) stem = "_" + stem;

  // Reserve four bytes for the fixed extension without splitting UTF-8 characters.
  const bytes = new TextEncoder().encode(stem);
  if (bytes.length > 251) stem = new TextDecoder().decode(bytes.subarray(0, 251), { stream: true });
  return stem.replace(/[. ]+$/u, "").replace(/(?:\.png\s*)+$/iu, "").trim();
}

// Without artwork the caller is explicitly displaying the silent-input result.
export function mountShare(parent, {title = '', png} = {}) {
  if (png && png.type !== 'image/png') throw new TypeError('Expected image/png')
  const panel = document.createElement('section')
  panel.className = 'share gallery'
  const hint = '<p class="save-hint"><span data-t="作品をクリックして原寸保存|Click to save at full size"></span><span data-t="作品を長押しして原寸保存|Touch and hold to save at full size"></span></p>'
  panel.innerHTML = `
    <div class="gallery-heading">
      <h2 id="gallery-title" data-t="あなたの作品|Your Artwork"></h2>
      ${hint}
    </div>
    <div class="art-frame">
      <img id="art" style="width:100%;max-width:100%;height:auto" tabindex="0" role="button">
    </div>
    <div class="art-caption">
      <div class="caption-text">
            <label id="filename" class="art-title filename">
              <span class="title-stem">
                <input id="art-title" type="text" maxlength="251" size="1" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" aria-label="作品名を編集（拡張子を除く）" >
              </span>
              <span class="extension" aria-hidden="true">.png</span>
              <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">
                <path d="m4 16-1 5 5-1L21 7a2 2 0 0 0 0-3l-1-1a2 2 0 0 0-3 0L4 16Z M15 5l4 4 M4 16l4 4"/>
              </svg>
            </label>
        <p class="caption-detail"></p>
      </div>
      <button class="primary" id="open-share" aria-haspopup="dialog">
        <span data-t="保存 / シェア|Save / Share"></span>
            <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 15V2m-5 5 5-5 5 5M6 10H3v11h18V10h-3"/>
            </svg>
      </button>
    </div>
    <dialog aria-labelledby="share-heading">
      <div><h2 id="share-heading" data-t="保存 / シェア|Save / Share"></h2>
      <button id="close" data-t="閉じる|Close"></button></div>
      <img style="max-width:100%;height:auto" id="preview" role="button" tabindex="0" hidden>
      ${hint}
      <label for="post" data-t="投稿文|Post preview"></label>
      <textarea id="post" rows="3" readonly></textarea>
      <div>
        <button class="primary" id="copy" data-t="投稿文をコピー|Copy post"></button>
        <button id="share" data-t="画像を共有|Share image"></button>
        <a id="x" target="_blank" rel="noopener noreferrer" data-t="Xでシェア|Share on X"></a>
      </div>
      <small data-t="Xには保存した画像を添付してください。|Attach the saved image to your post on X."></small>
      <p role="status"></p>
    </dialog>`
  parent.append(panel)
  for (const el of panel.querySelectorAll('[data-t]')) el.textContent = tr(el.dataset.t)
  const get = selector => panel.querySelector(selector)
  const input = get('#art-title'), post = get('#post'), dialog = get('dialog')
  const art = get('#art'), preview = get('#preview'), status = get('[role=status]')
  const original = png && URL.createObjectURL(png)
  let file, previewURL, generation = 0
  art.onload = () => { get(".caption-detail").textContent = art.naturalWidth + " × " + art.naturalHeight + " (px)" }
  const name = () => input.value === input.defaultValue ? input.defaultValue : safeTitle(input.value) || input.defaultValue
  function filename(suffix) {
    const chars = Array.from(safeTitle(name()).replace(/[\\/:*?"<>|]/g, '_'))
    while (new TextEncoder().encode(chars.join('')).length > 235) chars.pop()
    return chars.join('') + suffix + '.png'
  }
  function saveImage(image, suffix) {
    image.onclick = () => {
      const link = document.createElement('a')
      link.href = image.src
      link.download = filename(suffix)
      link.click()
    }
    image.onkeydown = e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); image.click() }
    }
  }
  saveImage(art, '')
  saveImage(preview, '-share')
  function update() {
    input.parentElement.dataset.title = input.value
    post.value = postText(name())
    get('#x').href = 'https://x.com/intent/tweet?text=' + encodeURIComponent(post.value)
    status.textContent = ''
  }
  function refresh() {
    const edited = input.value !== input.defaultValue
    input.defaultValue = safeTitle(title) || (original ? tr('無題|Untitled') : silenceLabel())
    if (!edited) input.value = input.defaultValue
    input.setAttribute('aria-label', tr('作品名を編集（拡張子を除く）|Edit the artwork title without the file extension'))
    art.src = original || silenceImage()
    art.alt = original ? tr('作品を保存|Save artwork') : silenceLabel()
    preview.alt = tr('作品名入りの画像を保存|Save titled image')
    update()
  }
  input.oninput = update
  let beforeEdit
  input.onfocus = () => { beforeEdit = input.value }
  input.onblur = () => { input.value = name(); update() }
  input.onkeydown = e => {
    if (e.isComposing) return
    if (e.key === 'Escape') input.value = beforeEdit
    if (e.key === 'Escape' || e.key === 'Enter') input.blur()
  }
  document.addEventListener('languagechange', refresh)
  refresh()
  function release() {
    generation++
    if (previewURL) URL.revokeObjectURL(previewURL)
    previewURL = file = undefined
    preview.hidden = true
    preview.removeAttribute('src')
  }
  get('#close').onclick = () => dialog.close()
  dialog.onclose = release
  get('#open-share').onclick = async () => {
    const id = ++generation
    get('#share').hidden = true
    status.textContent = tr('画像を準備中…|Preparing image…')
    dialog.showModal()
    try {
      const blob = await captioned(art, name(), SITE_URL)
      if (generation !== id || !dialog.open) return
      file = new File([blob], filename('-share'), {type:'image/png'})
      previewURL = URL.createObjectURL(file)
      preview.src = previewURL
      preview.hidden = false
      status.textContent = ''
      get('#share').hidden = !(navigator.share && navigator.canShare?.({files:[file], text:post.value}))
    } catch {
      if (generation === id) status.textContent = tr('画像を準備できませんでした。|Could not prepare image.')
    }
  }
  get('#copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(post.value)
      status.textContent = tr('コピーしました。|Copied.')
    } catch {
      post.focus()
      post.select()
      status.textContent = tr('選択した投稿文をコピーしてください。|Copy the selected text.')
    }
  }
  get('#share').onclick = async () => {
    try { await navigator.share({text:post.value, files:[file]}) }
    catch (e) {
      if (e.name !== 'AbortError') status.textContent = tr('画像を保存して投稿に添付してください。|Save and attach the image manually.')
    }
  }
  return () => {
    document.removeEventListener('languagechange', refresh)
    release()
    if (original) URL.revokeObjectURL(original)
    panel.remove()
  }
}
