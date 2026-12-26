import { describe, expect, it } from 'vitest'
import { THEMES, CUSTOM_THEMES, isTheme, isDarkTheme, themeColor } from './themes'
import { paletteStyle } from './applyTheme'
import { THEME_TONES } from './themeTones'
import { restoreWorkspace } from './api'

describe('application themes',()=>{
  it('provides three standard and eight distinct custom choices',()=>{
    expect(THEMES).toHaveLength(11)
    expect(new Set(CUSTOM_THEMES.map(theme=>themeColor('#75e9f5',theme))).size).toBe(8)
    expect(new Set(CUSTOM_THEMES.map(theme=>themeColor('#0c2034',theme))).size).toBe(8)
  })
  it('restores every saved theme and rejects unknown values',()=>{
    for(const theme of THEMES)expect(restoreWorkspace({theme}).theme).toBe(theme)
    expect(restoreWorkspace({theme:'invalid'}).theme).toBe('system')
    expect(isTheme(null)).toBe(false)
  })
  it('handles light, dark, system and custom dark palettes',()=>{
    expect(isDarkTheme('system',true)).toBe(true)
    expect(isDarkTheme('system',false)).toBe(false)
    expect(isDarkTheme('light',true)).toBe(false)
    for(const theme of CUSTOM_THEMES)expect(isDarkTheme(theme,false)).toBe(true)
  })
  it('preserves status colors, neutrals, and original opacity',()=>{
    for(const theme of CUSTOM_THEMES){
      for(const color of ['#ff9a9f','#70e6bb','#ffcf82','#ffffff','#0009'])expect(themeColor(color,theme)).toBe(color)
      expect(themeColor('#8cebf580',theme)).toContain('/ 0.5020)')
    }
  })
  it('creates scoped palette declarations covering all registered UI tokens',()=>{
    for(const theme of CUSTOM_THEMES){
      const css=paletteStyle(theme)
      expect(css.startsWith(`html[data-app-theme="${theme}"]{`)).toBe(true)
      expect(css).toContain('--qa-tone-65e6f5:')
      expect(css.match(/--qa-tone-/g)?.length).toBe(THEME_TONES.length)
      expect(css).not.toContain('NaN')
    }
  })
})
