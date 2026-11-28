---
name: California Libros & Manga
colors:
  surface: '#fbf9f5'
  surface-dim: '#dbdad6'
  surface-bright: '#fbf9f5'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f5f3ef'
  surface-container: '#efeeea'
  surface-container-high: '#eae8e4'
  surface-container-highest: '#e4e2de'
  on-surface: '#1b1c1a'
  on-surface-variant: '#49454d'
  inverse-surface: '#30312e'
  inverse-on-surface: '#f2f0ec'
  outline: '#7a757d'
  outline-variant: '#cac4cd'
  surface-tint: '#645978'
  primary: '#0b041d'
  on-primary: '#ffffff'
  primary-container: '#241b36'
  on-primary-container: '#8e82a3'
  inverse-primary: '#cec0e4'
  secondary: '#6844c7'
  on-secondary: '#ffffff'
  secondary-container: '#9c7afe'
  on-secondary-container: '#310082'
  tertiary: '#1b0003'
  on-tertiary: '#ffffff'
  tertiary-container: '#480013'
  on-tertiary-container: '#e1596f'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#eaddff'
  primary-fixed-dim: '#cec0e4'
  on-primary-fixed: '#201731'
  on-primary-fixed-variant: '#4c425f'
  secondary-fixed: '#e8ddff'
  secondary-fixed-dim: '#cebdff'
  on-secondary-fixed: '#21005e'
  on-secondary-fixed-variant: '#5028ad'
  tertiary-fixed: '#ffdadc'
  tertiary-fixed-dim: '#ffb2b9'
  on-tertiary-fixed: '#400010'
  on-tertiary-fixed-variant: '#8a1632'
  background: '#fbf9f5'
  on-background: '#1b1c1a'
  surface-variant: '#e4e2de'
typography:
  display-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 48px
    fontWeight: '800'
    lineHeight: 56px
  display-lg-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 32px
    fontWeight: '800'
    lineHeight: 40px
  headline-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
  headline-lg-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 24px
    fontWeight: '700'
    lineHeight: 32px
  headline-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  headline-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
  title-book:
    fontFamily: Plus Jakarta Sans
    fontSize: 17px
    fontWeight: '700'
    lineHeight: 24px
  price-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 22px
    fontWeight: '800'
    lineHeight: 28px
  price-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 16px
    fontWeight: '700'
    lineHeight: 22px
  body-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 26px
  body-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 22px
  label-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 13px
    fontWeight: '600'
    lineHeight: 18px
  label-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 11px
    fontWeight: '700'
    lineHeight: 16px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1.5rem
  gutter-mobile: 1rem
  margin: 3rem
  margin-mobile: 1.25rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2.5rem
---

## Brand & Style
The design system bridges the tactile intimacy of a high-end independent bookstore with the dynamic energy of contemporary manga and graphic novel culture. Built for a discerning Peruvian audience, the experience balances literary prestige with visual delight under the guiding mantra *"Cada página, un nuevo universo"*.

The design style is **Modern Editorial Tactile**: warm, literary paper tones form the canvas, while deep nocturnal purples and vibrant violet accents create an immersive digital sanctuary. It eschews clinical e-commerce minimalism in favor of generous, warm whitespace, deliberate typographic hierarchy, and structural cards that mirror the physical weight and luxury of collector-grade volumes.

## Colors
The palette balances classical paper warmth with nocturnal vibrancy:

- **Primary (`#241B36` - Deep Purple / Morado Profundo):** Anchors the brand. Used for high-impact navigation bars, primary headers, footer architecture, and luxury editorial accents.
- **Secondary (`#7956D8` - Vibrant Violet / Violeta Vibrante):** Drives user action. Applied to primary call-to-action buttons, active navigation markers, key filters, and discovery highlights.
- **Tertiary (`#FF7085` - Soft Coral / Coral Suave):** Used sparingly for urgent delight—discount badges, limited-edition announcements, flash offers, and notification pips.
- **Neutral Canvas (`#F8F6F2` - Crema):** Emulates acid-free, high-grade book paper across the main background, preventing eye fatigue during extensive reading and browsing.
- **Surface Pure (`#FFFFFF` - Blanco Cálido):** Dedicated to elevated item containers, product card surfaces, and popover overlays to establish contrast against the cream background.
- **Typography Base (`#292633` - Gris Oscuro):** Replaces harsh pure black for body and labels, offering deep contrast that feels natural against warm paper tones.

## Typography
Plus Jakarta Sans is utilized holistically to offer a geometric, friendly, yet distinctly polished identity. Its refined terminals and geometric clarity ensure book and tankōbon titles remain legible even at compact grid scales.

