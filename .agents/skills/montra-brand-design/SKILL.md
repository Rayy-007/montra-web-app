---
name: montra-brand-design
description: >-
  Montra UI/UX design system, Sky-Azure brand palette, anti-AI-slop craft rules,
  and strict feature-preservation checklist. Use this skill whenever designing,
  redesigning, styling, or updating any page, component, chart, modal, or brand
  asset in the Montra Web App.
---

# Montra Brand & UI/UX Design Skill

This skill governs all visual design, layout, color, and UX changes in **Montra**. Every UI update MUST elevate craft and usability while **preserving 100% of existing features, sections, data bindings, and user flows**.

---

## 1. Non-Negotiable Feature-Preservation Protocol

Before editing any page or component:

1. **Inventory Existing Features**: List every metric, conditional block (e.g., `coachMetrics`, `reserveDrawItems`, `budgetLimit === 0` fallback, `earmarkedSavings`), route link, `InfoTooltip`, empty state, and modal trigger (`AddExpenseModal`, `AddIncomeModal`, `TransferModal`, `MonthlySummaryModal`, delete/edit modals).
2. **Never Remove or Hide Existing Sections**: You may reorganize, restyle, or elevate layout hierarchy, but every existing section, action button, tooltip, and data point must remain accessible and functional.
3. **Preserve Real APIs & Formatting**: Use `formatMMK`, `formatNumber`, `formatDateTime`, and existing `FinancialContext` / API endpoints. Never replace real data with hardcoded mock numbers.

---

## 2. Anti-"AI Slop" Craft Principles

Avoid generic, template-looking AI UI:

- **No generic purple-indigo SaaS slop**: Never introduce unprompted purple/magenta hero gradients or generic neon glows. Montra's signature atmosphere is **crisp Sky-Azure over cool mist surfaces**.
- **Intentional visual hierarchy**: Anchor hero views with an atmospheric sky-blue header wash (`from-sky-600 via-sky-500 to-blue-600` in light mode; deep midnight sky-slate in dark mode) transitioning smoothly into elevated, tactile white (`#FFFFFF`) or midnight (`#0F172A`) cards.
- **Typography & tabular discipline**: Use `tabular-nums` on all currency figures, percentages, and chart readouts so numbers align cleanly. Pair bold, tight headings (`font-black tracking-tight`) with calm, readable micro-labels.
- **Expressive micro-visualizations over flat bars**: Prefer refined Recharts area sparklines with soft vertical gradients and clean tooltips, or segmented/tick-style progress bars (`2–3px` crisp vertical ticks or multi-stop rounded bars) instead of repetitive plain gray boxes.
- **Whitespace & mobile thumb ergonomics**: Maintain generous padding (`p-5` / `rounded-2xl` or `rounded-3xl`), crisp `1px` borders, and keep `pb-24 md:pb-8` bottom clearance for the fixed mobile navigation bar.
- **Mobile Action Dock Discipline**: Never allow 3+ hero action buttons to wrap awkwardly onto two lines on `< sm` viewports. Use `whitespace-nowrap`, keep mobile hero docks to at most 2 primary side-by-side actions (`grid-cols-2` or compact flex), and move secondary utilities (`Move Money`, `Stats`, `PDF`) to `hidden sm:flex` when already accessible elsewhere on mobile.

### Multi-Page Atmospheric Mood Matrix (Same Family, Distinct Page Moods)
Avoid pasting identical hero banners across every route. Vary the sky-blue atmospheric tone and embed a purpose-built hero micro-widget per page:
| Route | Mood & Gradient | Hero Micro-Widget |
| :--- | :--- | :--- |
| `/` (Home) | Vivid Sky-Azure (`sky-600 -> sky-500 -> blue-600`) | Total Balance + Quick-Look Daily Spending `AreaChart` |
| `/incomes` | Bright Sky-Cyan Dawn (`sky-600 -> cyan-500 -> teal-500`) | Expected vs. Received collection progress bar |
| `/expenses` | Crisp Sky-Mist Spotlight (`sky-100 -> sky-50 -> white`) | Featured Expense Spotlight + Top-3 Category stacked bar |
| `/budgets` | Azure-Indigo Control (`sky-600 -> blue-600 -> indigo-600`) | SVG Budget Health Ring + `SegmentedBarcodeBar` limits |
| `/savings` | Daylight Horizon (`sky-500 -> sky-400 -> cyan-400`) | Horizon cloud glow + `SegmentedBarcodeBar` goal cards |
| `/wallets` | Ocean-Navy Vault (`sky-700 -> blue-700 -> slate-900`) | Wallet Role Allocation split strip (`Daily` / `Bank` / `Savings`) |
| `/stats` | Midnight Sky Studio (`slate-900 -> sky-950 -> blue-950`) | Frosted dark-glass mode & period control dock |

