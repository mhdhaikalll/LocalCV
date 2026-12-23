---
name: ResumeLah
description: A resume is a stack of layers. Kuih lapis colour, plum ink, calm editor, white paper.
colors:
  rose: "#f789ae"
  pandan: "#79c76f"
  telang: "#8ea6f6"
  corn: "#f8cf52"
  ubi: "#b195ec"
  jingga: "#f79f66"
  selasih: "#62c8cf"
  gula: "#cf9468"
  santan: "#fdf3f7"
  ink: "#2a0f24"
  ink-soft: "#4a2440"
  press: "#2a0f24"
  press-text: "#ffffff"
  well: "rgb(255 255 255 / 0.62)"
  line: "rgb(42 15 36 / 0.2)"
  primary: "#7d1f5e"
  primary-hover: "#5f1747"
  primary-soft: "#fbe6ef"
  primary-ring: "#c2337a"
  surface: "#ffffff"
  surface-muted: "#faf8fa"
  surface-sunken: "#f4f0f4"
  stage: "#ece6ec"
  border: "#e8e1e8"
  border-strong: "#cdc1cc"
  heading: "#230f20"
  text: "#2b1a28"
  text-muted: "#6c5a69"
  danger: "#c92a2a"
  paper: "#ffffff"
  paper-ink: "#111827"
  rose-night: "#8e2f58"
  pandan-night: "#25663a"
  telang-night: "#37479c"
  corn-night: "#6f5312"
  ubi-night: "#583c93"
  jingga-night: "#8a431c"
  selasih-night: "#125e68"
  gula-night: "#6b4228"
  santan-night: "#2c202f"
  ink-night: "#fff3f9"
  ink-soft-night: "#f3d9e6"
  press-night: "#ffe3ee"
  press-text-night: "#2a0f24"
  well-night: "rgb(20 8 18 / 0.34)"
  line-night: "rgb(255 243 249 / 0.24)"
  primary-night: "#f7a3c4"
  primary-fill-night: "#f38db5"
  primary-soft-night: "#472238"
  primary-ring-night: "#f38db5"
  surface-night: "#211924"
  surface-raised-night: "#2b2130"
  surface-muted-night: "#1b141d"
  surface-sunken-night: "#150f17"
  stage-night: "#110b13"
  border-night: "#3f3143"
  border-strong-night: "#5c4a61"
  heading-night: "#fff8fd"
  text-night: "#f4edf3"
  text-muted-night: "#bbabb9"
typography:
  display:
    fontFamily: "Gabarito, Atkinson Hyperlegible Next, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(2.75rem, 5.3vw, 5.25rem)"
    fontWeight: 700
    lineHeight: 0.98
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Gabarito, Atkinson Hyperlegible Next, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(2.125rem, 4.4vw, 4rem)"
    fontWeight: 700
    lineHeight: 1.02
    letterSpacing: "-0.02em"
  layer-title:
    fontFamily: "Gabarito, Atkinson Hyperlegible Next, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(1.375rem, 2.1vw, 2rem)"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Atkinson Hyperlegible Next, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
  body:
    fontFamily: "Atkinson Hyperlegible Next, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.55
  body-editor:
    fontFamily: "Atkinson Hyperlegible Next, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Atkinson Hyperlegible Next, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
rounded:
  xs: "4px"
  sm: "7px"
  md: "10px"
  control: "12px"
  lg: "14px"
  xl: "20px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  2xl: "28px"
  band: "clamp(56px, 8vw, 116px)"
components:
  button-press:
    backgroundColor: "{colors.press}"
    textColor: "{colors.press-text}"
    rounded: "{rounded.lg}"
    padding: "0 28px"
    height: "56px"
  button-press-night:
    backgroundColor: "{colors.press-night}"
    textColor: "{colors.press-text-night}"
  button-press-small:
    backgroundColor: "{colors.press}"
    textColor: "{colors.press-text}"
    rounded: "{rounded.control}"
    padding: "0 18px"
    height: "44px"
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.surface}"
    rounded: "{rounded.md}"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  button-primary-night:
    backgroundColor: "{colors.primary-fill-night}"
    textColor: "{colors.text}"
  choice:
    backgroundColor: "{colors.well}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "44px"
  choice-selected:
    backgroundColor: "{colors.press}"
    textColor: "{colors.press-text}"
  field-on-layer:
    backgroundColor: "{colors.well}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "52px"
  layer-band:
    backgroundColor: "{colors.pandan}"
    textColor: "{colors.ink}"
    rounded: "0px"
  item-card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.lg}"
  outline-row-active:
    backgroundColor: "{colors.primary-soft}"
    textColor: "{colors.text}"
    rounded: "{rounded.md}"
  section-swatch:
    backgroundColor: "{colors.pandan}"
    rounded: "{rounded.xs}"
    size: "14px"
  section-icon-tile:
    backgroundColor: "{colors.pandan}"
    textColor: "{colors.ink}"
    rounded: "8px"
    size: "30px"
