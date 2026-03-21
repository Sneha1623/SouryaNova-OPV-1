# Solar Optimizer — Design Guidelines

## Design Philosophy

Solar Optimizer uses a **professional SaaS dashboard** aesthetic: information-dense, clean, and action-oriented. Every design decision prioritizes clarity of data over decoration.

**Principles:**
1. Data first — metrics are the hero, not imagery
2. Consistent hierarchy — three levels of text and spacing, never more
3. Purposeful color — color carries meaning (green = healthy, amber = warning, red = critical)
4. Minimal motion — transitions exist only to orient the user, not to impress

---

## Color System

### Semantic Tokens (defined in `index.css`)

| Token | Light | Dark | Usage |
|-------|-------|------|-------|
| `--primary` | 142 71% 45% | 142 65% 55% | Brand green, CTAs, active nav |
| `--secondary` | 45 95% 55% | 45 90% 60% | Solar yellow, secondary actions |
| `--background` | 0 0% 98% | 240 10% 12% | Page background |
| `--card` | 0 0% 100% | 240 6% 15% | Card surfaces |
| `--muted` | 210 20% 96% | 240 6% 18% | Subtle backgrounds |
| `--destructive` | 4 90% 58% | 4 85% 63% | Errors, critical alerts |
| `--success` | 142 76% 36% | 142 70% 45% | Healthy status, success states |

### Status Colors (for panel/alert states)

| State | Color | Tailwind Approximation |
|-------|-------|------------------------|
| Active / Healthy | Green | `text-green-600 dark:text-green-400` |
| Warning / Maintenance | Amber | `text-amber-600 dark:text-amber-400` |
| Critical / Offline | Red | `text-red-600 dark:text-red-400` |
| Damaged | Orange | `text-orange-600 dark:text-orange-400` |

### Tier Colors (payment/panel tiers)

| Tier | Color |
|------|-------|
| Essential | Blue |
| Standard | Green |
| High Load | Orange |
| Commercial / Enterprise | Purple |

---

## Typography

**Fonts:**
- UI text: `Inter` (loaded via Google Fonts)
- Numeric metrics: `JetBrains Mono` (sensor readings, counters)

**Scale:**

| Use | Size | Weight | Notes |
|-----|------|--------|-------|
| Page title | `text-3xl` | `font-bold` | One per page |
| Section heading | `text-xl` | `font-semibold` | |
| Card title | `text-base` | `font-semibold` | |
| Body / descriptions | `text-sm` | `font-normal` | |
| Labels / metadata | `text-xs` | `font-medium` | Often `text-muted-foreground` |
| Metric values | `text-2xl–4xl` | `font-bold font-mono` | |

---

## Spacing System

Use Tailwind's spacing scale consistently. Three levels:

| Level | Value | Usage |
|-------|-------|-------|
| Small | `gap-2 / p-2` | Between inline items, icon+label |
| Medium | `gap-4 / p-4` | Between card sections, input groups |
| Large | `gap-6 / p-6` | Card padding, between page sections |

---

## Component Standards

### Cards
- Always use shadcn `<Card>` — never create custom bordered `div`s to mimic a card
- Cards use `p-6` inner padding
- Do not nest a card inside another card
- Cards inside sidebars must have visible padding between the card edge and the sidebar wall

### Buttons
- Use shadcn `<Button>` with its built-in size variants (`default`, `sm`, `lg`, `icon`)
- Never apply `h-*` or `w-*` to size-icon buttons
- Never implement custom hover/active colors — the component handles them
- Icon-only buttons must use `size="icon"`

### Badges
- Use shadcn `<Badge>` for status labels and tier indicators
- Badges are not interactive — do not add click handlers to badges; use buttons instead
- Always place badges where they have room to render on one line (no wrapping)

### Sidebar
- Uses shadcn `<Sidebar>` component exclusively
- Width controlled via `--sidebar-width` CSS variable on `<SidebarProvider>`
- Sidebar has three sections:
  1. **Header** — Brand logo + User profile card (name, email, active plan, sign out)
  2. **Content** — Navigation items + Actions items
  3. **Footer** — Settings link

### Forms
- Use shadcn `<Input>`, `<Label>`, `<Select>` — never raw HTML form elements
- All inputs must have a paired `<Label>`
- Form errors are displayed inline below the relevant field or in an error banner at the top

---

## Layout Patterns

### Dashboard Grid
```
┌─────────────────────────────────────────────────┐
│ Metric  │ Metric  │ Metric  │ Metric           │  ← 4 cols (lg)
├──────────────────────────┬──────────────────────┤
│ Real-time chart          │ Live gauges          │  ← 2 cols
├──────────────────────────┴──────────────────────┤
│ Alerts / Recommendations                        │  ← full width
└─────────────────────────────────────────────────┘
```

### Panel Grid
- Default: 5 rows × 10 columns (50 panels)
- Each cell shows: panel number, status color, health score
- Grid view vs. list view toggle in page header

### Payment Cards
- 4-column grid on desktop, 2-column on tablet, 1-column on mobile
- Commercial (Enterprise) card replaces the price + payment button with a contact/booking CTA

---

## Dark Mode

- Controlled by `ThemeProvider` via a class toggle on `document.documentElement`
- Preference persisted to `localStorage` under key `solar-optimizer-theme`
- All custom colors must be defined in both `:root` and `.dark` in `index.css`
- Never hardcode colors only for light or dark mode without defining the counterpart

---

## Responsive Breakpoints

| Breakpoint | Width | Layout |
|------------|-------|--------|
| Mobile | < 768px | Single column, collapsible sidebar |
| Tablet | 768–1024px | 2-column grids, sidebar drawer |
| Desktop | > 1024px | Full multi-column layout, persistent sidebar |

---

## Accessibility

- Minimum contrast ratio: 4.5:1 for body text, 3:1 for large text
- All interactive elements have `:focus-visible` outlines
- Dynamic content (alerts, live metrics) use `aria-live` regions where applicable
- Dark mode toggle respects `prefers-color-scheme` as the default
- All images and icon-only buttons have `aria-label` or `title` attributes
