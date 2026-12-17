import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export function BeeMark({ size = 34 }: { size?: number }) {
  return <Svg width={size} height={size} viewBox="0 0 40 40">
    <Path d="M20 2.5 36 11.7v16.6L20 37.5 4 28.3V11.7L20 2.5Z" fill="#236e4b" />
    <Path d="M12 15h16M12 20h16M14 25h12" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
  </Svg>;
}

export type BeeIconName = 'overview' | 'hives' | 'inspect' | 'move' | 'apiary' | 'camera' | 'pin' | 'arrow' | 'check' | 'cloud';
export function BeeIcon({ name, size = 20, color = '#244634' }: { name: BeeIconName; size?: number; color?: string }) {
  const common = { stroke: color, strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  return <Svg width={size} height={size} viewBox="0 0 24 24">
    {name === 'overview' && <><Path {...common} d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-6v-7h-4v7H4a1 1 0 0 1-1-1V10Z" /></>}
    {name === 'hives' && <><Path {...common} d="M4 8h16M6 8V5h12v3M5 8v11h14V8M9 12h6m-6 3h6" /><Path {...common} d="M8 5V3m8 2V3" /></>}
    {name === 'inspect' && <><Path {...common} d="M4 5h16v14H4zM8 3v4m8-4v4M7 12l3 3 7-7" /></>}
    {name === 'move' && <><Path {...common} d="M4 7h12m0 0-4-4m4 4-4 4M20 17H8m0 0 4-4m-4 4 4 4" /></>}
    {name === 'apiary' && <><Path {...common} d="m12 2 8 4.5v9L12 20l-8-4.5v-9L12 2Z" /><Path {...common} d="M8 9h8m-8 3h8m-7 3h6" /></>}
    {name === 'camera' && <><Path {...common} d="M4 7h4l1.5-2h5L16 7h4v12H4z" /><Circle {...common} cx="12" cy="13" r="3.5" /></>}
    {name === 'pin' && <><Path {...common} d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z" /><Circle {...common} cx="12" cy="10" r="2.2" /></>}
    {name === 'arrow' && <><Path {...common} d="M5 12h14m-6-6 6 6-6 6" /></>}
    {name === 'check' && <><Path {...common} d="m5 12 4.5 4.5L19 7" /></>}
    {name === 'cloud' && <><Path {...common} d="M7 18h10a4 4 0 0 0 .5-8A5.5 5.5 0 0 0 7 8.5 4.8 4.8 0 0 0 7 18Z" /><Path {...common} d="M12 12v7m-3-3 3 3 3-3" /></>}
  </Svg>;
}
