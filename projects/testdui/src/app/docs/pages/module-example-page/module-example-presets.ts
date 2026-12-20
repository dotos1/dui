/**
 * @fileoverview Module `projects/testdui/src/app/docs/pages/module-example-page/module-example-presets.ts` providing interactive scenario presets for all `@dotos1/dui` modules.
 * @zh 模块文件 `projects/testdui/src/app/docs/pages/module-example-page/module-example-presets.ts`，提供 `@dotos1/dui` 全量模块的可交互场景预设配置。
 */

import { i18nLazy, t } from '@dotos1/dui/translator';

/**
 * Type alias `PlaygroundMode` representing the interactive visual workbench mode.
 * @zh 类型别名 `PlaygroundMode`，表示可交互视觉工作台的渲染模式。
 */
export type PlaygroundMode =
  | 'color'
  | 'animation'
  | 'carousel'
  | 'overlay'
  | 'dnd-layout'
  | 'icon-svg'
  | 'input-utility'
  | 'core-service'
  | 'form-control'
  | 'toolbar'
  | 'pipe-codec'
  | 'ux-widget';

/**
 * Interface `ScenarioActionPreset` defining a quick-action button in the interactive workbench.
 * @zh 接口 `ScenarioActionPreset`，定义可交互示例工作台中的快捷操作按钮配置。
 */
export interface ScenarioActionPreset {
  /**
   * Property `id` (`string`) storing action identifier.
   * @zh 属性 `id`（类型：`string`），用于存储快捷动作唯一标识。
   */
  id: string;
  /**
   * Property `label` (`string`) storing button display label.
   * @zh 属性 `label`（类型：`string`），用于存储按钮显示文案。
   */
  label: string;
  /**
   * Property `payload` (`string`) storing action payload description.
   * @zh 属性 `payload`（类型：`string`），用于存储触发动作时的负载描述。
   */
  payload: string;
}

/**
 * Interface `ModuleScenarioPreset` defining the tailored interactive playground configuration for a module.
 * @zh 接口 `ModuleScenarioPreset`，定义单个模块专属的可交互演示场景配置。
 */
export interface ModuleScenarioPreset {
  /**
   * Property `mode` (`PlaygroundMode`) storing visual workbench mode.
   * @zh 属性 `mode`（类型：`PlaygroundMode`），用于存储视觉工作台模式。
   */
  mode: PlaygroundMode;
  /**
   * Property `title` (`string`) storing interactive demo title.
   * @zh 属性 `title`（类型：`string`），用于存储可交互演示标题。
   */
  title: string;
  /**
   * Property `subtitle` (`string`) storing interactive demo description.
   * @zh 属性 `subtitle`（类型：`string`），用于存储可交互演示说明文案。
   */
  subtitle: string;
  /**
   * Property `primaryLabel` (`string`) storing primary control label.
   * @zh 属性 `primaryLabel`（类型：`string`），用于存储主交互文本控件标签。
   */
  primaryLabel: string;
  /**
   * Property `primaryDefault` (`string`) storing default text value.
   * @zh 属性 `primaryDefault`（类型：`string`），用于存储主交互文本默认值。
   */
  primaryDefault: string;
  /**
   * Property `numericLabel` (`string`) storing numeric slider label.
   * @zh 属性 `numericLabel`（类型：`string`），用于存储数值滑块控件标签。
   */
  numericLabel: string;
  /**
   * Property `numericDefault` (`number`) storing default numeric value.
   * @zh 属性 `numericDefault`（类型：`number`），用于存储数值滑块默认值。
   */
  numericDefault: number;
  /**
   * Property `numericMin` (`number`) storing minimum slider value.
   * @zh 属性 `numericMin`（类型：`number`），用于存储数值滑块最小值。
   */
  numericMin: number;
  /**
   * Property `numericMax` (`number`) storing maximum slider value.
   * @zh 属性 `numericMax`（类型：`number`），用于存储数值滑块最大值。
   */
  numericMax: number;
  /**
   * Property `optionLabel` (`string`) storing option selector label.
   * @zh 属性 `optionLabel`（类型：`string`），用于存储模式下拉或枚举切换标签。
   */
  optionLabel: string;
  /**
   * Property `options` (`string[]`) storing selectable options.
   * @zh 属性 `options`（类型：`string[]`），用于存储可切换的枚举选项列表。
   */
  options: string[];
  /**
   * Property `toggleLabel` (`string`) storing boolean switch label.
   * @zh 属性 `toggleLabel`（类型：`string`），用于存储布尔开关标签。
   */
  toggleLabel: string;
  /**
   * Property `actions` (`ScenarioActionPreset[]`) storing preset interactive actions.
   * @zh 属性 `actions`（类型：`ScenarioActionPreset[]`），用于存储可点击的预设交互动作列表。
   */
  actions: ScenarioActionPreset[];
}

/**
 * Constant `MODULE_SCENARIO_PRESETS` mapping `<category>/<moduleId>` to tailored interactive configurations.
 * @zh 常量 `MODULE_SCENARIO_PRESETS`，将 `<category>/<moduleId>` 映射为专属可交互工作台配置。
 */
