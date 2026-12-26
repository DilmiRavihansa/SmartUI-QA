export const THEMES = ['system','light','dark','aurora','emerald','ember','glacier','obsidian','rose','lime','titanium'] as const
export type ApplicationTheme = typeof THEMES[number]
export const CUSTOM_THEMES = ['aurora','emerald','ember','glacier','obsidian','rose','lime','titanium'] as const
export type CustomTheme = typeof CUSTOM_THEMES[number]
export const isTheme = (value: unknown):value is ApplicationTheme => typeof value==='string' && THEMES.some(theme=>theme===value)
export const isCustomTheme = (value: ApplicationTheme):value is CustomTheme => CUSTOM_THEMES.some(theme=>theme===value)
export const isDarkTheme = (theme:ApplicationTheme,systemDark:boolean) => theme==='dark'||isCustomTheme(theme)||(theme==='system'&&systemDark)

/** Each custom palette has its own surface and accent hues; semantic status colors remain unchanged. */
export const PALETTES:Record<CustomTheme,{name:string;surfaceHue:number;accentHue:number;surfaceSaturation:number;accentSaturation:number;accentLift:number;description:string}> = {
  aurora:{name:'Aurora Violet',surfaceHue:260,accentHue:276,surfaceSaturation:.78,accentSaturation:1,accentLift:.13,description:'Violet glass, lavender light and midnight surfaces'},
  emerald:{name:'Emerald Matrix',surfaceHue:162,accentHue:153,surfaceSaturation:.75,accentSaturation:1,accentLift:0,description:'Deep forest glass and luminous mint accents'},
  ember:{name:'Solar Ember',surfaceHue:12,accentHue:22,surfaceSaturation:.70,accentSaturation:.96,accentLift:.025,description:'Warm charcoal, copper and glowing coral'},
  glacier:{name:'Glacier Blue',surfaceHue:222,accentHue:214,surfaceSaturation:.85,accentSaturation:1,accentLift:.035,description:'Deep cobalt panels and electric blue accents'},
  obsidian:{name:'Obsidian Gold',surfaceHue:40,accentHue:43,surfaceSaturation:.24,accentSaturation:.95,accentLift:0,description:'Graphite black, warm metallic gold and soft light'},
  rose:{name:'Neon Rose',surfaceHue:322,accentHue:330,surfaceSaturation:.65,accentSaturation:1,accentLift:.11,description:'Midnight plum, luminous pink and rose glass'},
  lime:{name:'Lime Circuit',surfaceHue:95,accentHue:78,surfaceSaturation:.42,accentSaturation:.98,accentLift:0,description:'Dark olive graphite and electric chartreuse'},
  titanium:{name:'Titanium Silver',surfaceHue:215,accentHue:210,surfaceSaturation:.09,accentSaturation:.12,accentLift:.07,description:'Monochrome graphite, brushed silver and soft white'},
}

/** Remap the original blue/cyan UI colors while retaining the original lightness and alpha. */
export function themeColor(raw:string,theme:CustomTheme):string {
  const hex=raw.replace(/^#/,'')
  const full=hex.length===3||hex.length===4?hex.split('').map(c=>c+c).join(''):hex
  if(!/^(?:[0-9a-f]{6}|[0-9a-f]{8})$/i.test(full))return raw
  const [r,g,b]=[0,2,4].map(i=>parseInt(full.slice(i,i+2),16)/255)
  const max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min,l=(max+min)/2
  if(d===0)return raw
  const s=d/(1-Math.abs(2*l-1))
  const h=60*((max===r?(g-b)/d:max===g?(b-r)/d+2:(r-g)/d+4)+6)%360
  // Keep neutrals, reds, warning yellows and success greens as originally defined.
  if(h<174||h>236||s<.12)return raw
  const p=PALETTES[theme]
  const blend=Math.max(0,Math.min(1,(l-.34)/.23))
  const hue=p.surfaceHue+(p.accentHue-p.surfaceHue)*blend+(h-202)*.18
  const saturation=s*(p.surfaceSaturation+(p.accentSaturation-p.surfaceSaturation)*blend)
  const lightness=Math.min(.98,l+(s>=.35?p.accentLift*blend:0))
  const alpha=full.length===8?parseInt(full.slice(6),16)/255:1
  return `hsl(${((hue%360+360)%360).toFixed(2)} ${(Math.min(1,saturation)*100).toFixed(2)}% ${(lightness*100).toFixed(2)}% / ${alpha.toFixed(4)})`
}
