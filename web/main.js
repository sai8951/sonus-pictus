import {language} from './language.js'

if (new URLSearchParams(location.search).get('preview') === 'share') {
  location.replace('./public/?preview=share')
} else {
  for (const id of ['ja','en']) document.getElementById(id).onclick = () => language(id)
  language('ja')
  await import('./app.js')
  language(document.documentElement.lang)
}
