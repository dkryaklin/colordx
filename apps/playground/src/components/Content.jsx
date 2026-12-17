import { SectionHead, CodeBlock } from './ui.jsx';

export function ToolsGrid() {
  const tools = [
    { to: '/palette', title: 'Palette', desc: 'a ramp, harmonies and mixes from one seed, exported to CSS, Tailwind or JSON.' },
    { to: '/contrast', title: 'Contrast', desc: 'WCAG and APCA scores for a pair, a fix that keeps the hue, and a color blindness check for status colors.' },
    { to: '/theme', title: 'Theme', desc: 'light and dark themes from three seeds, with every text pair checked and shadcn variable names.' },
  ];
  return (
    <ul className="tool-list">
      {tools.map((t) => (
        <li key={t.to}>
          <a href={t.to}>{t.title}</a>: {t.desc}
        </li>
      ))}
    </ul>
  );
}

export function GettingStarted() {
  const convert = `import { colordx } from '@colordx/core';

const color = colordx('#ff6b35');
color.toHex()           // '#ff6b35'
color.toRgbString()     // 'rgb(255 107 53)'
color.toHslString()     // 'hsl(16.04 100% 60.39%)'
color.toOklchString()   // 'oklch(0.70452 0.19259 39.23078)'
color.lighten(0.1).toHex()   // '#ff9068'  HSL
color.lighten(0.1, { space: 'oklch' }).toHex()   // '#ff8c58'  OKLCH, an even step`;
  const gamut = `import { colordx, inGamutSrgb } from '@colordx/core';

inGamutSrgb('oklch(0.5 0.4 180)')   // false
colordx('oklch(0.5 0.4 180)').toHex()                     // '#00986c'  clipped, like a browser
colordx('oklch(0.5 0.4 180)').mapSrgb().toOklchString()   // 'oklch(0.50903 0.09378 177.85846)'  CSS Color 4`;
  const plugins = `import { colordx, extend } from '@colordx/core';
import a11y from '@colordx/core/plugins/a11y';
import cvd from '@colordx/core/plugins/cvd';
import mix from '@colordx/core/plugins/mix';
import p3 from '@colordx/core/plugins/p3';

extend([a11y, cvd, mix, p3]);

colordx('#777').contrast('#fff')          // 4.47
colordx('#777').fixContrast('#fff')       // Colordx at 4.5, same hue
colordx('#ff0000').toP3String()           // 'color(display-p3 0.9175 0.2003 0.1386)'
colordx('#ff0000').mixOklch('#0000ff').mapSrgb().toHex()   // '#b700be'  like color-mix(in oklch)
colordx('#ff0000').simulate('deuteranopia', 0.5).toHex()   // '#c37600'  half severity`;
  const fn = `import { parseHex, rgbToHex, rgbToOklch } from '@colordx/core/fn';

parseHex('#ff0000')                          // { r: 255, g: 0, b: 0, alpha: 1 }
rgbToHex({ r: 255, g: 0, b: 0, alpha: 0.5 }) // '#ff000080'
rgbToOklch(parseHex('#ff0000'))              // unrounded { l, c, h, alpha }`;
  return (
    <>
      <SectionHead
        title="Use the library"
        desc="@colordx/core is 9.2 KB gzipped, has no dependencies, ships its own types and tree-shakes. Plugins add the rest, one import each."
      />
      <div className="gs-steps">
        <div className="gs-step">
          <div className="gs-step-label">Install</div>
          <CodeBlock code="npm install @colordx/core" />
        </div>
        <div className="gs-step">
          <div className="gs-step-label">Convert and adjust</div>
          <CodeBlock code={convert} />
        </div>
        <div className="gs-step">
          <div className="gs-step-label">Gamut</div>
          <CodeBlock code={gamut} />
        </div>
        <div className="gs-step">
          <div className="gs-step-label">Plugins</div>
          <CodeBlock code={plugins} />
        </div>
        <div className="gs-step">
          <div className="gs-step-label">Plain functions · 0.7 KB</div>
          <CodeBlock code={fn} />
        </div>
      </div>
      <div className="cli-links">
        <a href="https://github.com/dkryaklin/colordx/blob/main/packages/core/docs/api.md" target="_blank" rel="noopener noreferrer">
          Full API ↗
        </a>
        <a href="https://github.com/dkryaklin/colordx/blob/main/packages/core/docs/migrating-from-tinycolor2.md" target="_blank" rel="noopener noreferrer">
          From tinycolor2 ↗
        </a>
        <a href="/cli">Command line</a>
      </div>
    </>
  );
}

export function Faq() {
  const items = [
    ['What is OKLCH?', 'A color space where equal steps look equal. L is lightness, C is chroma and H is hue, and changing one leaves the other two where they were, which HSL cannot do.'],
    ['Why not HSL?', 'HSL lightness is not perceptual: yellow at 50% is bright and blue at 50% is dark. OKLCH lightness matches what you see, so ramps and themes come out even.'],
    ['What is gamut?', 'The set of colors a screen can show. sRGB is the baseline and P3 is wider, but OKLCH can describe colors outside both. The picker charts show where the edges are.'],
    ['Clip or map?', 'toHex() clips, the way a browser does. mapSrgb() lowers chroma and keeps hue and lightness, as CSS Color 4 specifies, which is what you want for tokens and palettes.'],
    ['WCAG or APCA?', 'WCAG 2.2 is what most accessibility law refers to. APCA models perception better and is a candidate for WCAG 3. The contrast and theme tools here check both.'],
    ['Which formats?', 'Core: HEX, RGB, HSL, OKLab, OKLCH. Plugins: HWB, HSV, OKHSL, OKHSV, Lab, LCH, XYZ, CMYK, P3, Rec.2020, A98, ProPhoto, linear sRGB, names, contrast, color blindness, mixing.'],
  ];
  return (
    <>
      <SectionHead title="FAQ" />
      <dl className="faq">
        {items.map(([q, a]) => (
          <div key={q} className="faq-item">
            <dt className="faq-q">{q}</dt>
            <dd className="faq-a">{a}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
