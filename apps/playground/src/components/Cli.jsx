import { Terminal, ArrowRightLeft, Workflow, ListTree } from 'lucide-react';
import { SectionHead, CodeBlock } from './ui.jsx';

const GROUPS = [
  ['convert', 'convert, info, format, valid, name'],
  ['adjust', 'lighten, darken, saturate, rotate, alpha, lightness, chroma'],
  ['combine', 'mix, over'],
  ['generate', 'tints, shades, tones, palette, harmonies, random'],
  ['gamut', 'to-gamut, in-gamut, clamp'],
  ['contrast', 'contrast, readable, score, fix-contrast, simulate'],
];

const COMMANDS = [
  {
    title: 'Convert and inspect',
    rows: [
      ['convert <color> --to <format>', 'the color in any of 22 formats'],
      ['info <color>', 'common formats, luminance, gamut and the nearest name'],
      ['format <text>', 'the format a string is written in'],
      ['valid <text>', 'whether a string parses as a color'],
      ['name <color> [--closest]', 'the CSS color name'],
      ['luminance <color>', 'WCAG relative luminance, 0 to 1'],
      ['brightness <color>', 'perceived brightness, 0 to 1'],
      ['dark <color>', 'whether brightness is below 0.5'],
      ['light <color>', 'whether brightness is 0.5 or more'],
    ],
  },
  {
    title: 'Adjust',
    rows: [
      ['lighten <color> [amount]', 'add to lightness. --space oklch, --relative'],
      ['darken <color> [amount]', 'take from lightness'],
      ['saturate <color> [amount]', 'add to saturation, or to chroma in oklch'],
      ['desaturate <color> [amount]', 'take from saturation, or from chroma'],
      ['rotate <color> [degrees]', 'shift the hue, in HSL or with --space oklch'],
      ['grayscale <color>', 'drop the saturation, or the chroma'],
      ['invert <color>', 'invert each RGB channel'],
      ['alpha <color> [value]', 'read the alpha, or set it'],
      ['hue <color> [value]', 'read the HSL hue, or set it'],
      ['lightness <color> [value]', 'read the OKLCH lightness, or set it'],
      ['chroma <color> [value]', 'read the OKLCH chroma, or set it'],
    ],
  },
  {
    title: 'Combine and generate',
    rows: [
      ['mix <color> <other> [ratio]', '--in srgb, srgb-linear, oklab, oklch, lab or lch. --hue for oklch and lch'],
      ['average <color> <others...>', 'the average, --in a space, --weights 1,2,…'],
      ['over <color> <background>', 'a translucent color composited over a background'],
      ['tints <color> [count]', 'steps to white, --in a space'],
      ['shades <color> [count]', 'steps to black'],
      ['tones <color> [count]', 'steps to gray'],
      ['palette <color> <count> [target]', 'steps to a target color'],
      ['harmonies <color> [type]', 'complementary, triadic and five more'],
      ['random', 'a random opaque color'],
    ],
  },
  {
    title: 'Gamut',
    rows: [
      ['to-gamut <color> [gamut]', 'map into srgb, p3, rec2020, a98 or prophoto'],
      ['in-gamut <color> [gamut]', 'whether the color is inside it'],
      ['clamp <color>', 'clip the channels into sRGB, as browsers render'],
    ],
  },
  {
    title: 'Contrast and accessibility',
    rows: [
      ['contrast <color> <background>', 'the WCAG 2 ratio, or the APCA Lc with --apca'],
      ['readable <color> <background>', 'whether text passes. --level, --size, --apca'],
      ['score <color> <background>', 'AAA, AA, AA large or fail'],
      ['min-readable <color> <background>', 'the nearest color that reaches 4.5:1'],
      ['fix-contrast <color> <background>', 'the nearest color that reaches --wcag and --lc'],
      ['simulate <color> <type> [severity]', 'the color under a color vision deficiency'],
    ],
  },
  {
    title: 'Compare and output',
    rows: [
      ['delta <color> <other>', 'CIEDE2000 difference, 0 to 1'],
      ['equal <color> <other>', 'whether both are the same RGBA'],
      ['nearest <color> <candidates...>', 'the candidate closest in OKLab'],
      ['minify <color>', 'the shortest CSS string'],
    ],
  },
];

