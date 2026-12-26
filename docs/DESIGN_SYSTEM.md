# SmartCast AI design system

Use the local [component showcase](http://127.0.0.1:3000/design-system) during development. Use [Home](http://127.0.0.1:3000/patient/dashboard) for the complete patient shell. The ECG mark and cast illustration are provisional demo artwork. The illustration does not specify hardware.

## Visual tokens

The palette in `public/theme.css` provides light and dark values as CSS custom properties. Map utility colors through Tailwind's `@theme inline` in `src/app/globals.css`. Use semantic variables in component CSS. Keep new color combinations in the same palette and test both modes.

| Token | Light | Dark | Purpose |
| --- | --- | --- | --- |
| canvas | #F8FAFC | #0F172A | Page |
| surface | #FFFFFF | #1E293B | Cards and navigation |
| ink | #0F172A | #F1F5F9 | Main text |
| muted | #546478 | #B2C0D2 | Secondary text |
| brand | #0D9488 | #2DD4BF | Accent |
| action / on-action | #087A71 / white | #5EEAD4 / #062E2A | Primary actions |
| border / control-line | #E2E8F0 / #78869A | #37465D / #94A3B8 | Dividers and form outlines |
| chart / chart-alt | #06786F / #4F46BF | #5EEAD4 / #BDB5FF | Series with labels and distinct marks |

- Locally served Inter Variable falls back to Segoe UI and system sans. Use 1rem body text at 1.55 line height, 0.875rem supporting text, 1.125–1.25rem section headings and 1.625rem desktop page titles. Weights range from 400 body to 550 labels, 600 actions and 660–700 headings.
- Tailwind spacing uses 0.25rem steps. Prefer 0.5, 0.75, 1, 1.5 and 2rem. Grid gaps and outer gutters adapt to available space. Content caps at 72rem.
- Use 0.8rem radii on controls and 1.25rem on panels. Low shadows separate surfaces. Raised shadows mark temporary overlays or hovered links.
- Lucide icons use 18, 22 and 26px equivalents. Hide decorative icons from assistive technology and name icon-only controls. Color roles positive, info, warning, danger and neutral always need a textual equivalent. Avoid implying clinical status from a sensor value.

## Theme and interaction

The root layout uses React preinit to load the native light-dark() palette with an OS media query. Next Script runs the theme bootstrap before interaction. It reads `smartcast.theme` and applies the preferred colour scheme via an adopted stylesheet. System clears that override. The React selector subscribes to local and cross-tab changes. Blocked storage permits in-memory switching. The public preview requires no credentials. Keep any future CSP compatible with this fixed script through a nonce or hash.

Keep static presentation on the server. Use the smallest interactive client boundary that owns browser state. Share the following typed components.

| Module under src/components | Components |
| --- | --- |
| ui/primitives | Button, IconButton, Card, StatusBadge, Input, Select, Textarea, Checkbox, Switch, Alert, Spinner, Skeleton, EmptyState, ErrorState, ProgressBar |
| ui/interactions | Tabs, Dialog, Tooltip, Dropdown |
| ui/theme-selector | ThemeSelector |
| layout/app-shell | AppShell, PageHeader |
| dashboard/indicators | SensorMetricCard, ConnectivityIndicator, BatteryIndicator |
| charts | ChartContainer, SensorChart, BatteryChart |

Use buttons for actions and links for destinations. Keep field labels visible. Tabs support arrows, Home and End. Use native modal focus management and an auto popover for disclosure links. Use Tab to visit links and Escape to dismiss. Keep essential information visible outside tooltips. Pair skeletons with a loading announcement. Use a named progress value, timestamps, units and chart tables. Label simulated values and keep clinical interpretation outside these components.

Smart Wallet uses full-width icon links for the overview, definition lists for read-only fields and native disclosures for history categories. Forms open inline by section. Validation moves focus to the error, and closing an edit returns focus to its section heading or summary. Use the standard buttons and field labels inside the Wallet layout.

## Navigation and responsive rules

Monitoring uses four keyboard-operable sensor buttons and one detailed chart. The selected button has an inset outline and pressed state. Use the range controls to change the time window and expand the chart table for text values. Keep units visible, show interruptions as gaps and label local display times. Run `npm run test:monitoring` to regenerate the Phase 06 captures.

The [public page](http://127.0.0.1:3000/) has its own header, main and footer. Use the shared brand, theme selector and link button styles. Below 48rem of available width the header uses a compact navigation popover. Both popovers support Escape and outside dismissal. Public sections use container queries so enlarged text also triggers reflow. Keep the device concept label, planned hardware wording and simulated demo distinction visible.

Use `npm run test:landing` to verify the landing page, role links and demo navigation and regenerate the four full-page references in `artifacts/phase-03/`.

Home reuses the cast hero, a two- or four-column sensor summary and three shortcuts. The shorter shortcut layout keeps the descriptions available to screen readers. The Battery page uses a labelled charge meter, percentage, connection badge and simulated UTC chart. Keep retained readings labelled in text and omit the gauge when charge is missing. Run `npm run test:device` for device state and responsive checks. Reference captures are in `artifacts/phase-05/`.

| Order | Patient link | Destination |
| --- | --- | --- |
| 1 | Home | /patient/dashboard |
| 2 | Monitoring | /patient/monitoring |
| 3 | Battery | /patient/battery |
| 4 | Smart Wallet | /patient/wallet |
| 5 | Profile | /patient/profile |

The bell opens notifications. Profile links to account, language and appearance sections of settings. Language and appearance preferences are editable. Keep clinical workflows outside the patient shell. Use the footer disclosure for preview navigation.

Authentication uses a centred card with one primary action, a labelled progress element for multi-step screens, and the shared brand, theme popover and form controls. The six visual OTP slots share one numeric input. Registration and Settings share a language radio group with native names. The interface remains in English. See [authentication flows](AUTHENTICATION_FLOW.md) for the browser matrix.

Below 48rem the sticky bottom bar reserves its own space and includes safe-area padding. At 48rem a labelled tablet rail replaces it. At 64rem the desktop sidebar can collapse. Card grids switch at 43rem. Very narrow text containers reflow the five links across two rows and drop the illustration. Allow text enlargement and browser zoom.

Preserve skip navigation, visible focus, 44px or larger action targets where practical, reduced motion and labelled status changes. Target 4.5:1 for ordinary text and 3:1 for important non-text details. Check keyboard focus and both themes at every breakpoint. Run `npm run test:browser` with the development server and Chrome. Manual assistive technology and physical device reviews remain necessary before claiming conformance.
