# BARAKA RWANDA — Design System

One design language for the shop, customer account, digital services, staff, delivery and Super Admin screens.

## 1. Tokens

All colours are CSS variables in `src/index.css` and mapped in `tailwind.config.js`. Components never use raw hex values.

| Token | Light | Dark | Tailwind use |
| --- | --- | --- | --- |
| Navy / header | `#101A2B` | `#101A2B` | `bg-navy`, `bg-navy-800` |
| Brand cyan | `#19C8E8` | `#19C8E8` | `text-accent`, `bg-accent` |
| Interactive blue | `#2864F0` | `#2864F0` | `bg-brand`, `text-brand` |
| Page background | `#F4F7FB` | `#090E18` | `bg-surface` |
| Card | `#FFFFFF` | `#111B2C` | `bg-card` |
| Elevated / muted fill | `#F8FAFD` | `#172337` | `bg-elevated` |
| Primary text | `#172033` | `#E9EFF8` | `text-ink` |
| Secondary text | `#64748B` | `#94A3B8` | `text-ink-muted` |
| Border | `#E2E8F0` | `#24334A` | `border-line` |
| Success | `#16A37A` | same | `text-success`, `bg-success/10` |
| Warning | `#E9A23B` | same | `text-warning`, `bg-warning/10` |
| Danger | `#DC4545` | same | `text-danger`, `bg-danger/10` |

### Scales

- **Spacing**: Tailwind 4 px scale. Section rhythm: `section` class = `mt-10`. Cards use `p-4` / `p-3.5`.
- **Radius** (3 values only): `rounded-control` (8 px: inputs, buttons, badges, chips) · `rounded-card` (14 px: cards, panels) · `rounded-modal` (20 px: modals, hero, drawers).
- **Shadow** (3 levels): `shadow-e1` (cards) · `shadow-e2` (hover lift, banners) · `shadow-e3` (drawers, modals, dropdowns). Aliases `shadow-card`, `shadow-lift` and `shadow-glow` (primary button hover).
- **Type scale**: `text-2xs` (11 px labels/uppercase meta), `text-xs`, `text-sm` (body), `text-base`, `text-lg`/`text-xl` (section titles), `text-2xl`–`text-5xl` (page titles and hero). Font: Plus Jakarta Sans with system fallback. Body uses regular/medium weights; headings use bold/extrabold.
- **Z-index**: `z-header` 40 · `z-dropdown` 50 · `z-drawer` 60 · `z-modal` 70 · `z-toast` 80.
- **Layout width**: one container `.page-wrap` (`max-w-page` = 80rem) with responsive side padding. Admin content fills its column.

### Currency and dates
- `money()` in `src/lib/format.js` is the only price formatter: `RWF 25,000` (no decimals).
- Dates use `when()` / `day()` with the `Africa/Kigali` timezone.

### Theme
- `ThemeProvider` (`src/lib/theme.jsx`) supports `light`, `dark` and `system`, stored in `localStorage` (`baraka.theme`) and applied as `data-theme` on `<html>`. `useCalmMotion()` disables tilt/animation on touch, small screens and `prefers-reduced-motion`.

### Language
- `i18next` + `react-i18next` with `en` and `rw` resources (`src/locales`). The language switcher is in the header and mobile drawer; the choice is saved in `localStorage` (`baraka.lang`). Strings not yet translated fall back to English.

## 2. Component library

### CSS component classes (`src/index.css`)
| Class | Purpose |
| --- | --- |
| `btn`, `btn-primary`, `btn-secondary`, `btn-outline`, `btn-ghost`, `btn-danger`, `btn-accent` | Button variants. Sizes `btn-sm`, `btn-lg`, icon-only `btn-icon`. States: hover, focus-visible ring, active scale, disabled, pending label. |
| `input`, `label` | Form control and label. |
| `card`, `card-flat` | Card surfaces (shadow vs flat border). |
| `h1`, `h2`, `section`, `chip`, `skeleton`, `link`, `page-wrap` | Typography, section spacing, filter chips, loading shimmer, inline links, page width. |