export function CliCommands() {
  return (
    <>
      <SectionHead
        icon={<ListTree size={13} />}
        eyebrow="Reference"
        title="Every command"
        desc="One per @colordx/core method. colordx --help prints this list, and colordx <command> --help shows the options of one."
      />
      <div className="cmds">
        {COMMANDS.map((g) => (
          <div key={g.title} className="cmd-group">
            <h3 className="cli-h">{g.title}</h3>
            {g.rows.map(([usage, about]) => (
              <div key={usage} className="word cmd">
                <code>{usage}</code>
                <span>{about}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </>
  );
}

export default function Cli() {
  return (
    <>
      <SectionHead
        as="h1"
        icon={<Terminal size={13} />}
        eyebrow="CLI"
        title="colordx in your terminal"
        desc="@colordx/cli puts the library on the command line, one command per method. Convert, adjust, mix, map gamuts, measure contrast and build palettes in a script, a pipe, or CI."
      />
      <div className="cli-grid">
        <div className="cli-col">
          <h3 className="cli-h">
            <Terminal size={14} /> Run it
          </h3>
          <CodeBlock code="npx @colordx/cli convert '#3b82f6' --to oklch" />
          <p className="cli-p">
            Or install it once with <code>npm install -g @colordx/cli</code> and call <code>colordx</code>.
          </p>
          <CodeBlock
            code={`colordx convert '#3b82f6' --to hsl     # hsl(217.22 91.22% 59.8%)
colordx lighten '#3b82f6' 0.1          # #6ca1f8
colordx mix '#f00' '#00f' --in oklab   # #8c53a2
colordx contrast '#777' '#fff'         # 4.47
colordx fix-contrast '#777' '#fff'     # #767676
colordx to-gamut 'oklch(0.7 0.3 150)'  # #00c248`}
          />
          <p className="cli-p">
            A color prints as hex, or as <code>oklch()</code> when it is outside sRGB, so nothing is clipped. <code>--to</code> picks any of 22 formats and{' '}
            <code>--json</code> prints the color object.
          </p>
          <CodeBlock
            lang="json"
            code={`$ colordx convert '#3b82f6' --to oklch --json
{"l":0.62308,"c":0.18801,"h":259.81453,"alpha":1}`}
          />
        </div>
        <div className="cli-col">
          <h3 className="cli-h">
            <Workflow size={14} /> Pipes
          </h3>
          <CodeBlock
            code={`colordx lighten '#3b82f6' 0.1 | colordx rotate - 30
cat colors.txt | colordx to-gamut - p3 --to p3`}
          />
          <p className="cli-p">
            Give <code>-</code> in place of the color to read one color per line from stdin. Every line gets the same command.
          </p>

          <h3 className="cli-h">
            <ArrowRightLeft size={14} /> Yes or no is an exit code
          </h3>
          <CodeBlock code={`colordx readable '#777' '#fff' || echo "too faint"`} />
          <p className="cli-p">
            <code>readable</code>, <code>in-gamut</code>, <code>valid</code> and <code>equal</code> print <code>true</code> or <code>false</code> and exit 0 or 1. Bad input exits 2.
          </p>

          <h3 className="cli-h">
            <ListTree size={14} /> Command groups
          </h3>
          <div className="words">
            {GROUPS.map(([w, m]) => (
              <div key={w} className="word">
                <code>{w}</code>
                <span>{m}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="cli-links">
        <a href="https://github.com/dkryaklin/colordx/tree/main/packages/cli" target="_blank" rel="noopener noreferrer">
          GitHub ↗
        </a>
        <a href="https://www.npmjs.com/package/@colordx/cli" target="_blank" rel="noopener noreferrer">
          npm ↗
        </a>
        <a href="https://github.com/dkryaklin/colordx/tree/main/packages/cli#readme" target="_blank" rel="noopener noreferrer">
          Full docs ↗
        </a>
      </div>
    </>
  );
}
