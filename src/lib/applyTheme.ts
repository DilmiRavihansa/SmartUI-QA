import type { ApplicationTheme, CustomTheme } from './themes'
import { isCustomTheme, isDarkTheme, themeColor } from './themes'
import { THEME_TONES } from './themeTones'

const palettes = new Map<CustomTheme,string>()
export function paletteStyle(theme:CustomTheme):string {
  const cached=palettes.get(theme)
  if(cached)return cached
  const css=`html[data-app-theme="${theme}"]{${THEME_TONES.map(t=>`--qa-tone-${t}:${themeColor('#'+t,theme)};`).join('')}}`
  palettes.set(theme,css)
  return css
}
/** Apply only shell/UI colors. Evidence image pixels, annotation colors, and report paper do not get filters. */
export function applyApplicationTheme(theme:ApplicationTheme,systemDark:boolean) {
  const root=document.documentElement
  root.classList.toggle('dark',isDarkTheme(theme,systemDark))
  root.dataset.appTheme=theme
  root.style.colorScheme=isDarkTheme(theme,systemDark)?'dark':'light'
  let style=document.getElementById('smartui-theme-palette') as HTMLStyleElement|null
  if(isCustomTheme(theme)){
    if(!style){style=document.createElement('style');style.id='smartui-theme-palette';document.head.append(style)}
    style.textContent=paletteStyle(theme)
  }else style?.remove()
}