---

# Design System: ResumeLah

## Overview

**Creative North Star: "Kuih Lapis"**

Kuih lapis is a steamed cake of bright layers, each cut clean against the next. A resume is the same thing: a stack of sections, restacked for every job. Colour, shape and movement all come from that one idea. Layers are flat, full width and touching; when the order changes, they slide past each other into place.

The system has two modes. The landing page persuades: colour covers it edge to edge, the display type is very large, and the working product sits in the bands instead of pictures of it. The editor operates: quiet plum-grey surfaces, compact type and familiar controls, where each section keeps its layer colour only as a small swatch or icon tile. Moving between them should feel like the same product, turned down.

The resume itself belongs to neither. It is a white sheet with dark ink in both colour schemes, set by its own template. Dark mode is the same cake at night: deeper layers on aubergine, light text on them.

**Key Characteristics:**
- Flat bands of saturated colour that touch, with no gaps, gradients, textures or glass.
- Plum ink for text and for the one strong button; never plain black in the interface.
- A chunky rounded display face for headlines, a highly legible sans for everything read or pressed.
- A quiet editor where colour identifies a section, or marks what is active.
- Things move by restacking, and only when their order changed.

## Colors

Nine food-named layer colours carry the identity; berry and plum-greys run the controls. Every colour except the paper has a night value, held in the `-night` tokens above.

### Primary
- **Rose** (`rose`): the brand's own ground. The first and last landing bands and the header. As a section colour it belongs only to sections the user names themselves.
- **Berry** (`primary`): the editor's action colour. Filled buttons, links, the active tab. At night it turns rose: a lighter tint for text (`primary-night`) and `primary-fill-night` with dark text for filled buttons.
- **Berry Soft and Berry Ring** (`primary-soft`, `primary-ring`): the active or selected surface, and the edge of it. The ring also draws keyboard focus, the text caret, the drop line and suggestion dots.

### Secondary
The layers that name sections. The same mapping is used in the landing stack, the outline, the section strip and the section header.
- **Pandan** (`pandan`): experience.
- **Corn** (`corn`): summary and awards. Also tints the example notice.
- **Telang** (`telang`): skills.
- **Ubi** (`ubi`): education.
- **Jingga** (`jingga`): achievements, projects and activities.
- **Selasih** (`selasih`): engagements and certifications.
- **Gula** (`gula`): systems, interests and references.
- **Santan** (`santan`): the name or contact layer, and languages. The one near-white layer, also used for what is present inside a coloured band.

### Neutral
- **Plum Ink** (`ink`, `ink-soft`): text on any layer; soft is for supporting sentences.
- **Press** (`press`, `press-text`): the strong button on a layer, and the selected choice. It inverts to pale rose at night.
- **Well and Line** (`well`, `line`): the translucent field or unselected choice on a layer, and the hairline between rows.
- **Editor surfaces** (`surface`, `surface-muted`, `surface-sunken`, `stage`): panels, the edit pane, inset areas, and the ground behind the paper.
- **Editor lines** (`border`, `border-strong`): pane and card edges; the stronger one for hover and small controls.
- **Editor text** (`heading`, `text`, `text-muted`): muted stays at 5.6:1 or better on neutral surfaces.
- **Danger** (`danger`): failed saves. Red controls are for deleting and for errors, nothing else.
- **Paper** (`paper`, `paper-ink`): the resume sheet, the same in both schemes.

### Named Rules
**The Same Layer Rule.** A section has one colour everywhere it is drawn. Take it from the shared section-to-layer map; never pick one by eye.

**The Named Colour Rule.** A section colour always sits beside a name or an icon. Colour is never the only sign.

**The Ink on Layers Rule.** Text on a layer is Plum Ink (6.3:1 or better) or its soft form (5:1 or better), in both schemes. Editor text colours do not go on layers.