---

## 3. Montra "Sky & Azure" Brand Color System

Never revert primary brand UI (Logo, Navbar, active states, primary buttons, focus rings, progress loaders, or Savings brand accents) to emerald/green.

### Primary Brand Scale (`brand-*` / `sky-*` + `blue-*`)
| Token | Hex | Usage |
| :--- | :--- | :--- |
| `brand-50` | `#F0F9FF` | Subtle sky tint surfaces, callout backgrounds |
| `brand-100` | `#E0F2FE` | Soft pill badges, active icon wells, hover tints |
| `brand-200` | `#BAE6FD` | Delicate borders on sky cards |
| `brand-400` | `#38BDF8` | Dark-mode highlights, sky hero sheen |
| `brand-500` | `#0EA5E9` | Core Sky Blue (reference hero anchor, progress fills) |
| `brand-600` | `#0284C7` | Primary accessible CTA & link blue (WCAG AA on white) |
| `brand-700` | `#0369A1` | Deep Azure hover states, wordmark anchor |
| `Azure Accent` | `#2563EB` | Gradient depth pair (`from-sky-600 to-blue-600`) |

### Complementary & Semantic Palette
| Role | Light / Dark Classes & Hex | Usage |
| :--- | :--- | :--- |
| **Spending / Expense** | `rose-600` / `#E11D48` / `#F43F5E` | Spending area curve, expense totals, Add Expense CTA, over-budget bars |
| **Income Inflow** | `cyan-600` / `teal-600` (`#0891B2` / `#0D9488`) | Positive income amounts & inflow indicators (distinct from green brand) |
| **Bank / Reserve** | `indigo-600` / `#4F46E5` | Main Bank balance, Stats accent, structural secondary metrics |
| **Bank Draws / Warning** | `amber-600` / `#D97706` | `RESERVE_DRAW` chips, near-limit budget warnings |
| **Light Canvas** | `#F4F8FC` → `#EBF3FA` | Page background with `#FFFFFF` elevated cards |
| **Dark Canvas** | `#070D19` → `#020617` | Dark mode background with `slate-900` cards & `slate-800` borders |

---

## 4. Component & Layout Standards

1. **Dark Mode Parity**: Every surface, border, gradient, chart tooltip, and text color must have intentional `dark:` styling tested against `slate-950` / `slate-900`.
2. **Cards & Surfaces**:
   - Standard cards: `bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm`
   - Featured hero cards: `rounded-3xl` with subtle sky-tinted border (`border-sky-100/90 dark:border-sky-900/40`) and soft ambient elevation.
3. **Charts (Recharts)**:
   - Always wrap in `ResponsiveContainer` inside an explicit-height container (e.g. `h-44` or `h-52`).
   - Use custom glassmorphic tooltips (`bg-white/95 dark:bg-slate-900/95 backdrop-blur-md`) formatted with `formatMMK`.
4. **Input Focus Rings**: Use `focus:ring-2 focus:ring-sky-500` for brand forms (and `rose-500` for expense-specific modals).

---

## 5. Verification Checklist (Required After Any UI Edit)

1. Confirm all inventoried features, links, tooltips, empty states, and modals from step 1 are still present and wired.
2. Check that no stray emerald/green brand classes remain in brand chrome (`Navbar`, `Logo`, auth, loaders, primary CTAs).
3. Run:
   ```powershell
   pnpm --filter web lint
   pnpm --filter web build
   ```
4. Inspect light mode, dark mode, and mobile viewport (`< 768px`) spacing.