export const MODULE_SCENARIO_PRESETS: Record<string, ModuleScenarioPreset> = i18nLazy<Record<string, ModuleScenarioPreset>>(() => ({
  'base/index': {
    mode: 'core-service',
    title: t('PRESETS.base/index.title'),
    subtitle: t('PRESETS.base/index.subtitle'),
    primaryLabel: t('PRESETS.base/index.primaryLabel'),
    primaryDefault: 'dui-surface dui-elevated active',
    numericLabel: t('PRESETS.base/index.numericLabel'),
    numericDefault: 120,
    numericMin: 0,
    numericMax: 1000,
    optionLabel: t('PRESETS.base/index.optionLabel'),
    options: ['addClass', 'removeClass', 'attributes', 'setStyle', 'createElement'],
    toggleLabel: t('PRESETS.base/index.toggleLabel'),
    actions: [
      { id: 'addClass', label: t('PRESETS.base/index.actions.addClass.label'), payload: 'addClass(el, ["dui-focused", "dui-ripple"])' },
      { id: 'attrs', label: t('PRESETS.base/index.actions.attrs.label'), payload: 'attributes(el, { "data-dui-role": "surface" })' },
      { id: 'emit', label: t('PRESETS.base/index.actions.emit.label'), payload: '{ sender: Base, cancel: false, timestamp: Date.now() }' },
    ],
  },
  'common/animations': {
    mode: 'animation',
    title: t('PRESETS.common/animations.title'),
    subtitle: t('PRESETS.common/animations.subtitle'),
    primaryLabel: t('PRESETS.common/animations.primaryLabel'),
    primaryDefault: t('PRESETS.common/animations.primaryDefault'),
    numericLabel: t('PRESETS.common/animations.numericLabel'),
    numericDefault: 450,
    numericMin: 100,
    numericMax: 1500,
    optionLabel: t('PRESETS.common/animations.optionLabel'),
    options: ['FadeInOutAnimation', 'BounceAnimation', 'FlashAnimation', 'ShakeAnimation', 'SlideInOutAnimation', 'CollapseAnimation'],
    toggleLabel: t('PRESETS.common/animations.toggleLabel'),
    actions: [
      { id: 'play', label: t('PRESETS.common/animations.actions.play.label'), payload: 'trigger("fadeInOut", state: "in" -> "out" -> "in")' },
      { id: 'bounce', label: t('PRESETS.common/animations.actions.bounce.label'), payload: 'BounceAnimation({ duration: 450 })' },
      { id: 'collapse', label: t('PRESETS.common/animations.actions.collapse.label'), payload: 'CollapseAnimation({ collapsed: !state })' },
    ],
  },
  'common/backdrop': {
    mode: 'overlay',
    title: t('PRESETS.common/backdrop.title'),
    subtitle: t('PRESETS.common/backdrop.subtitle'),
    primaryLabel: t('PRESETS.common/backdrop.primaryLabel'),
    primaryDefault: t('PRESETS.common/backdrop.primaryDefault'),
    numericLabel: t('PRESETS.common/backdrop.numericLabel'),
    numericDefault: 55,
    numericMin: 10,
    numericMax: 95,
    optionLabel: t('PRESETS.common/backdrop.optionLabel'),
    options: ['dark', 'light', 'blur-glass', 'primary-tint'],
    toggleLabel: t('PRESETS.common/backdrop.toggleLabel'),
    actions: [
      { id: 'show', label: t('PRESETS.common/backdrop.actions.show.label'), payload: 'BackdropComponent.show({ opacity: 0.55 })' },
      { id: 'hide', label: t('PRESETS.common/backdrop.actions.hide.label'), payload: 'BackdropComponent.closed.emit()' },
      { id: 'click', label: t('PRESETS.common/backdrop.actions.click.label'), payload: 'onBackdropClick($event)' },
    ],
  },
  'common/carousel': {
    mode: 'carousel',
    title: t('PRESETS.common/carousel.title'),
    subtitle: t('PRESETS.common/carousel.subtitle'),
    primaryLabel: t('PRESETS.common/carousel.primaryLabel'),
    primaryDefault: t('PRESETS.common/carousel.primaryDefault'),
    numericLabel: t('PRESETS.common/carousel.numericLabel'),
    numericDefault: 3000,
    numericMin: 1000,
    numericMax: 8000,
    optionLabel: t('PRESETS.common/carousel.optionLabel'),
    options: ['primary', 'accent', 'warn', 'darkblue'],
    toggleLabel: t('PRESETS.common/carousel.toggleLabel'),
    actions: [
      { id: 'prev', label: t('PRESETS.common/carousel.actions.prev.label'), payload: 'carousel.previous()' },
      { id: 'next', label: t('PRESETS.common/carousel.actions.next.label'), payload: 'carousel.next()' },
      { id: 'slide0', label: t('PRESETS.common/carousel.actions.slide0.label'), payload: 'carousel.slideTo(0)' },
    ],
  },
  'common/clickout': {
    mode: 'overlay',
    title: t('PRESETS.common/clickout.title'),
    subtitle: t('PRESETS.common/clickout.subtitle'),
    primaryLabel: t('PRESETS.common/clickout.primaryLabel'),
    primaryDefault: t('PRESETS.common/clickout.primaryDefault'),
    numericLabel: t('PRESETS.common/clickout.numericLabel'),
    numericDefault: 50,
    numericMin: 0,
    numericMax: 500,
    optionLabel: t('PRESETS.common/clickout.optionLabel'),
    options: ['click', 'mousedown', 'mouseup', 'touchstart'],
    toggleLabel: t('PRESETS.common/clickout.toggleLabel'),
    actions: [
      { id: 'inside', label: t('PRESETS.common/clickout.actions.inside.label'), payload: 'insideClick: ignored by [clickOutside]' },
      { id: 'outside', label: t('PRESETS.common/clickout.actions.outside.label'), payload: 'clickOutside.emit(MouseEvent)' },
    ],
  },
  'common/clipboard': {
    mode: 'input-utility',
    title: t('PRESETS.common/clipboard.title'),
    subtitle: t('PRESETS.common/clipboard.subtitle'),
    primaryLabel: t('PRESETS.common/clipboard.primaryLabel'),
    primaryDefault: "import { ClipboardModule } from '@dotos1/dui/common/clipboard';",
    numericLabel: t('PRESETS.common/clipboard.numericLabel'),
    numericDefault: 1800,
    numericMin: 500,
    numericMax: 5000,
    optionLabel: t('PRESETS.common/clipboard.optionLabel'),
    options: [t('PRESETS.common/clipboard.options.0'), t('PRESETS.common/clipboard.options.1'), 'ClipboardService.copyFromContent()'],
    toggleLabel: t('PRESETS.common/clipboard.toggleLabel'),
    actions: [
      { id: 'copy', label: t('PRESETS.common/clipboard.actions.copy.label'), payload: 'ClipboardService.copyFromContent(text)' },
      { id: 'clear', label: t('PRESETS.common/clipboard.actions.clear.label'), payload: 'ClipboardService.destroy()' },
    ],
  },
  'common/colorpicker--common': {
    mode: 'color',
    title: t('PRESETS.common/colorpicker--common.title'),
    subtitle: t('PRESETS.common/colorpicker--common.subtitle'),
    primaryLabel: t('PRESETS.common/colorpicker--common.primaryLabel'),
    primaryDefault: '#1976D2',
    numericLabel: t('PRESETS.common/colorpicker--common.numericLabel'),
    numericDefault: 85,
    numericMin: 0,
    numericMax: 100,
    optionLabel: t('PRESETS.common/colorpicker--common.optionLabel'),
    options: ['HEX', 'RGBA', 'HSLA', 'HSVA'],
    toggleLabel: t('PRESETS.common/colorpicker--common.toggleLabel'),
    actions: [
      { id: 'sample1', label: t('PRESETS.common/colorpicker--common.actions.sample1.label'), payload: 'onChange({ hex: "#1976D2", rgb: { r: 25, g: 118, b: 210, a: 0.85 } })' },
      { id: 'sample2', label: t('PRESETS.common/colorpicker--common.actions.sample2.label'), payload: 'onChange({ hex: "#00897B", rgb: { r: 0, g: 137, b: 123, a: 0.9 } })' },
      { id: 'sample3', label: t('PRESETS.common/colorpicker--common.actions.sample3.label'), payload: 'onChange({ hex: "#FB8C00", rgb: { r: 251, g: 140, b: 0, a: 1 } })' },
    ],
  },
  'common/colorpicker--components': {
    mode: 'color',
    title: t('PRESETS.common/colorpicker--components.title'),
    subtitle: t('PRESETS.common/colorpicker--components.subtitle'),
    primaryLabel: t('PRESETS.common/colorpicker--components.primaryLabel'),
    primaryDefault: '#00ACC1',
    numericLabel: t('PRESETS.common/colorpicker--components.numericLabel'),
    numericDefault: 187,
    numericMin: 0,
    numericMax: 360,
    optionLabel: t('PRESETS.common/colorpicker--components.optionLabel'),
    options: ['color-chrome', 'color-circle', 'color-AlphaPicker', 'color-compact', 'color-swatches'],
    toggleLabel: t('PRESETS.common/colorpicker--components.toggleLabel'),
    actions: [
      { id: 'chrome', label: t('PRESETS.common/colorpicker--components.actions.chrome.label'), payload: '<color-chrome [color]="color" (onChangeComplete)="handleChange($event)">' },
      { id: 'circle', label: t('PRESETS.common/colorpicker--components.actions.circle.label'), payload: '<color-circle [colors]="palette" (onChange)="handleChange($event)">' },
    ],
  },
  'common/directives': {
    mode: 'core-service',
    title: t('PRESETS.common/directives.title'),
    subtitle: t('PRESETS.common/directives.subtitle'),
    primaryLabel: t('PRESETS.common/directives.primaryLabel'),
    primaryDefault: t('PRESETS.common/directives.primaryDefault'),
    numericLabel: t('PRESETS.common/directives.numericLabel'),
    numericDefault: 60,
    numericMin: 0,
    numericMax: 500,
    optionLabel: t('PRESETS.common/directives.optionLabel'),
    options: [t('PRESETS.common/directives.options.0'), t('PRESETS.common/directives.options.1'), t('PRESETS.common/directives.options.2')],
    toggleLabel: t('PRESETS.common/directives.toggleLabel'),
    actions: [
      { id: 'mount', label: t('PRESETS.common/directives.actions.mount.label'), payload: 'vcRef.createEmbeddedView(templateRef)' },
      { id: 'unmount', label: t('PRESETS.common/directives.actions.unmount.label'), payload: 'vcRef.clear()' },
    ],
  },
  'common/dnd': {
    mode: 'dnd-layout',
    title: t('PRESETS.common/dnd.title'),
    subtitle: t('PRESETS.common/dnd.subtitle'),
    primaryLabel: t('PRESETS.common/dnd.primaryLabel'),
    primaryDefault: '{ "id": "well-A12", "type": "sensor-node", "status": "online" }',
    numericLabel: t('PRESETS.common/dnd.numericLabel'),
    numericDefault: 12,
    numericMin: 0,
    numericMax: 48,
    optionLabel: t('PRESETS.common/dnd.optionLabel'),
    options: ['move', 'copy', 'link', 'copyMove'],
    toggleLabel: t('PRESETS.common/dnd.toggleLabel'),
    actions: [
      { id: 'dragstart', label: t('PRESETS.common/dnd.actions.dragstart.label'), payload: 'dndStart.emit({ event: DragEvent, data: wellNode })' },
      { id: 'drop', label: t('PRESETS.common/dnd.actions.drop.label'), payload: 'dndDrop.emit({ dropEffect: "move", index: 1, data: wellNode })' },
    ],
  },
  'common/dragselect': {
    mode: 'dnd-layout',
    title: t('PRESETS.common/dragselect.title'),
    subtitle: t('PRESETS.common/dragselect.subtitle'),
    primaryLabel: t('PRESETS.common/dragselect.primaryLabel'),
    primaryDefault: '.selectable-card',
    numericLabel: t('PRESETS.common/dragselect.numericLabel'),
    numericDefault: 15,
    numericMin: 1,
    numericMax: 50,
    optionLabel: t('PRESETS.common/dragselect.optionLabel'),
    options: [t('PRESETS.common/dragselect.options.0'), t('PRESETS.common/dragselect.options.1'), t('PRESETS.common/dragselect.options.2')],
    toggleLabel: t('PRESETS.common/dragselect.toggleLabel'),
    actions: [
      { id: 'selectAll', label: t('PRESETS.common/dragselect.actions.selectAll.label'), payload: 'dragSelect.setSelection(allItems)' },
      { id: 'invert', label: t('PRESETS.common/dragselect.actions.invert.label'), payload: 'dragSelect.toggleSelection(items)' },
      { id: 'clear', label: t('PRESETS.common/dragselect.actions.clear.label'), payload: 'clearSelection()' },
    ],
  },
  'common/dynamic': {
    mode: 'core-service',
    title: t('PRESETS.common/dynamic.title'),
    subtitle: t('PRESETS.common/dynamic.subtitle'),
    primaryLabel: t('PRESETS.common/dynamic.primaryLabel'),
    primaryDefault: t('PRESETS.common/dynamic.primaryDefault'),
    numericLabel: t('PRESETS.common/dynamic.numericLabel'),
    numericDefault: 1,
    numericMin: 1,
    numericMax: 20,
    optionLabel: t('PRESETS.common/dynamic.optionLabel'),
    options: ['MetricSummaryWidget', 'AlarmBannerWidget', 'RealtimeChartWidget'],
    toggleLabel: t('PRESETS.common/dynamic.toggleLabel'),
    actions: [
      { id: 'mount', label: t('PRESETS.common/dynamic.actions.mount.label'), payload: 'DynamicExtensionComponent.loadComponent(selectedType)' },
      { id: 'update', label: t('PRESETS.common/dynamic.actions.update.label'), payload: 'Object.assign(componentRef.instance, inputs)' },
    ],
  },
  'common/fileupload': {
    mode: 'input-utility',
    title: t('PRESETS.common/fileupload.title'),
    subtitle: t('PRESETS.common/fileupload.subtitle'),
    primaryLabel: t('PRESETS.common/fileupload.primaryLabel'),
    primaryDefault: '/api/v1/storage/upload',
    numericLabel: t('PRESETS.common/fileupload.numericLabel'),
    numericDefault: 25,
    numericMin: 1,
    numericMax: 200,
    optionLabel: t('PRESETS.common/fileupload.optionLabel'),
    options: ['image/*,application/pdf', '.las,.segy,.csv', t('PRESETS.common/fileupload.options.2')],
    toggleLabel: t('PRESETS.common/fileupload.toggleLabel'),
    actions: [
      { id: 'addFile', label: t('PRESETS.common/fileupload.actions.addFile.label'), payload: 'uploader.addToQueue([new File(["..."], "seismic-line-04.las")])' },
      { id: 'uploadAll', label: t('PRESETS.common/fileupload.actions.uploadAll.label'), payload: 'uploader.uploadAll()' },
      { id: 'clearQueue', label: t('PRESETS.common/fileupload.actions.clearQueue.label'), payload: 'uploader.clearQueue()' },
    ],
  },
  'common/icon': {
    mode: 'icon-svg',
    title: t('PRESETS.common/icon.title'),
    subtitle: t('PRESETS.common/icon.subtitle'),
    primaryLabel: t('PRESETS.common/icon.primaryLabel'),
    primaryDefault: 'explore',
    numericLabel: t('PRESETS.common/icon.numericLabel'),
    numericDefault: 32,
    numericMin: 16,
    numericMax: 72,
    optionLabel: t('PRESETS.common/icon.optionLabel'),
    options: ['explore', 'layers', 'bolt', 'palette', 'analytics', 'verified', 'cloud_done', 'terminal'],
    toggleLabel: t('PRESETS.common/icon.toggleLabel'),
    actions: [
      { id: 'switchIcon', label: t('PRESETS.common/icon.actions.switchIcon.label'), payload: '<dui-icon [name]="selectedIcon" [size]="size"></dui-icon>' },
      { id: 'loadFont', label: t('PRESETS.common/icon.actions.loadFont.label'), payload: 'fontLoader.loadFont("material-icons")' },
    ],
  },
  'common/icon-sprite': {
    mode: 'icon-svg',
    title: t('PRESETS.common/icon-sprite.title'),
    subtitle: t('PRESETS.common/icon-sprite.subtitle'),
    primaryLabel: 'Sprite Symbol ID',
    primaryDefault: 'gis-layer-stack',
    numericLabel: t('PRESETS.common/icon-sprite.numericLabel'),
    numericDefault: 36,
    numericMin: 16,
    numericMax: 80,
    optionLabel: t('PRESETS.common/icon-sprite.optionLabel'),
    options: ['gis-layer-stack', 'gis-well-marker', 'gis-seismic-wave', 'gis-compass-north', 'gis-ruler-measure'],
    toggleLabel: t('PRESETS.common/icon-sprite.toggleLabel'),
    actions: [
      { id: 'setPath', label: t('PRESETS.common/icon-sprite.actions.setPath.label'), payload: 'iconSpriteService.setPath("assets/svgicon/sprite.svg")' },
      { id: 'render', label: t('PRESETS.common/icon-sprite.actions.render.label'), payload: 'svg-icon-sprite[src="#gis-layer-stack"]' },
    ],
  },
  'common/iframe': {
    mode: 'input-utility',
    title: t('PRESETS.common/iframe.title'),
    subtitle: t('PRESETS.common/iframe.subtitle'),
    primaryLabel: t('PRESETS.common/iframe.primaryLabel'),
    primaryDefault: 'https://dotos.example.com/embed/dashboard?theme=light',
    numericLabel: t('PRESETS.common/iframe.numericLabel'),
    numericDefault: 220,
    numericMin: 120,
    numericMax: 480,
    optionLabel: t('PRESETS.common/iframe.optionLabel'),
    options: ['resourceUrl', 'url', 'html', 'style'],
    toggleLabel: t('PRESETS.common/iframe.toggleLabel'),
    actions: [
      { id: 'sanitize', label: t('PRESETS.common/iframe.actions.sanitize.label'), payload: 'safePipe.transform(url, "resourceUrl")' },
      { id: 'reload', label: t('PRESETS.common/iframe.actions.reload.label'), payload: 'iframeComponent.reload()' },
    ],
  },
  'common/inline-svg': {
    mode: 'icon-svg',
    title: t('PRESETS.common/inline-svg.title'),
    subtitle: t('PRESETS.common/inline-svg.subtitle'),
    primaryLabel: t('PRESETS.common/inline-svg.primaryLabel'),
    primaryDefault: 'assets/logo.svg',
    numericLabel: t('PRESETS.common/inline-svg.numericLabel'),
    numericDefault: 48,
    numericMin: 20,
    numericMax: 120,
    optionLabel: t('PRESETS.common/inline-svg.optionLabel'),
    options: ['replace-contents', 'prepend', 'append', 'symbol-mode'],
    toggleLabel: t('PRESETS.common/inline-svg.toggleLabel'),
    actions: [
      { id: 'inject', label: t('PRESETS.common/inline-svg.actions.inject.label'), payload: 'inlineSVGDirective.insertSVG()' },
      { id: 'symbol', label: t('PRESETS.common/inline-svg.actions.symbol.label'), payload: 'createSymbolSvg(svgElement, "logo-symbol")' },
    ],
  },
  'common/keyboard': {
    mode: 'input-utility',
    title: t('PRESETS.common/keyboard.title'),
    subtitle: t('PRESETS.common/keyboard.subtitle'),
    primaryLabel: t('PRESETS.common/keyboard.primaryLabel'),
    primaryDefault: 'ctrl + shift + k',
    numericLabel: t('PRESETS.common/keyboard.numericLabel'),
    numericDefault: 250,
    numericMin: 50,
    numericMax: 1000,
    optionLabel: t('PRESETS.common/keyboard.optionLabel'),
    options: [t('PRESETS.common/keyboard.options.0'), 'AllowIn.Input', 'AllowIn.Textarea', 'AllowIn.Select'],
    toggleLabel: t('PRESETS.common/keyboard.toggleLabel'),
    actions: [
      { id: 'ctrlK', label: t('PRESETS.common/keyboard.actions.ctrlK.label'), payload: 'ShortcutEvent({ key: "ctrl + shift + k", preventDefault: true })' },
      { id: 'ctrlS', label: t('PRESETS.common/keyboard.actions.ctrlS.label'), payload: 'ShortcutEvent({ key: "ctrl + s", command: "saveWorkspace" })' },
      { id: 'esc', label: t('PRESETS.common/keyboard.actions.esc.label'), payload: 'ShortcutEvent({ key: "esc", command: "dismissOverlay" })' },
    ],
  },
  'common/matcolorpicker': {
    mode: 'color',
    title: t('PRESETS.common/matcolorpicker.title'),
    subtitle: t('PRESETS.common/matcolorpicker.subtitle'),
    primaryLabel: t('PRESETS.common/matcolorpicker.primaryLabel'),
    primaryDefault: '#7B1FA2',
    numericLabel: t('PRESETS.common/matcolorpicker.numericLabel'),
    numericDefault: 6,
    numericMin: 3,
    numericMax: 10,
    optionLabel: t('PRESETS.common/matcolorpicker.optionLabel'),
    options: ['hex', 'rgb', 'hsl'],
    toggleLabel: t('PRESETS.common/matcolorpicker.toggleLabel'),
    actions: [
      { id: 'pickPrimary', label: t('PRESETS.common/matcolorpicker.actions.pickPrimary.label'), payload: 'control.setValue("#7B1FA2")' },
      { id: 'pickCyan', label: t('PRESETS.common/matcolorpicker.actions.pickCyan.label'), payload: 'control.setValue("#0097A7")' },
    ],
  },
  'common/media': {
    mode: 'input-utility',
    title: t('PRESETS.common/media.title'),
    subtitle: t('PRESETS.common/media.subtitle'),
    primaryLabel: t('PRESETS.common/media.primaryLabel'),
    primaryDefault: 'layout-compact sidebar-collapsed',
    numericLabel: t('PRESETS.common/media.numericLabel'),
    numericDefault: 1280,
    numericMin: 320,
    numericMax: 1920,
    optionLabel: t('PRESETS.common/media.optionLabel'),
    options: ['gt-md (>= 1280px)', 'md (960px - 1279px)', 'sm (600px - 959px)', 'xs (< 600px)'],
    toggleLabel: t('PRESETS.common/media.toggleLabel'),
    actions: [
      { id: 'desktop', label: t('PRESETS.common/media.actions.desktop.label'), payload: 'mediaService.query("gt-md") => true' },
      { id: 'mobile', label: t('PRESETS.common/media.actions.mobile.label'), payload: 'mediaService.query("xs") => true' },
    ],
  },
  'common/message': {
    mode: 'overlay',
    title: t('PRESETS.common/message.title'),
    subtitle: t('PRESETS.common/message.subtitle'),
    primaryLabel: t('PRESETS.common/message.primaryLabel'),
    primaryDefault: t('PRESETS.common/message.primaryDefault'),
    numericLabel: t('PRESETS.common/message.numericLabel'),
    numericDefault: 14,
    numericMin: 8,
    numericMax: 28,
    optionLabel: t('PRESETS.common/message.optionLabel'),
    options: [t('PRESETS.common/message.options.0'), t('PRESETS.common/message.options.1'), t('PRESETS.common/message.options.2'), t('PRESETS.common/message.options.3')],
    toggleLabel: t('PRESETS.common/message.toggleLabel'),
    actions: [
      { id: 'toggle', label: t('PRESETS.common/message.actions.toggle.label'), payload: 'messageComponent.toggle()' },
      { id: 'close', label: t('PRESETS.common/message.actions.close.label'), payload: 'messageComponent.close()' },
    ],
  },
  'common/notifications': {
    mode: 'overlay',
    title: t('PRESETS.common/notifications.title'),
    subtitle: t('PRESETS.common/notifications.subtitle'),
    primaryLabel: t('PRESETS.common/notifications.primaryLabel'),
    primaryDefault: t('PRESETS.common/notifications.primaryDefault'),
    numericLabel: t('PRESETS.common/notifications.numericLabel'),
    numericDefault: 24,
    numericMin: 0,
    numericMax: 150,
    optionLabel: t('PRESETS.common/notifications.optionLabel'),
    options: [t('PRESETS.common/notifications.options.0'), t('PRESETS.common/notifications.options.1'), t('PRESETS.common/notifications.options.2'), t('PRESETS.common/notifications.options.3')],
    toggleLabel: t('PRESETS.common/notifications.toggleLabel'),
    actions: [
      { id: 'inc', label: t('PRESETS.common/notifications.actions.inc.label'), payload: 'count = count + 5' },
      { id: 'overflow', label: t('PRESETS.common/notifications.actions.overflow.label'), payload: 'count = 120 -> displays "99+"' },
      { id: 'zero', label: t('PRESETS.common/notifications.actions.zero.label'), payload: 'count = 0' },
    ],
  },
  'common/password': {
    mode: 'input-utility',
    title: t('PRESETS.common/password.title'),
    subtitle: t('PRESETS.common/password.subtitle'),
    primaryLabel: t('PRESETS.common/password.primaryLabel'),
    primaryDefault: 'DotOS#2026!Secure',
    numericLabel: t('PRESETS.common/password.numericLabel'),
    numericDefault: 12,
    numericMin: 6,
    numericMax: 24,
    optionLabel: t('PRESETS.common/password.optionLabel'),
    options: [t('PRESETS.common/password.options.0'), t('PRESETS.common/password.options.1'), t('PRESETS.common/password.options.2')],
    toggleLabel: t('PRESETS.common/password.toggleLabel'),
    actions: [
      { id: 'toggleVis', label: t('PRESETS.common/password.actions.toggleVis.label'), payload: 'togglePasswordComponent.toggle()' },
      { id: 'genStrong', label: t('PRESETS.common/password.actions.genStrong.label'), payload: 'value = "Dui$98_Kp!42xZ"' },
    ],
  },
  'common/perfect-scrollbar': {
    mode: 'dnd-layout',
    title: t('PRESETS.common/perfect-scrollbar.title'),
    subtitle: t('PRESETS.common/perfect-scrollbar.subtitle'),
    primaryLabel: t('PRESETS.common/perfect-scrollbar.primaryLabel'),
    primaryDefault: t('PRESETS.common/perfect-scrollbar.primaryDefault'),
    numericLabel: t('PRESETS.common/perfect-scrollbar.numericLabel'),
    numericDefault: 18,
    numericMin: 5,
    numericMax: 50,
    optionLabel: t('PRESETS.common/perfect-scrollbar.optionLabel'),
    options: [t('PRESETS.common/perfect-scrollbar.options.0'), t('PRESETS.common/perfect-scrollbar.options.1'), t('PRESETS.common/perfect-scrollbar.options.2')],
    toggleLabel: t('PRESETS.common/perfect-scrollbar.toggleLabel'),
    actions: [
      { id: 'scrollTop', label: t('PRESETS.common/perfect-scrollbar.actions.scrollTop.label'), payload: 'ps.scrollToTop(0, 300)' },
      { id: 'scrollBottom', label: t('PRESETS.common/perfect-scrollbar.actions.scrollBottom.label'), payload: 'ps.scrollToBottom(0, 300)' },
    ],
  },
  'common/popover': {
    mode: 'overlay',
    title: t('PRESETS.common/popover.title'),
    subtitle: t('PRESETS.common/popover.subtitle'),
    primaryLabel: t('PRESETS.common/popover.primaryLabel'),
    primaryDefault: t('PRESETS.common/popover.primaryDefault'),
    numericLabel: t('PRESETS.common/popover.numericLabel'),
    numericDefault: 200,
    numericMin: 0,
    numericMax: 600,
    optionLabel: t('PRESETS.common/popover.optionLabel'),
    options: [t('PRESETS.common/popover.options.0'), t('PRESETS.common/popover.options.1'), t('PRESETS.common/popover.options.2'), t('PRESETS.common/popover.options.3')],
    toggleLabel: t('PRESETS.common/popover.toggleLabel'),
    actions: [
      { id: 'open', label: t('PRESETS.common/popover.actions.open.label'), payload: 'popoverTarget.openPopover()' },
      { id: 'close', label: t('PRESETS.common/popover.actions.close.label'), payload: 'popoverTarget.closePopover()' },
    ],
  },
  'common/print': {
    mode: 'overlay',
    title: t('PRESETS.common/print.title'),
    subtitle: t('PRESETS.common/print.subtitle'),
    primaryLabel: t('PRESETS.common/print.primaryLabel'),
    primaryDefault: t('PRESETS.common/print.primaryDefault'),
    numericLabel: t('PRESETS.common/print.numericLabel'),
    numericDefault: 15,
    numericMin: 5,
    numericMax: 40,
    optionLabel: t('PRESETS.common/print.optionLabel'),
    options: [t('PRESETS.common/print.options.0'), t('PRESETS.common/print.options.1'), t('PRESETS.common/print.options.2')],
    toggleLabel: t('PRESETS.common/print.toggleLabel'),
    actions: [
      { id: 'preview', label: t('PRESETS.common/print.actions.preview.label'), payload: 'PrintService.print("#report-print-section")' },
      { id: 'exportHtml', label: t('PRESETS.common/print.actions.exportHtml.label'), payload: 'PrintDirective.buildPrintWindowHtml()' },
    ],
  },
  'common/resize-element': {
    mode: 'dnd-layout',
    title: t('PRESETS.common/resize-element.title'),
    subtitle: t('PRESETS.common/resize-element.subtitle'),
    primaryLabel: t('PRESETS.common/resize-element.primaryLabel'),
    primaryDefault: t('PRESETS.common/resize-element.primaryDefault'),
    numericLabel: t('PRESETS.common/resize-element.numericLabel'),
    numericDefault: 360,
    numericMin: 180,
    numericMax: 640,
    optionLabel: t('PRESETS.common/resize-element.optionLabel'),
    options: [t('PRESETS.common/resize-element.options.0'), t('PRESETS.common/resize-element.options.1'), t('PRESETS.common/resize-element.options.2'), t('PRESETS.common/resize-element.options.3')],
    toggleLabel: t('PRESETS.common/resize-element.toggleLabel'),
    actions: [
      { id: 'compact', label: t('PRESETS.common/resize-element.actions.compact.label'), payload: 'resizeEnd.emit({ rectangle: { width: 240, height: 140 } })' },
      { id: 'wide', label: t('PRESETS.common/resize-element.actions.wide.label'), payload: 'resizeEnd.emit({ rectangle: { width: 520, height: 220 } })' },
    ],
  },
  'common/screenfull': {
    mode: 'overlay',
    title: t('PRESETS.common/screenfull.title'),
    subtitle: t('PRESETS.common/screenfull.subtitle'),
    primaryLabel: t('PRESETS.common/screenfull.primaryLabel'),
    primaryDefault: '#dui-immersive-stage',
    numericLabel: t('PRESETS.common/screenfull.numericLabel'),
    numericDefault: 150,
    numericMin: 0,
    numericMax: 500,
    optionLabel: t('PRESETS.common/screenfull.optionLabel'),
    options: [t('PRESETS.common/screenfull.options.0'), t('PRESETS.common/screenfull.options.1'), t('PRESETS.common/screenfull.options.2')],
    toggleLabel: t('PRESETS.common/screenfull.toggleLabel'),
    actions: [
      { id: 'toggleFs', label: t('PRESETS.common/screenfull.actions.toggleFs.label'), payload: 'screenfullService.toggle(element)' },
      { id: 'exitFs', label: t('PRESETS.common/screenfull.actions.exitFs.label'), payload: 'screenfullService.exit()' },
    ],
  },
  'common/scrollbar': {
    mode: 'dnd-layout',
    title: t('PRESETS.common/scrollbar.title'),
    subtitle: t('PRESETS.common/scrollbar.subtitle'),
    primaryLabel: t('PRESETS.common/scrollbar.primaryLabel'),
    primaryDefault: t('PRESETS.common/scrollbar.primaryDefault'),
    numericLabel: t('PRESETS.common/scrollbar.numericLabel'),
    numericDefault: 8,
    numericMin: 4,
    numericMax: 16,
    optionLabel: t('PRESETS.common/scrollbar.optionLabel'),
    options: [t('PRESETS.common/scrollbar.options.0'), t('PRESETS.common/scrollbar.options.1'), t('PRESETS.common/scrollbar.options.2')],
    toggleLabel: t('PRESETS.common/scrollbar.toggleLabel'),
    actions: [
      { id: 'scrollToTop', label: t('PRESETS.common/scrollbar.actions.scrollToTop.label'), payload: 'scrollbarRef.scrollTo({ top: 0, duration: 250 })' },
      { id: 'scrollToEnd', label: t('PRESETS.common/scrollbar.actions.scrollToEnd.label'), payload: 'scrollbarRef.scrollTo({ bottom: 0, duration: 250 })' },
    ],
  },
  'common/stop-propagation': {
    mode: 'overlay',
    title: t('PRESETS.common/stop-propagation.title'),
    subtitle: t('PRESETS.common/stop-propagation.subtitle'),
    primaryLabel: t('PRESETS.common/stop-propagation.primaryLabel'),
    primaryDefault: t('PRESETS.common/stop-propagation.primaryDefault'),
    numericLabel: t('PRESETS.common/stop-propagation.numericLabel'),
    numericDefault: 3,
    numericMin: 0,
    numericMax: 50,
    optionLabel: t('PRESETS.common/stop-propagation.optionLabel'),
    options: ['click + dblclick', 'mousedown + mouseup', 'drop + dragover ([duiStopDropPropagation])'],
    toggleLabel: t('PRESETS.common/stop-propagation.toggleLabel'),
    actions: [
      { id: 'innerClick', label: t('PRESETS.common/stop-propagation.actions.innerClick.label'), payload: 'event.stopPropagation() executed' },
      { id: 'outerClick', label: t('PRESETS.common/stop-propagation.actions.outerClick.label'), payload: 'parentContainerClick triggered' },
    ],
  },
  'common/trigger': {
    mode: 'overlay',
    title: t('PRESETS.common/trigger.title'),
    subtitle: t('PRESETS.common/trigger.subtitle'),
    primaryLabel: t('PRESETS.common/trigger.primaryLabel'),
    primaryDefault: 'popup-inspector-panel-01',
    numericLabel: t('PRESETS.common/trigger.numericLabel'),
    numericDefault: 80,
    numericMin: 0,
    numericMax: 400,
    optionLabel: t('PRESETS.common/trigger.optionLabel'),
    options: [t('PRESETS.common/trigger.options.0'), t('PRESETS.common/trigger.options.1'), t('PRESETS.common/trigger.options.2')],
    toggleLabel: t('PRESETS.common/trigger.toggleLabel'),
    actions: [
      { id: 'triggerOpen', label: t('PRESETS.common/trigger.actions.triggerOpen.label'), payload: 'triggerPopup.open()' },
      { id: 'triggerClose', label: t('PRESETS.common/trigger.actions.triggerClose.label'), payload: 'triggerPopup.close()' },
    ],
  },
  'core/angular2parse': {
    mode: 'core-service',
    title: t('PRESETS.core/angular2parse.title'),
    subtitle: t('PRESETS.core/angular2parse.subtitle'),
    primaryLabel: t('PRESETS.core/angular2parse.primaryLabel'),
    primaryDefault: t('PRESETS.core/angular2parse.primaryDefault'),
    numericLabel: t('PRESETS.core/angular2parse.numericLabel'),
    numericDefault: 25,
    numericMin: 0,
    numericMax: 100,
    optionLabel: t('PRESETS.core/angular2parse.optionLabel'),
    options: [t('PRESETS.core/angular2parse.options.0'), t('PRESETS.core/angular2parse.options.1'), t('PRESETS.core/angular2parse.options.2'), t('PRESETS.core/angular2parse.options.3')],
    toggleLabel: t('PRESETS.core/angular2parse.toggleLabel'),
    actions: [
      { id: 'parse', label: t('PRESETS.core/angular2parse.actions.parse.label'), payload: 'parser.parseBinding(expr, "module-example")' },
      { id: 'eval', label: t('PRESETS.core/angular2parse.actions.eval.label'), payload: 'ast.eval({ user: { role: "admin" }, metrics: { count: 25 } })' },
    ],
  },
  'core/animation': {
    mode: 'animation',
    title: t('PRESETS.core/animation.title'),
    subtitle: t('PRESETS.core/animation.subtitle'),
    primaryLabel: t('PRESETS.core/animation.primaryLabel'),
    primaryDefault: t('PRESETS.core/animation.primaryDefault'),
    numericLabel: t('PRESETS.core/animation.numericLabel'),
    numericDefault: 375,
    numericMin: 150,
    numericMax: 1000,
    optionLabel: t('PRESETS.core/animation.optionLabel'),
    options: [
      'STANDARD_CURVE: cubic-bezier(0.4, 0.0, 0.2, 1)',
      'DECELERATION_CURVE: cubic-bezier(0.0, 0.0, 0.2, 1)',
      'ACCELERATION_CURVE: cubic-bezier(0.4, 0.0, 1, 1)',
      'SHARP_CURVE: cubic-bezier(0.4, 0.0, 0.6, 1)',
    ],
    toggleLabel: t('PRESETS.core/animation.toggleLabel'),
    actions: [
      { id: 'runCurve', label: t('PRESETS.core/animation.actions.runCurve.label'), payload: 'applyTransition(AnimationCurves.STANDARD_CURVE, AnimationDurations.COMPLEX)' },
    ],
  },
  'core/auth': {
    mode: 'core-service',
    title: t('PRESETS.core/auth.title'),
    subtitle: t('PRESETS.core/auth.subtitle'),
    primaryLabel: t('PRESETS.core/auth.primaryLabel'),
    primaryDefault: 'chief.engineer@dotos.cn (ROLE_ARCHITECT)',
    numericLabel: t('PRESETS.core/auth.numericLabel'),
    numericDefault: 45,
    numericMin: 0,
    numericMax: 120,
    optionLabel: t('PRESETS.core/auth.optionLabel'),
    options: [t('PRESETS.core/auth.options.0'), t('PRESETS.core/auth.options.1'), t('PRESETS.core/auth.options.2')],
    toggleLabel: t('PRESETS.core/auth.toggleLabel'),
    actions: [
      { id: 'login', label: t('PRESETS.core/auth.actions.login.label'), payload: 'authService.setToken("eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...")' },
      { id: 'checkGuard', label: t('PRESETS.core/auth.actions.checkGuard.label'), payload: 'AuthGuard.canActivate(routeSnapshot) => true' },
      { id: 'logout', label: t('PRESETS.core/auth.actions.logout.label'), payload: 'authService.clearToken()' },
    ],
  },
  'core/auth--lock': {
    mode: 'core-service',
    title: t('PRESETS.core/auth--lock.title'),
    subtitle: t('PRESETS.core/auth--lock.subtitle'),
    primaryLabel: t('PRESETS.core/auth--lock.primaryLabel'),
    primaryDefault: 'dotos-unlock-2026',
    numericLabel: t('PRESETS.core/auth--lock.numericLabel'),
    numericDefault: 300,
    numericMin: 30,
    numericMax: 1800,
    optionLabel: t('PRESETS.core/auth--lock.optionLabel'),
    options: [t('PRESETS.core/auth--lock.options.0'), t('PRESETS.core/auth--lock.options.1'), t('PRESETS.core/auth--lock.options.2'), t('PRESETS.core/auth--lock.options.3')],
    toggleLabel: t('PRESETS.core/auth--lock.toggleLabel'),
    actions: [
      { id: 'lockNow', label: t('PRESETS.core/auth--lock.actions.lockNow.label'), payload: 'dialog.open(LockscreenDialog)' },
      { id: 'unlock', label: t('PRESETS.core/auth--lock.actions.unlock.label'), payload: 'lockDialog.unlockWithPassword(password) => USER_STATUS_CODES.ACTIVE' },
    ],
  },
  'core/behaviors': {
    mode: 'core-service',
    title: t('PRESETS.core/behaviors.title'),
    subtitle: t('PRESETS.core/behaviors.subtitle'),
    primaryLabel: t('PRESETS.core/behaviors.primaryLabel'),
    primaryDefault: 'MixinEnhancedControl#01',
    numericLabel: t('PRESETS.core/behaviors.numericLabel'),
    numericDefault: 4,
    numericMin: 0,
    numericMax: 50,
    optionLabel: t('PRESETS.core/behaviors.optionLabel'),
    options: ['mixinDisabled + mixinDisableRipple', 'mixinControlValueAccessor', 'mixinErrorState + IHasChangeDetectorRef'],
    toggleLabel: t('PRESETS.core/behaviors.toggleLabel'),
    actions: [
      { id: 'writeVal', label: t('PRESETS.core/behaviors.actions.writeVal.label'), payload: 'instance.writeValue("Updated via ControlValueAccessor")' },
      { id: 'toggleDis', label: t('PRESETS.core/behaviors.actions.toggleDis.label'), payload: 'instance.disabled = !instance.disabled' },
    ],
  },
  'core/cache': {
    mode: 'core-service',
    title: t('PRESETS.core/cache.title'),
    subtitle: t('PRESETS.core/cache.subtitle'),
    primaryLabel: t('PRESETS.core/cache.primaryLabel'),
    primaryDefault: 'layer:seismic-3d = {cachedAt: "10:24:00", sizeKB: 420}',
    numericLabel: t('PRESETS.core/cache.numericLabel'),
    numericDefault: 32,
    numericMin: 4,
    numericMax: 128,
    optionLabel: t('PRESETS.core/cache.optionLabel'),
    options: ['add(key, item)', 'get(key)', 'filterBy(fn)', 'sort(property, dir)', 'clear()'],
    toggleLabel: t('PRESETS.core/cache.toggleLabel'),
    actions: [
      { id: 'putCache', label: t('PRESETS.core/cache.actions.putCache.label'), payload: 'collection.add("layer:seismic-3d", payload)' },
      { id: 'sortCache', label: t('PRESETS.core/cache.actions.sortCache.label'), payload: 'collection.sort("key", "ASC")' },
      { id: 'clearCache', label: t('PRESETS.core/cache.actions.clearCache.label'), payload: 'collection.clear()' },
    ],
  },
  'core/color': {
    mode: 'color',
    title: t('PRESETS.core/color.title'),
    subtitle: t('PRESETS.core/color.subtitle'),
    primaryLabel: t('PRESETS.core/color.primaryLabel'),
    primaryDefault: '#1E88E5',
    numericLabel: t('PRESETS.core/color.numericLabel'),
    numericDefault: 15,
    numericMin: 0,
    numericMax: 50,
    optionLabel: t('PRESETS.core/color.optionLabel'),
    options: [t('PRESETS.core/color.options.0'), t('PRESETS.core/color.options.1'), t('PRESETS.core/color.options.2'), t('PRESETS.core/color.options.3'), t('PRESETS.core/color.options.4')],
    toggleLabel: t('PRESETS.core/color.toggleLabel'),
    actions: [
      { id: 'lighten', label: t('PRESETS.core/color.actions.lighten.label'), payload: 'new Color("#1E88E5").lighten(15).toHexString()' },
      { id: 'darken', label: t('PRESETS.core/color.actions.darken.label'), payload: 'new Color("#1E88E5").darken(15).toRgbString()' },
      { id: 'complement', label: t('PRESETS.core/color.actions.complement.label'), payload: 'new Color("#1E88E5").complement().toHexString()' },
    ],
  },
  'core/config': {
    mode: 'core-service',
    title: t('PRESETS.core/config.title'),
    subtitle: t('PRESETS.core/config.subtitle'),
    primaryLabel: t('PRESETS.core/config.primaryLabel'),
    primaryDefault: 'platform.apiEndpoint',
    numericLabel: t('PRESETS.core/config.numericLabel'),
    numericDefault: 15000,
    numericMin: 1000,
    numericMax: 60000,
    optionLabel: t('PRESETS.core/config.optionLabel'),
    options: [t('PRESETS.core/config.options.0'), t('PRESETS.core/config.options.1'), t('PRESETS.core/config.options.2')],
    toggleLabel: t('PRESETS.core/config.toggleLabel'),
    actions: [
      { id: 'getCfg', label: t('PRESETS.core/config.actions.getCfg.label'), payload: 'configService.getSettings("platform.apiEndpoint")' },
      { id: 'mergeCfg', label: t('PRESETS.core/config.actions.mergeCfg.label'), payload: 'configMergeLoader.load() => merged 14 keys' },
    ],
  },
  'core/cookie': {
    mode: 'core-service',
    title: t('PRESETS.core/cookie.title'),
    subtitle: t('PRESETS.core/cookie.subtitle'),
    primaryLabel: t('PRESETS.core/cookie.primaryLabel'),
    primaryDefault: 'dui_prefer_lang=zh_CN; SameSite=Lax',
    numericLabel: t('PRESETS.core/cookie.numericLabel'),
    numericDefault: 7,
    numericMin: 1,
    numericMax: 365,
    optionLabel: t('PRESETS.core/cookie.optionLabel'),
    options: ['Lax', 'Strict', 'None; Secure'],
    toggleLabel: t('PRESETS.core/cookie.toggleLabel'),
    actions: [
      { id: 'setCookie', label: t('PRESETS.core/cookie.actions.setCookie.label'), payload: 'Cookie.set("dui_prefer_lang", "zh_CN", 7, "/")' },
      { id: 'getCookie', label: t('PRESETS.core/cookie.actions.getCookie.label'), payload: 'Cookie.getAll() => { dui_prefer_lang: "zh_CN" }' },
      { id: 'delCookie', label: t('PRESETS.core/cookie.actions.delCookie.label'), payload: 'Cookie.delete("dui_prefer_lang", "/")' },
    ],
  },
  'core/crypt': {
    mode: 'core-service',
    title: t('PRESETS.core/crypt.title'),
    subtitle: t('PRESETS.core/crypt.subtitle'),
    primaryLabel: t('PRESETS.core/crypt.primaryLabel'),
    primaryDefault: 'DotOS-DUI-Enterprise-Token-2026',
    numericLabel: t('PRESETS.core/crypt.numericLabel'),
    numericDefault: 16,
    numericMin: 1,
    numericMax: 64,
    optionLabel: t('PRESETS.core/crypt.optionLabel'),
    options: ['base64.encode / decode', t('PRESETS.core/crypt.options.1'), t('PRESETS.core/crypt.options.2')],
    toggleLabel: t('PRESETS.core/crypt.toggleLabel'),
    actions: [
      { id: 'encode64', label: t('PRESETS.core/crypt.actions.encode64.label'), payload: 'base64.encode(plainText)' },
      { id: 'decode64', label: t('PRESETS.core/crypt.actions.decode64.label'), payload: 'base64.decode(encodedText)' },
      { id: 'hash', label: t('PRESETS.core/crypt.actions.hash.label'), payload: 'encrypt.hash(plainText)' },
    ],
  },
  'core/decorators': {
    mode: 'core-service',
    title: t('PRESETS.core/decorators.title'),
    subtitle: t('PRESETS.core/decorators.subtitle'),
    primaryLabel: t('PRESETS.core/decorators.primaryLabel'),
    primaryDefault: '48',
    numericLabel: t('PRESETS.core/decorators.numericLabel'),
    numericDefault: 16,
    numericMin: 0,
    numericMax: 200,
    optionLabel: t('PRESETS.core/decorators.optionLabel'),
    options: ['coerceCssPixelValue(val)', 'coerceBoolean(val)', 'coerceNumber(val, fallback)', 'coerceStringArray(val)'],
    toggleLabel: t('PRESETS.core/decorators.toggleLabel'),
    actions: [
      { id: 'pixel', label: t('PRESETS.core/decorators.actions.pixel.label'), payload: 'coerceCssPixelValue("48") => "48px"' },
      { id: 'bool', label: t('PRESETS.core/decorators.actions.bool.label'), payload: 'coerceBoolean("") => true' },
      { id: 'array', label: t('PRESETS.core/decorators.actions.array.label'), payload: 'coerceStringArray("a,b,c") => ["a", "b", "c"]' },
    ],
  },
  'core/dynamic': {
    mode: 'core-service',
    title: t('PRESETS.core/dynamic.title'),
    subtitle: t('PRESETS.core/dynamic.subtitle'),
    primaryLabel: t('PRESETS.core/dynamic.primaryLabel'),
    primaryDefault: 'dynamic-telemetry-panel',
    numericLabel: t('PRESETS.core/dynamic.numericLabel'),
    numericDefault: 5,
    numericMin: 1,
    numericMax: 60,
    optionLabel: t('PRESETS.core/dynamic.optionLabel'),
    options: [t('PRESETS.core/dynamic.options.0'), t('PRESETS.core/dynamic.options.1')],
    toggleLabel: t('PRESETS.core/dynamic.toggleLabel'),
    actions: [
      { id: 'renderDyn', label: t('PRESETS.core/dynamic.actions.renderDyn.label'), payload: '<dui-dynamic [component]="targetComponent"></dui-dynamic>' },
      { id: 'safeUrl', label: t('PRESETS.core/dynamic.actions.safeUrl.label'), payload: 'safeurlPipe.transform(rawUrl)' },
    ],
  },
  'core/form': {
    mode: 'form-control',
    title: t('PRESETS.core/form.title'),
    subtitle: t('PRESETS.core/form.subtitle'),
    primaryLabel: t('PRESETS.core/form.primaryLabel'),
    primaryDefault: 'wellbore.casing.outerDiameterMm',
    numericLabel: t('PRESETS.core/form.numericLabel'),
    numericDefault: 244,
    numericMin: 50,
    numericMax: 800,
    optionLabel: t('PRESETS.core/form.optionLabel'),
    options: ['assignModelValue(model, path, val)', 'assignFieldValue(form, path, val)', 'clearControl(control)', 'clone(deepObject)'],
    toggleLabel: t('PRESETS.core/form.toggleLabel'),
    actions: [
      { id: 'assign', label: t('PRESETS.core/form.actions.assign.label'), payload: 'assignModelValue(model, "wellbore.casing.outerDiameterMm", 244)' },
      { id: 'clone', label: t('PRESETS.core/form.actions.clone.label'), payload: 'clone(model) => deep Cloned Snapshot' },
      { id: 'clearCtrl', label: t('PRESETS.core/form.actions.clearCtrl.label'), payload: 'clearControl(formGroup)' },
    ],
  },
  'core/index': {
    mode: 'core-service',
    title: t('PRESETS.core/index.title'),
    subtitle: t('PRESETS.core/index.subtitle'),
    primaryLabel: t('PRESETS.core/index.primaryLabel'),
    primaryDefault: t('PRESETS.core/index.primaryDefault'),
    numericLabel: t('PRESETS.core/index.numericLabel'),
    numericDefault: 16,
    numericMin: -80,
    numericMax: 80,
    optionLabel: t('PRESETS.core/index.optionLabel'),
    options: [t('PRESETS.core/index.options.0'), t('PRESETS.core/index.options.1')],
    toggleLabel: t('PRESETS.core/index.toggleLabel'),
    actions: [
      { id: 'transform', label: t('PRESETS.core/index.actions.transform.label'), payload: 'applyCssTransform(el, "translate3d(16px, 0, 0)")' },
      { id: 'flipDir', label: t('PRESETS.core/index.actions.flipDir.label'), payload: 'dir.value = dir.value === "ltr" ? "rtl" : "ltr"' },
    ],
  },
  'core/media': {
    mode: 'input-utility',
    title: t('PRESETS.core/media.title'),
    subtitle: t('PRESETS.core/media.subtitle'),
    primaryLabel: t('PRESETS.core/media.primaryLabel'),
    primaryDefault: '(min-width: 1280px) and (orientation: landscape)',
    numericLabel: t('PRESETS.core/media.numericLabel'),
    numericDefault: 1366,
    numericMin: 360,
    numericMax: 2560,
    optionLabel: t('PRESETS.core/media.optionLabel'),
    options: [t('PRESETS.core/media.options.0'), t('PRESETS.core/media.options.1')],
    toggleLabel: t('PRESETS.core/media.toggleLabel'),
    actions: [
      { id: 'checkBp', label: t('PRESETS.core/media.actions.checkBp.label'), payload: 'mediaService.isActive(Media.LARGE) => true' },
      { id: 'orient', label: t('PRESETS.core/media.actions.orient.label'), payload: 'orientationChange.emit(MediaOrientation.LANDSCAPE)' },
    ],
  },
  'core/meta': {
    mode: 'core-service',
    title: t('PRESETS.core/meta.title'),
    subtitle: t('PRESETS.core/meta.subtitle'),
    primaryLabel: t('PRESETS.core/meta.primaryLabel'),
    primaryDefault: t('PRESETS.core/meta.primaryDefault'),
    numericLabel: t('PRESETS.core/meta.numericLabel'),
    numericDefault: 5,
    numericMin: 1,
    numericMax: 12,
    optionLabel: t('PRESETS.core/meta.optionLabel'),
    options: ['setTitle(title)', 'setTag("description", content)', 'setTag("og:title", title)'],
    toggleLabel: t('PRESETS.core/meta.toggleLabel'),
    actions: [
      { id: 'setTitle', label: t('PRESETS.core/meta.actions.setTitle.label'), payload: 'metaService.setTitle(title)' },
      { id: 'setOg', label: t('PRESETS.core/meta.actions.setOg.label'), payload: 'metaService.setTag("og:type", "website")' },
    ],
  },
  'core/mobx': {
    mode: 'core-service',
    title: t('PRESETS.core/mobx.title'),
    subtitle: t('PRESETS.core/mobx.subtitle'),
    primaryLabel: t('PRESETS.core/mobx.primaryLabel'),
    primaryDefault: 'activeWellCount',
    numericLabel: t('PRESETS.core/mobx.numericLabel'),
    numericDefault: 18,
    numericMin: 0,
    numericMax: 200,
    optionLabel: t('PRESETS.core/mobx.optionLabel'),
    options: [t('PRESETS.core/mobx.options.0'), t('PRESETS.core/mobx.options.1'), t('PRESETS.core/mobx.options.2')],
    toggleLabel: t('PRESETS.core/mobx.toggleLabel'),
    actions: [
      { id: 'incAction', label: t('PRESETS.core/mobx.actions.incAction.label'), payload: 'action(() => store.activeWellCount++)()' },
      { id: 'reaction', label: t('PRESETS.core/mobx.actions.reaction.label'), payload: 'reaction(() => store.doubleCount, val => log(val))' },
    ],
  },
  'core/position': {
    mode: 'dnd-layout',
    title: t('PRESETS.core/position.title'),
    subtitle: t('PRESETS.core/position.subtitle'),
    primaryLabel: t('PRESETS.core/position.primaryLabel'),
    primaryDefault: 'floating-inspector-anchor',
    numericLabel: t('PRESETS.core/position.numericLabel'),
    numericDefault: 10,
    numericMin: 1,
    numericMax: 50,
    optionLabel: t('PRESETS.core/position.optionLabel'),
    options: [t('PRESETS.core/position.options.0'), t('PRESETS.core/position.options.1'), t('PRESETS.core/position.options.2')],
    toggleLabel: t('PRESETS.core/position.toggleLabel'),
    actions: [
      { id: 'snapGrid', label: t('PRESETS.core/position.actions.snapGrid.label'), payload: 'snapToGrid({ x: 143, y: 87 }, 10) => { x: 140, y: 90 }' },
      { id: 'resetPos', label: t('PRESETS.core/position.actions.resetPos.label'), payload: 'positionState.reset({ x: 0, y: 0 })' },
    ],
  },
  'core/services': {
    mode: 'core-service',
    title: t('PRESETS.core/services.title'),
    subtitle: t('PRESETS.core/services.subtitle'),
    primaryLabel: t('PRESETS.core/services.primaryLabel'),
    primaryDefault: 'dui.widget.telemetryCard',
    numericLabel: t('PRESETS.core/services.numericLabel'),
    numericDefault: 8,
    numericMin: 1,
    numericMax: 32,
    optionLabel: t('PRESETS.core/services.optionLabel'),
    options: ['DynamicComponentMapper.set(key, comp)', 'DynamicComponentResolver.resolve(key)', 'CookieService.get(key)'],
    toggleLabel: t('PRESETS.core/services.toggleLabel'),
    actions: [
      { id: 'register', label: t('PRESETS.core/services.actions.register.label'), payload: 'DynamicComponentMapper.set("dui.widget.telemetryCard", TelemetryCardComponent)' },
      { id: 'resolve', label: t('PRESETS.core/services.actions.resolve.label'), payload: 'resolver.resolve("dui.widget.telemetryCard") => ComponentFactory' },
    ],
  },
  'core/storage': {
    mode: 'core-service',
    title: t('PRESETS.core/storage.title'),
    subtitle: t('PRESETS.core/storage.subtitle'),
    primaryLabel: t('PRESETS.core/storage.primaryLabel'),
    primaryDefault: 'workspace.layout.dockPreset',
    numericLabel: t('PRESETS.core/storage.numericLabel'),
    numericDefault: 4,
    numericMin: 0,
    numericMax: 20,
    optionLabel: t('PRESETS.core/storage.optionLabel'),
    options: [t('PRESETS.core/storage.options.0'), t('PRESETS.core/storage.options.1')],
    toggleLabel: t('PRESETS.core/storage.toggleLabel'),
    actions: [
      { id: 'setItem', label: t('PRESETS.core/storage.actions.setItem.label'), payload: 'localStorageService.set("workspace.layout.dockPreset", { split: 0.3 })' },
      { id: 'keys', label: t('PRESETS.core/storage.actions.keys.label'), payload: 'localStorageService.keys() => ["workspace.layout.dockPreset", ...]' },
      { id: 'clearAll', label: t('PRESETS.core/storage.actions.clearAll.label'), payload: 'localStorageService.clearAll()' },
    ],
  },
  'form/card': {
    mode: 'form-control',
    title: t('PRESETS.form/card.title'),
    subtitle: t('PRESETS.form/card.subtitle'),
    primaryLabel: t('PRESETS.form/card.primaryLabel'),
    primaryDefault: t('PRESETS.form/card.primaryDefault'),
    numericLabel: t('PRESETS.form/card.numericLabel'),
    numericDefault: 2,
    numericMin: 1,
    numericMax: 4,
    optionLabel: t('PRESETS.form/card.optionLabel'),
    options: [t('PRESETS.form/card.options.0'), t('PRESETS.form/card.options.1'), t('PRESETS.form/card.options.2')],
    toggleLabel: t('PRESETS.form/card.toggleLabel'),
    actions: [
      { id: 'validateCard', label: t('PRESETS.form/card.actions.validateCard.label'), payload: 'formCardGroup.updateValueAndValidity() => VALID' },
      { id: 'resetCard', label: t('PRESETS.form/card.actions.resetCard.label'), payload: 'formCardGroup.reset(defaultValues)' },
    ],
  },
  'form/date': {
    mode: 'form-control',
    title: t('PRESETS.form/date.title'),
    subtitle: t('PRESETS.form/date.subtitle'),
    primaryLabel: t('PRESETS.form/date.primaryLabel'),
    primaryDefault: '2026-10-27',
    numericLabel: t('PRESETS.form/date.numericLabel'),
    numericDefault: 5,
    numericMin: 1,
    numericMax: 20,
    optionLabel: t('PRESETS.form/date.optionLabel'),
    options: ['YYYY-MM-DD', 'YYYY/MM/DD', 'DD.MM.YYYY', t('PRESETS.form/date.options.3')],
    toggleLabel: t('PRESETS.form/date.toggleLabel'),
    actions: [
      { id: 'today', label: t('PRESETS.form/date.actions.today.label'), payload: 'dateField.setValue(new Date().toISOString().slice(0, 10))' },
      { id: 'nextMonth', label: t('PRESETS.form/date.actions.nextMonth.label'), payload: 'dateField.addDays(30)' },
    ],
  },
  'form/date--adapter': {
    mode: 'form-control',
    title: t('PRESETS.form/date--adapter.title'),
    subtitle: t('PRESETS.form/date--adapter.subtitle'),
    primaryLabel: t('PRESETS.form/date--adapter.primaryLabel'),
    primaryDefault: '2026-10-27T14:30:00',
    numericLabel: t('PRESETS.form/date--adapter.numericLabel'),
    numericDefault: 7,
    numericMin: -30,
    numericMax: 60,
    optionLabel: t('PRESETS.form/date--adapter.optionLabel'),
    options: ['dateInput', 'monthYearLabel', 'datetimeInput', 'timeInput'],
    toggleLabel: t('PRESETS.form/date--adapter.toggleLabel'),
    actions: [
      { id: 'formatDate', label: t('PRESETS.form/date--adapter.actions.formatDate.label'), payload: 'adapter.format(date, MAT_NATIVE_DATETIME_FORMATS.display.datetimeInput)' },
      { id: 'addDays', label: t('PRESETS.form/date--adapter.actions.addDays.label'), payload: 'adapter.addCalendarDays(date, 7)' },
    ],
  },
  'form/date--moment': {
    mode: 'form-control',
    title: t('PRESETS.form/date--moment.title'),
    subtitle: t('PRESETS.form/date--moment.subtitle'),
    primaryLabel: t('PRESETS.form/date--moment.primaryLabel'),
    primaryDefault: 'YYYY-MM-DD HH:mm:ss',
    numericLabel: t('PRESETS.form/date--moment.numericLabel'),
    numericDefault: 8,
    numericMin: -12,
    numericMax: 14,
    optionLabel: t('PRESETS.form/date--moment.optionLabel'),
    options: [t('PRESETS.form/date--moment.options.0'), 'en-us (English)', t('PRESETS.form/date--moment.options.2'), 'de (Deutsch)'],
    toggleLabel: t('PRESETS.form/date--moment.toggleLabel'),
    actions: [
      { id: 'momentFmt', label: t('PRESETS.form/date--moment.actions.momentFmt.label'), payload: 'momentAdapter.format(moment(), "YYYY-MM-DD HH:mm:ss")' },
      { id: 'switchLocale', label: t('PRESETS.form/date--moment.actions.switchLocale.label'), payload: 'momentAdapter.setLocale("zh-cn")' },
    ],
  },
  'form/date--picker': {
    mode: 'form-control',
    title: t('PRESETS.form/date--picker.title'),
    subtitle: t('PRESETS.form/date--picker.subtitle'),
    primaryLabel: t('PRESETS.form/date--picker.primaryLabel'),
    primaryDefault: '2026-10-27 16:45',
    numericLabel: t('PRESETS.form/date--picker.numericLabel'),
    numericDefault: 5,
    numericMin: 1,
    numericMax: 30,
    optionLabel: t('PRESETS.form/date--picker.optionLabel'),
    options: [t('PRESETS.form/date--picker.options.0'), t('PRESETS.form/date--picker.options.1'), t('PRESETS.form/date--picker.options.2'), t('PRESETS.form/date--picker.options.3')],
    toggleLabel: t('PRESETS.form/date--picker.toggleLabel'),
    actions: [
      { id: 'openPicker', label: t('PRESETS.form/date--picker.actions.openPicker.label'), payload: 'datetimePicker.open()' },
      { id: 'selectHour', label: t('PRESETS.form/date--picker.actions.selectHour.label'), payload: 'clockView._handleSelection(16, 45)' },
    ],
  },
  'form/range': {
    mode: 'form-control',
    title: t('PRESETS.form/range.title'),
    subtitle: t('PRESETS.form/range.subtitle'),
    primaryLabel: t('PRESETS.form/range.primaryLabel'),
    primaryDefault: t('PRESETS.form/range.primaryDefault'),
    numericLabel: t('PRESETS.form/range.numericLabel'),
    numericDefault: 3200,
    numericMin: 500,
    numericMax: 6000,
    optionLabel: t('PRESETS.form/range.optionLabel'),
    options: [t('PRESETS.form/range.options.0'), t('PRESETS.form/range.options.1')],
    toggleLabel: t('PRESETS.form/range.toggleLabel'),
    actions: [
      { id: 'checkRange', label: t('PRESETS.form/range.actions.checkRange.label'), payload: 'isRangeValue({ begin: 1200, end: 3200 }) => true' },
      { id: 'widenRange', label: t('PRESETS.form/range.actions.widenRange.label'), payload: 'rangeControl.setValue({ begin: 1000, end: 4500 })' },
    ],
  },
  'form/toggle-select': {
    mode: 'form-control',
    title: t('PRESETS.form/toggle-select.title'),
    subtitle: t('PRESETS.form/toggle-select.subtitle'),
    primaryLabel: t('PRESETS.form/toggle-select.primaryLabel'),
    primaryDefault: 'realtime-telemetry',
    numericLabel: t('PRESETS.form/toggle-select.numericLabel'),
    numericDefault: 8,
    numericMin: 0,
    numericMax: 24,
    optionLabel: t('PRESETS.form/toggle-select.optionLabel'),
    options: [t('PRESETS.form/toggle-select.options.0'), t('PRESETS.form/toggle-select.options.1'), t('PRESETS.form/toggle-select.options.2'), t('PRESETS.form/toggle-select.options.3')],
    toggleLabel: t('PRESETS.form/toggle-select.toggleLabel'),
    actions: [
      { id: 'selectNext', label: t('PRESETS.form/toggle-select.actions.selectNext.label'), payload: 'toggleHeader.select(nextOption)' },
      { id: 'scrollRight', label: t('PRESETS.form/toggle-select.actions.scrollRight.label'), payload: 'toggleHeader._scroll("after")' },
    ],
  },
  'net/index': {
    mode: 'core-service',
    title: t('PRESETS.net/index.title'),
    subtitle: t('PRESETS.net/index.subtitle'),
    primaryLabel: t('PRESETS.net/index.primaryLabel'),
    primaryDefault: 'GET /api/v2/wells/production-summary',
    numericLabel: t('PRESETS.net/index.numericLabel'),
    numericDefault: 320,
    numericMin: 20,
    numericMax: 2000,
    optionLabel: t('PRESETS.net/index.optionLabel'),
    options: [t('PRESETS.net/index.options.0'), t('PRESETS.net/index.options.1'), t('PRESETS.net/index.options.2')],
    toggleLabel: t('PRESETS.net/index.toggleLabel'),
    actions: [
      { id: 'sendReq', label: t('PRESETS.net/index.actions.sendReq.label'), payload: 'HttpLoaderComponent: activeRequests 0 -> 1 -> 0 (200 OK)' },
      { id: 'hitCache', label: t('PRESETS.net/index.actions.hitCache.label'), payload: 'CacheInterceptor: returned cached HttpResponse (0ms)' },
      { id: 'simError', label: t('PRESETS.net/index.actions.simError.label'), payload: 'ErrorInterceptor: caught 503 Service Unavailable' },
    ],
  },
  'ui/color-button': {
    mode: 'color',
    title: t('PRESETS.ui/color-button.title'),
    subtitle: t('PRESETS.ui/color-button.subtitle'),
    primaryLabel: t('PRESETS.ui/color-button.primaryLabel'),
    primaryDefault: '#E53935',
    numericLabel: t('PRESETS.ui/color-button.numericLabel'),
    numericDefault: 6,
    numericMin: 0,
    numericMax: 20,
    optionLabel: t('PRESETS.ui/color-button.optionLabel'),
    options: [t('PRESETS.ui/color-button.options.0'), t('PRESETS.ui/color-button.options.1'), t('PRESETS.ui/color-button.options.2'), t('PRESETS.ui/color-button.options.3'), t('PRESETS.ui/color-button.options.4')],
    toggleLabel: t('PRESETS.ui/color-button.toggleLabel'),
    actions: [
      { id: 'pickColor', label: t('PRESETS.ui/color-button.actions.pickColor.label'), payload: 'colorPickerButton.colorChange.emit(selectedColor)' },
    ],
  },
  'ui/toolbar': {
    mode: 'toolbar',
    title: t('PRESETS.ui/toolbar.title'),
    subtitle: t('PRESETS.ui/toolbar.subtitle'),
    primaryLabel: t('PRESETS.ui/toolbar.primaryLabel'),
    primaryDefault: t('PRESETS.ui/toolbar.primaryDefault'),
    numericLabel: t('PRESETS.ui/toolbar.numericLabel'),
    numericDefault: 10,
    numericMin: 2,
    numericMax: 24,
    optionLabel: t('PRESETS.ui/toolbar.optionLabel'),
    options: ['primary', 'accent', t('PRESETS.ui/toolbar.options.2'), t('PRESETS.ui/toolbar.options.3')],
    toggleLabel: t('PRESETS.ui/toolbar.toggleLabel'),
    actions: [
      { id: 'clickTool', label: t('PRESETS.ui/toolbar.actions.clickTool.label'), payload: t('PRESETS.ui/toolbar.actions.clickTool.payload') },
      { id: 'toggleDiv', label: t('PRESETS.ui/toolbar.actions.toggleDiv.label'), payload: '<divider></divider> toggled' },
    ],
  },
  'util/index': {
    mode: 'pipe-codec',
    title: t('PRESETS.util/index.title'),
    subtitle: t('PRESETS.util/index.subtitle'),
    primaryLabel: t('PRESETS.util/index.primaryLabel'),
    primaryDefault: '{"wellName":"BZ-19-6","depth":3480,"status":"drilling"}',
    numericLabel: t('PRESETS.util/index.numericLabel'),
    numericDefault: 60,
    numericMin: 5,
    numericMax: 600,
    optionLabel: t('PRESETS.util/index.optionLabel'),
    options: [t('PRESETS.util/index.options.0'), t('PRESETS.util/index.options.1'), t('PRESETS.util/index.options.2')],
    toggleLabel: t('PRESETS.util/index.toggleLabel'),
    actions: [
      { id: 'diffObj', label: t('PRESETS.util/index.actions.diffObj.label'), payload: 'ChangeType.UPDATE: depth 3400 -> 3480' },
      { id: 'activity', label: t('PRESETS.util/index.actions.activity.label'), payload: 'activityService.resetTimer()' },
    ],
  },
  'util/jpeg': {
    mode: 'pipe-codec',
    title: t('PRESETS.util/jpeg.title'),
    subtitle: t('PRESETS.util/jpeg.subtitle'),
    primaryLabel: t('PRESETS.util/jpeg.primaryLabel'),
    primaryDefault: t('PRESETS.util/jpeg.primaryDefault'),
    numericLabel: t('PRESETS.util/jpeg.numericLabel'),
    numericDefault: 85,
    numericMin: 10,
    numericMax: 100,
    optionLabel: t('PRESETS.util/jpeg.optionLabel'),
    options: [t('PRESETS.util/jpeg.options.0'), t('PRESETS.util/jpeg.options.1'), t('PRESETS.util/jpeg.options.2')],
    toggleLabel: t('PRESETS.util/jpeg.toggleLabel'),
    actions: [
      { id: 'encodeJpg', label: t('PRESETS.util/jpeg.actions.encodeJpg.label'), payload: 'encode({ data, width: 64, height: 64 }, 85) => Uint8Array(1428)' },
      { id: 'decodeJpg', label: t('PRESETS.util/jpeg.actions.decodeJpg.label'), payload: 'decode(jpegBuffer) => { width: 64, height: 64, data: Uint8Array }' },
    ],
  },
  'util/pipes': {
    mode: 'pipe-codec',
    title: t('PRESETS.util/pipes.title'),
    subtitle: t('PRESETS.util/pipes.subtitle'),
    primaryLabel: t('PRESETS.util/pipes.primaryLabel'),
    primaryDefault: 'duiInteractiveExampleWorkbenchComponent',
    numericLabel: t('PRESETS.util/pipes.numericLabel'),
    numericDefault: 15728640,
    numericMin: 1024,
    numericMax: 1073741824,
    optionLabel: t('PRESETS.util/pipes.optionLabel'),
    options: [t('PRESETS.util/pipes.options.0'), t('PRESETS.util/pipes.options.1'), t('PRESETS.util/pipes.options.2'), t('PRESETS.util/pipes.options.3')],
    toggleLabel: t('PRESETS.util/pipes.toggleLabel'),
    actions: [
      { id: 'runBytes', label: t('PRESETS.util/pipes.actions.runBytes.label'), payload: '15728640 | bytes => "15.00 MB"' },
      { id: 'runDash', label: t('PRESETS.util/pipes.actions.runDash.label'), payload: '"duiInteractiveExample" | camelCaseToDash => "dui-interactive-example"' },
    ],
  },
  'ux/avatar': {
    mode: 'ux-widget',
    title: t('PRESETS.ux/avatar.title'),
    subtitle: t('PRESETS.ux/avatar.subtitle'),
    primaryLabel: t('PRESETS.ux/avatar.primaryLabel'),
    primaryDefault: t('PRESETS.ux/avatar.primaryDefault'),
    numericLabel: t('PRESETS.ux/avatar.numericLabel'),
    numericDefault: 56,
    numericMin: 28,
    numericMax: 96,
    optionLabel: t('PRESETS.ux/avatar.optionLabel'),
    options: [t('PRESETS.ux/avatar.options.0'), t('PRESETS.ux/avatar.options.1'), t('PRESETS.ux/avatar.options.2'), t('PRESETS.ux/avatar.options.3'), t('PRESETS.ux/avatar.options.4')],
    toggleLabel: t('PRESETS.ux/avatar.toggleLabel'),
    actions: [
      { id: 'nextUser', label: t('PRESETS.ux/avatar.actions.nextUser.label'), payload: 'name = "Alice Cooper" -> initials "AC"' },
      { id: 'zhUser', label: t('PRESETS.ux/avatar.actions.zhUser.label'), payload: t('PRESETS.ux/avatar.actions.zhUser.payload') },
    ],
  },
  'ux/iconpicker': {
    mode: 'icon-svg',
    title: t('PRESETS.ux/iconpicker.title'),
    subtitle: t('PRESETS.ux/iconpicker.subtitle'),
    primaryLabel: t('PRESETS.ux/iconpicker.primaryLabel'),
    primaryDefault: 'rocket_launch',
    numericLabel: t('PRESETS.ux/iconpicker.numericLabel'),
    numericDefault: 36,
    numericMin: 18,
    numericMax: 64,
    optionLabel: t('PRESETS.ux/iconpicker.optionLabel'),
    options: ['rocket_launch', 'hub', 'insights', 'shield', 'auto_awesome', 'memory', 'public', 'radar'],
    toggleLabel: t('PRESETS.ux/iconpicker.toggleLabel'),
    actions: [
      { id: 'pickIcon', label: t('PRESETS.ux/iconpicker.actions.pickIcon.label'), payload: 'iconPickerField.writeValue(selectedOption)' },
    ],
  },
  'ux/index': {
    mode: 'ux-widget',
    title: t('PRESETS.ux/index.title'),
    subtitle: t('PRESETS.ux/index.subtitle'),
    primaryLabel: t('PRESETS.ux/index.primaryLabel'),
    primaryDefault: t('PRESETS.ux/index.primaryDefault'),
    numericLabel: t('PRESETS.ux/index.numericLabel'),
    numericDefault: 14,
    numericMin: 11,
    numericMax: 22,
    optionLabel: t('PRESETS.ux/index.optionLabel'),
    options: ['typescript', 'json', 'sql', 'markdown'],
    toggleLabel: t('PRESETS.ux/index.toggleLabel'),
    actions: [
      { id: 'formatCode', label: t('PRESETS.ux/index.actions.formatCode.label'), payload: 'codeEditor.formatDocument()' },
    ],
  },
  'ux/line-style': {
    mode: 'icon-svg',
    title: t('PRESETS.ux/line-style.title'),
    subtitle: t('PRESETS.ux/line-style.subtitle'),
    primaryLabel: t('PRESETS.ux/line-style.primaryLabel'),
    primaryDefault: t('PRESETS.ux/line-style.primaryDefault'),
    numericLabel: t('PRESETS.ux/line-style.numericLabel'),
    numericDefault: 3,
    numericMin: 1,
    numericMax: 12,
    optionLabel: t('PRESETS.ux/line-style.optionLabel'),
    options: [t('PRESETS.ux/line-style.options.0'), t('PRESETS.ux/line-style.options.1'), t('PRESETS.ux/line-style.options.2'), t('PRESETS.ux/line-style.options.3')],
    toggleLabel: t('PRESETS.ux/line-style.toggleLabel'),
    actions: [
      { id: 'applyDash', label: t('PRESETS.ux/line-style.actions.applyDash.label'), payload: 'lineStyleSelector.value = "dash-dot"' },
      { id: 'thickLine', label: t('PRESETS.ux/line-style.actions.thickLine.label'), payload: 'lineSizeSelector.value = 5' },
    ],
  },
  'ux/link-preview': {
    mode: 'ux-widget',
    title: t('PRESETS.ux/link-preview.title'),
    subtitle: t('PRESETS.ux/link-preview.subtitle'),
    primaryLabel: t('PRESETS.ux/link-preview.primaryLabel'),
    primaryDefault: t('PRESETS.ux/link-preview.primaryDefault'),
    numericLabel: t('PRESETS.ux/link-preview.numericLabel'),
    numericDefault: 90,
    numericMin: 30,
    numericMax: 180,
    optionLabel: t('PRESETS.ux/link-preview.optionLabel'),
    options: [t('PRESETS.ux/link-preview.options.0'), t('PRESETS.ux/link-preview.options.1'), t('PRESETS.ux/link-preview.options.2')],
    toggleLabel: t('PRESETS.ux/link-preview.toggleLabel'),
    actions: [
      { id: 'fetchOg', label: t('PRESETS.ux/link-preview.actions.fetchOg.label'), payload: 'linkPreviewCache.get("https://docs.dotos.cn/dui")' },
    ],
  },
  'ux/multi-window': {
    mode: 'ux-widget',
    title: t('PRESETS.ux/multi-window.title'),
    subtitle: t('PRESETS.ux/multi-window.subtitle'),
    primaryLabel: t('PRESETS.ux/multi-window.primaryLabel'),
    primaryDefault: 'SYNC_CURSOR: { wellId: "BZ-19-6", depthMd: 2845.5 }',
    numericLabel: t('PRESETS.ux/multi-window.numericLabel'),
    numericDefault: 3,
    numericMin: 1,
    numericMax: 8,
    optionLabel: t('PRESETS.ux/multi-window.optionLabel'),
    options: [t('PRESETS.ux/multi-window.options.0'), t('PRESETS.ux/multi-window.options.1'), t('PRESETS.ux/multi-window.options.2'), t('PRESETS.ux/multi-window.options.3')],
    toggleLabel: t('PRESETS.ux/multi-window.toggleLabel'),
    actions: [
      { id: 'broadcast', label: t('PRESETS.ux/multi-window.actions.broadcast.label'), payload: 'multiWindowService.sendMessage(targetId, "SYNC_CURSOR", payload)' },
      { id: 'spawnWin', label: t('PRESETS.ux/multi-window.actions.spawnWin.label'), payload: t('PRESETS.ux/multi-window.actions.spawnWin.payload') },
    ],
  },
  'ux/query-builder': {
    mode: 'ux-widget',
    title: t('PRESETS.ux/query-builder.title'),
    subtitle: t('PRESETS.ux/query-builder.subtitle'),
    primaryLabel: t('PRESETS.ux/query-builder.primaryLabel'),
    primaryDefault: 'drilling',
    numericLabel: t('PRESETS.ux/query-builder.numericLabel'),
    numericDefault: 3000,
    numericMin: 500,
    numericMax: 6000,
    optionLabel: t('PRESETS.ux/query-builder.optionLabel'),
    options: [t('PRESETS.ux/query-builder.options.0'), t('PRESETS.ux/query-builder.options.1')],
    toggleLabel: t('PRESETS.ux/query-builder.toggleLabel'),
    actions: [
      { id: 'addRule', label: t('PRESETS.ux/query-builder.actions.addRule.label'), payload: 'query.rules.push({ field: "depth", operator: ">=", value: 3000 })' },
      { id: 'addGroup', label: t('PRESETS.ux/query-builder.actions.addGroup.label'), payload: 'query.rules.push({ condition: "or", rules: [...] })' },
    ],
  },
  'ux/windows': {
    mode: 'ux-widget',
    title: t('PRESETS.ux/windows.title'),
    subtitle: t('PRESETS.ux/windows.subtitle'),
    primaryLabel: t('PRESETS.ux/windows.primaryLabel'),
    primaryDefault: t('PRESETS.ux/windows.primaryDefault'),
    numericLabel: t('PRESETS.ux/windows.numericLabel'),
    numericDefault: 40,
    numericMin: 0,
    numericMax: 240,
    optionLabel: t('PRESETS.ux/windows.optionLabel'),
    options: [t('PRESETS.ux/windows.options.0'), t('PRESETS.ux/windows.options.1'), t('PRESETS.ux/windows.options.2')],
    toggleLabel: t('PRESETS.ux/windows.toggleLabel'),
    actions: [
      { id: 'createWin', label: t('PRESETS.ux/windows.actions.createWin.label'), payload: t('PRESETS.ux/windows.actions.createWin.payload') },
      { id: 'bringFront', label: t('PRESETS.ux/windows.actions.bringFront.label'), payload: 'windowRef.bringToFront()' },
      { id: 'toggleMax', label: t('PRESETS.ux/windows.actions.toggleMax.label'), payload: 'windowRef.toggleMaximize()' },
    ],
  },
}));