**The Swatch in the Editor Rule.** Working panels stay neutral. Section colour appears there as a swatch, an icon tile, a meter bar or a light tint behind a tip or notice, not as a panel ground.

## Typography

**Display Font:** Gabarito (falls back to the body stack)
**Body Font:** Atkinson Hyperlegible Next (with ui-sans-serif, system-ui)
**Resume Font:** Inter by default, or whatever the resume template sets

**Character:** Gabarito is round and heavy, like the layers it sits on. Atkinson keeps similar letters apart, including its slashed zero, which suits small labels, numbers and people reading in a second language.

### Hierarchy
- **Display** (700, `display`): the landing headline and the closing one, balanced over two or three lines. Fixed at 2.625rem on phones, and reduced on short laptop screens so the start button stays in view.
- **Headline** (700, `headline`): one per landing band. Two sentences take a line each.
- **Layer title** (700, `layer-title`): section names on layers. The person's name on the top layer is larger, up to 2.875rem.
- **Title** (700, `title`): section and panel headings in the editor, in the body face.
- **Body** (400, `body`): landing text, held to 50 to 68 characters a line. Leads go up to 1.1875rem.
- **Editor body** (400, `body-editor`): resume lines and panel text. Fields become 1rem on touch screens so phones do not zoom.
- **Label** (600, `label`): field labels and row names, in sentence case. Secondary details beneath are 0.75rem.

### Named Rules
**The Read or Pressed Rule.** Anything read at length or pressed uses Atkinson. Gabarito is for headlines, layer names, the wordmark, the score and the few large landing controls that act as names.

**The Paper Sets Itself Rule.** Interface fonts and text rules never reach into the resume sheet. Its type comes from the template.

**The Sentence Case Rule.** Interface text is in sentence case with normal letter spacing. Badges have their capitals turned off for this reason.

## Layout

The landing page is a column of full-width bands with no space between them. One gutter (`max(clamp(20px, 4.4vw, 72px), (100vw - 1640px) / 2)`) gives the header and every band the same left edge. Bands use the `band` padding above and below. Most split into two columns with a 32px to 96px gap; the first screen splits 46 to 54, with the stack running off the right edge and each layer as thick as its section is on the page.

The editor fills the window and does not scroll as a whole. Three panes scroll separately: outline (216px to 272px), form (at least 340px) and page preview (at least 400px). Form content stops at 760px wide. Spacing inside panels is tight, from 4px to 20px.

Below 62em, landing bands become one column and the editor shows one pane at a time: a scrolling section strip at the top, tabs at the bottom within reach of a thumb. Below 40em, choices scroll sideways in one row, the main landing button fills the width, and dialogs rise from the bottom of the screen. Fixed bars leave room for the device's safe area.

### Named Rules
**The Touching Layers Rule.** Layers in a stack have no gap, no radius and no shadow between them.

**The Thumb Rule.** On a touch screen every control is at least 44px tall. The editor may be tighter for a mouse, down to 32px for icon buttons, and grows for coarse pointers.

## Elevation & Depth

Layers are flat. Depth on them comes from colour meeting colour. In the editor, surface tone and one-pixel borders separate panes, and plum-tinted shadows are kept for things that really sit on top. The paper always casts a shadow, because it is a sheet on a table.

### Shadow Vocabulary
- **Raised** (`box-shadow: var(--shadow-raised)`): entry cards in the editor. Barely there.
- **Card** (`box-shadow: var(--shadow-card)`): something being dragged.
- **Page** (`box-shadow: var(--shadow-page)`): the resume sheet on screen. Removed in print.
- **Float** (`box-shadow: var(--shadow-float)`): the message bar that offers undo.

### Named Rules
**The Flat Layer Rule.** A layer has no shadow, gradient or blur. If it needs separating, change the colour next to it.

## Shapes

Layers have square, cut edges. Things you handle are rounded: 10px for editor buttons and fields, 12px for landing choices and small buttons, 14px for large buttons and cards, 20px for the top of a phone sheet. Swatches are 4px squares with a fine inner line, and icon tiles 8px. The paper is nearly square.

A dashed outline means an empty place. On the landing page it marks something left out or not found, and in the editor it is where a file can be dropped. Rows for things that are missing are also shifted sideways, like a layer that is not in the slab yet.

The mark is a plum tile holding four layers with one pulled out of line. Its colours are fixed in both schemes.

