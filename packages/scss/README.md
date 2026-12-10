# Vue Toolkit SCSS

Configurable breakpoints and opt-in mixins. Loading either module emits no CSS;
declarations are generated only where a mixin is included. This package ships
SCSS sources, so consumers need a Dart Sass compiler. No build step is required
for the package itself.

## Loading modules

In a bundler with Sass package resolution (such as Vite):

```scss
@use '@henicanan/vue-toolkit-scss/breakpoints' as bp;
@use '@henicanan/vue-toolkit-scss/mixins' as mx;
```

For standalone Dart Sass, enable its Node package importer (Dart Sass 1.71+)
and use `pkg:` URLs:

```scss
@use 'pkg:@henicanan/vue-toolkit-scss/breakpoints' as bp;
@use 'pkg:@henicanan/vue-toolkit-scss/mixins' as mx;
```

```bash
sass --pkg-importer=node styles.scss styles.css
```

The JavaScript API supports the same URLs with `importers: [new sass.NodePackageImporter()]`.
See [Sass package importers](https://sass-lang.com/documentation/at-rules/use/#nodejs-package-importer).

## Breakpoints

Default `$breakpoints` map:

| Name  | Threshold |
| ----- | --------- |
| `xs`  | `0px`     |
| `sm`  | `640px`   |
| `md`  | `768px`   |
| `lg`  | `1024px`  |
| `xl`  | `1280px`  |
| `xxl` | `1536px`  |

```scss
@use '@henicanan/vue-toolkit-scss/breakpoints' as bp;

.sidebar {
    @include bp.up(md) {
        display: block;
    }
    @include bp.down(md) {
        display: none;
    }
    @include bp.between(sm, lg) {
        width: 240px;
    }
}
```

| Mixin             | Generated condition         | Matching Vue method    |
| ----------------- | --------------------------- | ---------------------- |
| `up(md)`          | `(min-width: 768px)`        | `greaterOrEqual('md')` |
| `down(md)`        | `(width < 768px)`           | `smaller('md')`        |
| `between(sm, lg)` | `(640px <= width < 1024px)` | `between('sm', 'lg')`  |

Lower bounds are inclusive and upper bounds are exclusive, matching
`useBreakpoints`. There are no fractional pixel offsets. Exclusive bounds use
Media Queries Level 4 range syntax; the target browser must support it.
`between` rejects equal or reversed thresholds. Unknown names also cause a
compilation error. `bp.get(md)` returns the threshold as a pixel number.

### Configuration

```scss
@use '@henicanan/vue-toolkit-scss/breakpoints' as bp with (
    $breakpoints: (
        mobile: 0,
        tablet: 768px,
        desktop: 1200px,
    )
);
```

Configuration replaces the entire default map. Keys must be strings; values must
be non-negative finite numbers in `px` or unitless numbers, interpreted as pixels.
Fractional pixel thresholds are supported. Other units are rejected to keep the
same pixel semantics as the Vue API. The map must be non-empty; it does not need
to be sorted. Invalid configuration is rejected when loading the module, even if
no breakpoint mixins are used.

Configure the module on its first load, as required by Sass. A shared project
module can configure and `@forward` it for use across other stylesheets.

Vue and SCSS do not automatically share configuration. Pass the same values to
`useBreakpoints` in your application:

```ts
const breakpoints = useBreakpoints({ mobile: 0, tablet: 768, desktop: 1200 })
```

## Flex

```scss
@use '@henicanan/vue-toolkit-scss/mixins' as mx;

.toolbar {
    @include mx.flex($gap: 1rem, $justify: space-between, $align: center);
}

.stack {
    @include mx.flex($direction: column, $gap: 8px, $wrap: wrap);
}

.badge {
    @include mx.flex($gap: 4px, $align: center, $inline: true);
}
```

Signature: `flex($direction: null, $gap: null, $justify: null, $align: null, $wrap: null, $inline: false)`.

Without arguments it emits only `display: flex`. `$inline: true` switches to
`inline-flex`; the flag must be a boolean. Non-null options emit `flex-direction`,
`gap`, `justify-content`, `align-items`, and `flex-wrap`, respectively. Null options
leave those properties unset. Positional arguments are accepted in the signature's
order; named arguments are clearer when skipping properties.

CSS values pass through unchanged, including two-value gaps, CSS variables and
calculations. CSS value validation is left to the browser. No alignment, direction,
wrap, spacing or other layout properties are implicitly reset.

## Line clamp

```scss
@use '@henicanan/vue-toolkit-scss/mixins' as mx;

.description {
    @include mx.line-clamp(3);
}
```

`line-clamp($lines: 2)` limits text to a positive unitless integer number of lines.
Zero, negative, fractional, non-finite, unit-bearing and non-numeric arguments
produce a compilation error.

It emits `display: -webkit-box`, `-webkit-box-orient: vertical`,
`-webkit-line-clamp`, `overflow: hidden`, and the standard `line-clamp` declaration.
See [CSS line-clamp](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/line-clamp)
for browser behavior. It does not impose a width, line height or word-breaking
policy. Since both `flex` and `line-clamp` set `display`, apply them to separate
container and text elements when combining the two.

## Development

From the repository root:

```bash
pnpm --filter @henicanan/vue-toolkit-scss test
pnpm --filter @henicanan/vue-toolkit-scss format
pnpm --filter @henicanan/vue-toolkit-scss format:check
```

Tests compile real Sass, including custom configuration, exact media-query bounds,
invalid arguments, absence of CSS on import and resolution of both package exports
from an isolated consumer fixture. Generated compiler warnings fail the local
compilation checks. Dependency install scripts for the optional native filesystem
watcher are disabled in the workspace; string compilation does not need them.