/**
 * Per-language cache of fallback presets (rebuilt automatically when the language changes).
 * @zh 按语言缓存的兜底预设（切换语言时自动重建）。
 */
const FALLBACK_CACHE = i18nLazy(() => ({ map: new Map<string, ModuleScenarioPreset>() }));

/**
 * Resolves a tailored `ModuleScenarioPreset` for any `category` and `moduleId`.
 * @zh 根据分类 `category` 与模块 `moduleId` 获取专属可交互演示场景预设；若未命中具体项则按分类返回智能默认预设。
 * @param category - Category identifier (`string`) / 分类标识（`string`）
 * @param moduleId - Module identifier (`string`) / 模块标识（`string`）
 * @param importPath - Full package import path (`string`) / 完整包导入路径（`string`）
 * @returns Resolved `ModuleScenarioPreset` / 解析后的场景预设配置（`ModuleScenarioPreset`）
 */
export function resolveModuleScenarioPreset(
  category: string,
  moduleId: string,
  importPath: string
): ModuleScenarioPreset {
  const key = `${category}/${moduleId}`;
  const exact = MODULE_SCENARIO_PRESETS[key];
  if (exact) {
    return exact;
  }

  const modeByCategory: Record<string, PlaygroundMode> = {
    base: 'core-service',
    common: 'overlay',
    container: 'dnd-layout',
    core: 'core-service',
    data: 'ux-widget',
    form: 'form-control',
    net: 'core-service',
    theme: 'color',
    translator: 'input-utility',
    tree: 'ux-widget',
    ui: 'toolbar',
    util: 'pipe-codec',
    ux: 'ux-widget',
  };

  const cached = FALLBACK_CACHE.map.get(`${category}/${importPath}`);
  if (cached) {
    return cached;
  }
  const p = { importPath };
  const preset: ModuleScenarioPreset = {
    mode: modeByCategory[category] || 'core-service',
    title: t('PRESETS._default.title', p),
    subtitle: t('PRESETS._default.subtitle'),
    primaryLabel: t('PRESETS._default.primaryLabel'),
    primaryDefault: t('PRESETS._default.primaryDefault', p),
    numericLabel: t('PRESETS._default.numericLabel'),
    numericDefault: 24,
    numericMin: 0,
    numericMax: 100,
    optionLabel: t('PRESETS._default.optionLabel'),
    options: ['default', 'primary', 'accent', 'compact'],
    toggleLabel: t('PRESETS._default.toggleLabel'),
    actions: [
      { id: 'invoke', label: t('PRESETS._default.actions.invoke.label'), payload: `${importPath}: interactive action invoked` },
      { id: 'reset', label: t('PRESETS._default.actions.reset.label'), payload: `${importPath}: state reset to defaults` },
    ],
  };
  FALLBACK_CACHE.map.set(`${category}/${importPath}`, preset);
  return preset;
}