- **Prices in Soles (`S/.`):** The currency symbol is locked in tabular formatting, set at standard weight alongside bold numerical amounts (e.g., `S/. 49.90`) to emphasize clear monetary clarity.
- **Editorial Subtitles:** Set in medium weights with slightly tracked spacing (+0.01em) to emulate luxury catalog indices.
- **Micro-copy & Status Badges:** Compact uppercase tracking (+0.04em) ensures maximum legibility in inventory pills.

## Layout & Spacing
The layout adheres to a 12-column responsive fluid grid on desktop (max width: 1320px) transitioning to a 4-column layout on mobile devices.

- **Rhythm & Breathing Room:** Generous page margins ensure covers and art pieces take center stage. Vertical rhythm relies on `space-lg` and `space-xl` intervals to group curated collections into distinct, browseable shelves.
- **Catalog Density:** Book and manga grids adopt a balanced 4-to-5 column view on desktop, 3 columns on tablet, and 2 columns on mobile, maintaining cover art proportions without overcrowding.

## Elevation & Depth
Depth mimics natural physical layers—softly diffusing sunlight across cream archival paper rather than artificial neon drops:

- **Base Level (Canvas):** Flat `#F8F6F2` canvas with no shadow.
- **Cover & Card Resting Tier:** Pure white (`#FFFFFF`) containers feature an ambient, warm shadow: `0 4px 20px -2px rgba(36, 27, 54, 0.05), 0 2px 6px -1px rgba(36, 27, 54, 0.02)`. Borders use a hairline stroke of `rgba(36, 27, 54, 0.06)` for gentle definition.
- **Hover & Floating Tier:** Activated cards lift subtly (-4px translateY) casting an expanded, purple-tinted plume: `0 12px 28px -4px rgba(36, 27, 54, 0.12), 0 4px 12px -2px rgba(121, 86, 216, 0.08)`.
- **Modals & Overlays:** Elevated modals and quick-view panels use `0 24px 48px -12px rgba(36, 27, 54, 0.22)` surrounded by an ambient backdrop blur of `blur(8px)` with `rgba(36, 27, 54, 0.4)`.

## Shapes
The design adopts soft, contemporary roundedness. A base unit of `0.5rem` (8px) ensures buttons, input controls, and standard badges feel approachable. 

Product cards, featured promotion hero banners, and floating sheets step up to `rounded-lg` (16px) or `rounded-xl` (24px) to complement the smooth tactile feel of finished collector box sets. Stock badges and pill tags use full pill geometry for seamless visual separation.

## Components

### Buttons
- **Primary Action (Add to Cart / Comprar):** Background `#7956D8`, text `#FFFFFF`, rounded `0.75rem` (12px), bold weight. On hover, shifts to `#6744C2` with subtle purple ambient glow.
- **Secondary Action (Wishlist / Ver detalles):** Background transparent with a 1.5px border of `#241B36`, text `#241B36`. Hover transitions to a soft `#241B36` tint (`rgba(36, 27, 54, 0.04)`).
- **Promotion / Flash Action:** Background `#FF7085`, text `#FFFFFF`, applied exclusively for limited time events and flash sales.

### Product & Manga Cards
- Constructed with `#FFFFFF` surfaces, `rounded-xl` corners, and subtle warm borders. 
- Book covers maintain a strict 2:3 aspect ratio with a subtle inset shadow on the spine edge to simulate physical binding.
- Card bodies house author/mangaka credits in muted `#292633` (70% opacity), title in bold `title-book`, and prominent price formatted as `S/. XX.XX`.

### Stock Status Badges
Seamless, non-intrusive pill chips (`label-sm`, rounded full, padding `0.25rem 0.625rem`):
- **Disponible:** Soft emerald tint (`#E8F7F0`), text `#0E7047`.
- **Últimas unidades:** Soft amber tint (`#FFF4E5`), text `#B25E00`.
- **Agotado:** Muted neutral gray (`#EDEAE3`), text `#78746D`.
- **Discount Tags:** Solid `#FF7085`, text `#FFFFFF`.

### Chips & Filter Tags
Genre and demographic selectors (e.g., *Seinen*, *Shonen*, *Novela Gráfica*, *Ficción*) set in pill shapes with neutral borders (`rgba(36, 27, 54, 0.12)`). Selected state inverts into `#241B36` background with `#FFFFFF` text.

### Form Inputs & Search
Generous `rounded-lg` fields with `#FFFFFF` fill and a warm border (`#E5E0D8`). When focused, transitions to a crisp `#7956D8` border with a 3px outer glow ring of `rgba(121, 86, 216, 0.15)`. Floating placeholder text uses `#292633` (50% opacity).