Icons are Tabler outline icons, mostly 16px to 20px, and 22px in the phone tabs.

## Components

Shared behaviour: a press shrinks buttons to 97% over 150ms. Movement uses one curve, `cubic-bezier(0.23, 1, 0.32, 1)`. Focus is a 2px berry ring with a 2px offset in the editor, and a 3px ink outline on landing layers. Under reduced motion nothing slides, loops or scales.

### Buttons
Solid and plain, with one strong button in each group.
- **On a layer:** Press fill, 56px tall, 14px corners, bold 1.125rem text. The small form is 44px with 12px corners. Hover mixes in a little rose.
- **In the editor:** berry fill for the main action, 10px corners, weight 600. Outlined for the alternative, soft berry for adding or asking, and no background for quiet tools.
- **Text button:** underlined and still 44px tall on the landing page. The underline thickens on hover.
- **Disabled quiet tools:** fade to 45% and stay without a background, so they do not look selected.

### Chips
- **Choices on a layer:** real radio buttons drawn as 44px wells. Selected ones take the Press fill; hover adds a 2px inner ink line.
- **Skill chips in the editor:** outlined, 8px corners, 32px tall, or 44px on touch. Hidden ones fade and are struck through.

### Cards / Containers
- **Entry card:** raised surface, one-pixel border, 14px corners and the Raised shadow. It opens in place.
- **Grouped list:** one bordered 14px container with hairlines between rows, for suggestions, checks and job terms. Rows are not separate cards.
- **Selectable card:** a border at rest; when selected, soft berry fill with a berry ring edge.
- **Tip:** a 24% tint of the section's layer over the surface, with 12px corners.

### Inputs / Fields
- **On a layer:** a well with a fine inner line, 52px tall, 12px corners and 1.125rem text. The label is always above it.
- **In the editor:** white or raised surface, visible border, 10px corners, label above in weight 600. 46px tall on touch.
- **Resume lines:** plain text until focused, then a ring appears around the words. No box at rest.

### Navigation
- **Landing header:** sticky on rose, 68px tall and 60px on phones. Links get a well on hover and move into a side drawer below 62em.
- **Editor modes:** a segmented control in the header. On narrow screens it becomes bottom tabs with an icon over a label, the current one on soft berry.
- **Outline row:** drag handle, layer icon tile, name with a count beneath, then a menu. The current row is soft berry.
- **Section strip:** the outline on a phone. Swatch and name, with a 3px berry underline for the current section.

### The Stack
The signature. Layers take the colour of their section and slide to their new places when the order changes. On the landing page they are pulled out sideways on the way (620ms, 44px, 22ms apart); in the editor's outline the same movement is short (260ms, 14px). The correct order is there at once and only the drawing catches up. On the landing page any layer opens to show the lines inside it. The first screen lays the stack down once on load, readable from the first frame.

### Layer Meter
The check score as a slab: 30px bars that touch, filled as far as each group has got, under a large Gabarito number. Each bar has its name and value beside it.

### Undo Message
A plum bar near the bottom, pale rose at night, with one line about what just happened and an Undo button. It stays for six seconds and waits while pointed at or focused.

### The Paper
The real resume renderer, never a picture or a drawing of one. White, dark ink, light scheme only, with a page shadow on screen. Printing outputs the sheets alone.

## Do's and Don'ts

### Do:
- **Do** use the shared section-to-layer map for any new place a section appears, with its name or icon beside it.
- **Do** keep layers full width and touching on the landing page, and neutral panels in the editor.
- **Do** check every new layer or surface in both colour schemes, and use the tokens so the night value follows.
- **Do** use the existing restack movement when an order changes, and make sure the result is right without it.
- **Do** show the real product: the real renderer, the real comparison, and people clearly marked as invented.
- **Do** keep touch targets at 44px or more, and fields at 1rem text on touch screens.
- **Do** write plain, short sentences that say what happened or what a button does.

### Don't:
- **Don't** put gradients, textures, glass or shadows on layers.
- **Don't** use a layer colour as the only sign of a state or a section.
- **Don't** use red for anything except deleting and errors.
- **Don't** restyle the resume sheet from interface styles, darken it at night, or let a screen change alter print.
- **Don't** set forms, lists or long text in Gabarito.
- **Don't** add movement that delays the content or ignores reduced motion.
- **Don't** invent users, ratings, numbers or success rates.
