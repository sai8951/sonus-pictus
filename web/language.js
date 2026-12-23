export function tr(pair) {
  const [ja, en] = pair.split('|')
  return document.documentElement.lang === 'en' ? en ?? ja : ja
}

export function language(lang) {
  document.documentElement.lang = lang
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = tr(el.dataset.t)
  for (const id of ['ja','en']) document.getElementById(id).setAttribute('aria-pressed', id === lang)
  document.dispatchEvent(new Event('languagechange'))
}