### React components
| Component | File | Main props |
| --- | --- | --- |
| `Button` usage via classes | `index.css` | variant class + `disabled`, `aria-*` |
| `Badge` | `ui.jsx` | `value`, `tone` (`green`,`red`,`amber`,`blue`,`cyan`,`grey`) |
| `Table` | `ui.jsx` | `columns [{key,label,render}]`, `rows`, `empty`, `rowKey`, `dense` |
| `Pager` / `Pagination` | `ui.jsx` | server pager `data,page,setPage`; numbered `page,pages,onChange` |
| `Loading`, `Skeleton`, `ProductSkeleton`, `GridSkeleton` | `ui.jsx` | `label`, `count`, `className` |
| `Empty` / `EmptyState` | `ui.jsx` | `message`, `action`, `icon` |
| `ErrorState`, `Query`, `Alert` | `ui.jsx` | `message`,`retry`; query wrapper `q, skeleton`; mutation feedback `action` |
| `Modal` | `ui.jsx` | `title`,`onClose`,`size` (`sm`–`xl`), native `<dialog>` with focus trap |
| `Drawer` | `ui.jsx` | `open`,`onClose`,`title`,`side`,`footer`; Escape close, focus return, scroll lock |
| `ConfirmDialog` | `ui.jsx` | `open`,`title`,`message`,`confirmLabel`,`tone`,`onConfirm`,`onClose`,`busy` |
| `Dropdown` | `ui.jsx` | render-prop `trigger({open,toggle,id})`, `align`, `panelClass` |
| `Tabs`, `Stepper`, `Switch`, `Chip`, `Avatar`, `Breadcrumbs`, `PageHeader` | `ui.jsx` | `tabs/value/onChange`; `steps/current`; `checked/onChange/label`; `onRemove`; `name/src/size`; `items`; `title/subtitle/eyebrow` |
| `Form` | `Form.jsx` | `fields`, `values`, `onSubmit`, `submitLabel`, `action`, `footer`; schema-driven with Zod validation, error summary, image upload |
| `ProductCard`, `ProductGrid`, `QuickView` | `ProductCard.jsx` | `p`/`product`, `variant` (`grid`\|`row`); quick view `id`,`fallback`,`onClose` |
| `ProductImage`, `RatingStars` | `ProductImage.jsx` | category fallback image; `value`,`count`,`size` |
| `SearchBar` | `SearchBar.jsx` | autocomplete with debounce, history, keyboard navigation; `autoFocus`,`variant`,`onNavigate` |
| `CartDrawer`, `CompareTray` | own files | no props; driven by stores |
| `ThemeToggle`, `LanguageSwitcher`, `MainHeader`, `MainFooter`, `MobileBottomNav`, `Logo` | `Layout.jsx` | `dark` (for dark header) |
| `Protected` | `lib/auth.jsx` | `permission`, `permissions`, `staff` |

### Client state (`src/lib`)
- `cart.js` — guest cart + saved-for-later in `localStorage`, stock clamping, `useCart()`, `useCartDrawer()`.
- `client.js` — compare list (max 4), recently viewed (max 8), recent searches.
- `wishlist.js` — optimistic wishlist toggle with rollback and toast feedback.
- `services/index.js` — domain API modules (`catalogApi`, `orderApi`, `paymentApi`, `accountApi`, `serviceApi`, `deliveryApi`, `adminApi`, `authApi`) mapped to real backend endpoints.

## 3. Motion rules
- Framer Motion animates only `transform` and `opacity`; durations 150–350 ms.
- Product cards get a subtle pointer tilt only on desktop with fine pointer (`useCalmMotion`).
- Hero carousel auto-play pauses on hover and is off for reduced motion.
- CSS `prefers-reduced-motion` disables all animations, transitions and smooth scrolling.

## 4. Accessibility rules
- Semantic landmarks (`header`, `nav`, `main`, `footer`), skip-to-content link, one `h1` per page.
- Focus-visible outline on every interactive element; overlays trap focus (native dialog) or move/return focus (drawer) and close on Escape.
- Form fields always have labels, `aria-invalid` and error text; long forms show an error summary and focus the first invalid field.
- Toasts appear in an `aria-live` region; cart count has `aria-live="polite"`.
- Icons are `aria-hidden` unless they carry meaning; icon-only buttons have `aria-label`.
- Colour pairs target WCAG 2.1 AA contrast in both themes.

## 5. Folder map
```
src/
  app (App.jsx routes, providers in main.jsx)
  components/  ui.jsx, Layout.jsx, ProductCard.jsx, ProductImage.jsx, SearchBar.jsx, CartDrawer.jsx, CompareTray.jsx, Form.jsx
  pages/       Home, Shop, Product, Checkout, Account, Services, Auth, Delivery, admin/*
  lib/         api, auth, cart, client, cn, format, rwanda, theme, wishlist
  services/    API modules per domain
  locales/     en.json, rw.json
  test/        Vitest + Testing Library suites
```
