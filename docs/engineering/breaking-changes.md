# Breaking changes

> Generated from `verification/breaking-changes/fragments/*.json`.

| Work item | Package | Previous surface | Symbols | Replacement or removal |
|---|---|---|---|---|
| — | @sectile/terminal | `./carousel` | `CarouselOptions.onAnnounce`, `CarouselAnnounceHandler`, `CarouselScheduleHandler` | @sectile/terminal/carousel |
| — | @sectile/terminal | `./color-picker` | `ColorPickerPolicies.allowAlpha`, `ColorPickerState.area`, `ColorPickerConnection.handleTextInput` | @sectile/terminal/color-picker |
| — | @sectile/terminal | `./disclosure` | `Disclosure controller declaration closure`, `DisclosureOptions.onUpdate`, `DisclosureOptions.readOnly` | @sectile/terminal/disclosure |
| — | @sectile/terminal | `./editable` | `EditableConnection.syncControlledValue`, `leave` | @sectile/terminal/editable |
| — | @sectile/terminal | `./feed` | `FeedOptions.onRequestWindow`, `FeedWindow.requestGeneration`, `clear-request` | @sectile/terminal/feed |
| — | @sectile/dom | `./number-field` | `NumberFieldConnection.prepareSubmission`, `NumberFieldOptions.onValueChange`, `NumberFieldOptions.onInputStateChange`, `NumberFieldInputStateChangeDetails` | @sectile/dom/number-field |
| — | @sectile/terminal | `./number-field` | `NumberFieldOptions.onValueChange`, `NumberFieldOptions.onInputStateChange`, `NumberFieldInputStateChangeDetails` | @sectile/terminal/number-field |
| — | @sectile/terminal | `./pagination` | `PaginationControlledValues`, `PaginationItemRange.end`, `PaginationItemRange.total` | @sectile/terminal/pagination |
| — | @sectile/terminal | `./pin-input` | `PinInputConnection.syncControlledValue` | @sectile/terminal/pin-input |
| — | @sectile/terminal | `./quantity-field` | `QuantityFieldOptions.onQuantityChange`, `QuantityFieldOptions.onInputStateChange` | @sectile/terminal/quantity-field |
| — | @sectile/terminal | `./multi-thumb-slider` | `MultiThumbSliderOptions.values`, `MultiThumbSliderOptions.defaultValues`, `MultiThumbSliderOptions.onValuesChange`, `MultiThumbSliderConnection.getValues` | @sectile/terminal/multi-thumb-slider |
| — | @sectile/terminal | `./spin-button` | `SpinButtonOptions.onValueChange`, `SpinButtonOptions.onDraftChange`, `SpinButtonConnection.getValue`, `toSpinButtonEvent` | @sectile/terminal/spin-button |
| — | @sectile/terminal | `./meter` | `MeterConnection`, `createMeter`, `tryCreateMeter` | @sectile/terminal/meter |
| — | @sectile/terminal | `./meter-group` | `MeterGroupConnection`, `createMeterGroup`, `tryCreateMeterGroup` | @sectile/terminal/meter-group |
| — | @sectile/terminal | `./progress` | `ProgressConnection`, `createProgress`, `tryCreateProgress` | @sectile/terminal/progress |
| — | @sectile/terminal | `./tags-input` | `TagsInputOptions.onAnnounce`, `TagsInputConnection.configure` | @sectile/terminal/tags-input |
| — | @sectile/terminal | `./accordion` | `AccordionOptions`, `openIDs`, `defaultOpenIDs`, `onOpenChange`, `AccordionOpenChangeHandler`, `AccordionUpdateHandler`, `AccordionConnection.syncControlledValues` | @sectile/terminal/accordion |
| — | @sectile/terminal | `./cascade-list` | `CascadeListControlledValues.focused` | @sectile/terminal/cascade-list |
| — | @sectile/terminal | `./cascade-select` | `CascadeSelectConnection.syncControlledValues`, `CascadeSelectControlledValues` | @sectile/terminal/cascade-select |
| — | @sectile/terminal | `./checkbox-group` | `CheckboxGroupOptions`, `CheckboxGroupConnection.syncControlledValues` | @sectile/terminal/checkbox-group |
| — | @sectile/terminal | `./listbox` | `ListboxController`, `ListboxControllerOptions`, `ListboxConnectionOptions.disabled`, `ListboxConnectionOptions.onActivate`, `ListboxConnectionOptions.typeahead`, `ListboxConnectionActivateHandler`, `ListboxTypeaheadOptions`, `ListboxTypeaheadTextValueResolver`, `ListboxTypeaheadNormalizer`, `ListboxTypeaheadClock`, `syncControlledValues`, `Enter` | @sectile/terminal/listbox |
| — | @sectile/terminal | `./radio-group` | `RadioGroupOptions`, `RadioGroupConnection.syncControlledValues` | @sectile/terminal/radio-group |
| — | @sectile/terminal | `./select` | `SelectConnection.syncControlledValues`, `SelectControlledValues` | @sectile/terminal/select |
| — | @sectile/terminal | `./tabs` | `TabsOptions`, `TabsConnection.syncControlledValues`, `TabsPolicies.boundary default` | @sectile/terminal/tabs |
| — | @sectile/terminal | `./toggle-group` | `ToggleGroupOptions`, `ToggleGroupConnection.syncControlledValues` | @sectile/terminal/toggle-group |
| — | @sectile/terminal | `./toolbar` | `ToolbarEffect`, `ToolbarOptions`, `onInvoke` | @sectile/terminal/toolbar |
| — | @sectile/terminal | `./reorder` | `TerminalTreeReorderOptions`, `TerminalTreeReorderConnection`, `createReorder`, `tryCreateReorder`, `syncOrder` | @sectile/terminal/reorder |
| — | @sectile/terminal | `./timer` | `TimerOptions.onRunningChange`, `TimerOptions.targetMs`, `TimerOptions.onUpdate`, `TimerConnection.handleKeyboardInput` | @sectile/terminal/timer |
| — | @sectile/terminal | `./toast` | `ToastOptions.initialToasts`, `ToastOptions.onItemsChange`, `ToastOptions.onUpdate`, `ToastConnection.syncControlledValues`, `ToastConnection.configure` | @sectile/terminal/toast |
| WI-001 | @sectile/temporal | `./date-picker` | `DatePickerEvent`, `TemporalErrorCode` | @sectile/temporal/date-picker |
| WI-001 | @sectile/temporal | `./date-range-picker` | `DateRangePickerEvent`, `TemporalErrorCode` | @sectile/temporal/date-range-picker |
| WI-001 | @sectile/temporal | `./date-time-picker` | `DateTimePickerEvent`, `TemporalErrorCode` | @sectile/temporal/date-time-picker |
| WI-001 | @sectile/temporal | `./date-time-range-picker` | `DateTimeRangePickerEvent`, `TemporalErrorCode` | @sectile/temporal/date-time-range-picker |
| WI-001 | @sectile/temporal | `./month-picker` | `MonthPickerEvent`, `TemporalErrorCode` | @sectile/temporal/month-picker |
| WI-001 | @sectile/temporal | `./month-range-picker` | `MonthRangePickerEvent`, `TemporalErrorCode` | @sectile/temporal/month-range-picker |
| WI-001 | @sectile/temporal | `./range-calendar` | `RangeCalendarEvent`, `TemporalErrorCode` | @sectile/temporal/range-calendar |
| WI-001 | @sectile/temporal | `.` | `PeriodPickerNavigationEvent`, `TemporalErrorCode` | @sectile/temporal |
| WI-001 | @sectile/temporal | `./year-range-picker` | `YearRangePickerEvent`, `TemporalErrorCode` | @sectile/temporal/year-range-picker |
| WI-001 | @sectile/terminal | `./month-picker` | `toMonthPickerEvent`, `MonthPickerConnection` | @sectile/terminal/month-picker |
| WI-001 | @sectile/terminal | `./month-range-picker` | `MonthRangePickerConnection` | @sectile/terminal/month-range-picker |
| WI-001 | @sectile/terminal | `./year-picker` | `toYearPickerEvent`, `YearPickerConnection` | @sectile/terminal/year-picker |
| WI-001 | @sectile/terminal | `./year-range-picker` | `YearRangePickerConnection` | @sectile/terminal/year-range-picker |
| WI-002 | @sectile/terminal | `./alert-dialog` | `Core Result declaration closure`, `AlertDialogConnection`, `AlertDialogConnection.handleKeyboardInput` | @sectile/terminal/alert-dialog |
| WI-002 | @sectile/vue | `./checkbox` | `CheckboxIndicator.forcePresent` | @sectile/vue/checkbox |
| WI-002 | @sectile/core | `./checkbox` | `Result and machine-update declaration closure`, `createCheckboxController` | @sectile/core/checkbox |
| WI-002 | @sectile/dom | `./checkbox` | `Core Result declaration closure`, `createCheckboxController`, `CheckboxController`, `CheckboxControllerOptions`, `CheckboxControllerValueChangeHandler` | @sectile/core/checkbox |
| WI-002 | @sectile/core | `./collection-window` | `Result declaration closure`, `CollectionWindowReplacement.requestGeneration` | @sectile/core/collection-window |
| WI-002 | @sectile/terminal | `./dialog` | `Core Result declaration closure`, `DialogConnection`, `DialogConnection.handleKeyboardInput`, `DialogOptions.disabled` | @sectile/terminal/dialog |
| WI-002 | @sectile/core | `./disclosure` | `Result and machine-update declaration closure`, `createDisclosureController` | @sectile/core/disclosure |
| WI-002 | @sectile/terminal | `./drawer` | `Core Result declaration closure`, `DrawerConnection`, `DrawerConnection.handleKeyboardInput`, `DrawerOptions.disabled` | @sectile/terminal/drawer |
| WI-002 | @sectile/core | `./editable` | `Result and machine-update declaration closure`, `EditableEvent leave` | @sectile/core/editable |
| WI-002 | @sectile/virtual | `./extent-index` | `VirtualErrorCode declaration closure` | @sectile/virtual/extent-index |
| WI-002 | @sectile/core | `./feed` | `Result and revision declaration closure`, `clear-request`, `FeedCommand`, `FeedWindowReplacement` | @sectile/core/feed |
| WI-002 | @sectile/core | `./layer-stack` | `Result declaration closure`, `LayerMode tooltip`, `Layer.opened`, `getDismissLayer`, `getInteractiveLayerIDs`, `layer-parent-not-topmost`, `invalid-layer-event` | @sectile/core/layer-stack |
| WI-002 | @sectile/core | `./revision` | `createMachineUpdate` | @sectile/core/revision |
| WI-002 | @sectile/form | `./path` | `Core Result declaration closure` | @sectile/form/path |
| WI-002 | @sectile/terminal | `./popover` | `Core Result declaration closure`, `PopoverConnection`, `PopoverConnection.handleKeyboardInput`, `PopoverOptions.disabled` | @sectile/terminal/popover |
| WI-002 | @sectile/tabular | `./query` | `Tabular query declaration closure`, `TabularLeafRow.contextOnly declaration closure` | @sectile/tabular/query |
| WI-002 | @sectile/vue | `./radio-group` | `RadioGroupIndicator.forcePresent`, `RadioGroupItemProps.disabled` | @sectile/vue/radio-group |
| WI-002 | @sectile/core | `./result` | `okResult`, `failResult`, `invalid-drawer-swipe-threshold`, `invalid-drawer-swipe-velocity-threshold` | @sectile/core/result |
| WI-002 | @sectile/core | `./accordion` | `StableID declaration closure`, `AccordionState.openIDs`, `AccordionState.has`, `AccordionStateInput.openIDs`, `open-changed`, `createAccordionState`, `tryCreateAccordionState`, `accordion error codes` | @sectile/core/accordion |
| WI-002 | @sectile/core | `./alert-dialog` | `StableID declaration closure`, `AlertDialogEvent set-open`, `createAlertDialogController` | @sectile/core/alert-dialog |
| WI-002 | @sectile/core | `./carousel` | `StableID declaration closure`, `createCarouselState`, `tryCreateCarouselState`, `CarouselCommand`, `toggle-pause`, `interact` | @sectile/core/carousel |
| WI-002 | @sectile/core | `./checkbox-group` | `StableID declaration closure`, `CheckboxGroupEvent`, `CheckboxGroupCommand`, `CheckboxGroupPolicies.selectOnActivate`, `clear` | @sectile/core/checkbox-group |
| WI-002 | @sectile/core | `./combobox` | `StableID declaration closure`, `ComboboxState.selection`, `ComboboxStateInput.selected`, `ComboboxStateInput.anchor`, `createComboboxState`, `applyComboboxEvent`, `ComboboxEvent`, `ComboboxCommand close-popup`, `createComboboxController` | @sectile/core/combobox |
| WI-002 | @sectile/core | `./dialog` | `StableID declaration closure`, `DialogState`, `DialogEvent set-open`, `createDialogController` | @sectile/core/dialog |
| WI-002 | @sectile/core | `./drawer` | `StableID declaration closure`, `DrawerEvent set-open`, `createDrawerController` | @sectile/core/drawer |
| WI-002 | @sectile/core | `./interaction` | `StableID declaration closure` | @sectile/core/interaction |
| WI-002 | @sectile/core | `./listbox` | `StableID declaration closure`, `clear`, `deselectable`, `findListboxTypeaheadMatch`, `ListboxTypeaheadOptions`, `invalid-typeahead-normalizer` | @sectile/core/listbox |
| WI-002 | @sectile/core | `./number-field` | `StableID declaration closure`, `NumberFieldCommand input-state-changed`, `NumberFieldEvent step`, `CalculatorExpressionOptions.precision`, `CalculatorExpressionOptions.maxDepth` | @sectile/core/number-field |
| WI-002 | @sectile/core | `./pagination` | `StableID declaration closure`, `PaginationModel.total`, `PaginationItemRange.end`, `PaginationItemRange.total` | @sectile/core/pagination |
| WI-002 | @sectile/core | `./pin-input` | `StableID declaration closure`, `applyPinInputEvent length`, `PinInputEvent paste`, `PinInputState.inserting` | @sectile/core/pin-input |
| WI-002 | @sectile/core | `./popover` | `StableID declaration closure`, `PopoverState`, `PopoverEvent set-open`, `createPopoverController` | @sectile/core/popover |
| WI-002 | @sectile/core | `./quantity-field` | `StableID declaration closure`, `createQuantityFieldState`, `tryCreateQuantityFieldState`, `QuantityFieldCommand input-state-changed`, `QuantityFieldEvent set-display-unit`, `QuantityFieldPolicies.precision`, `parseQuantityInput` | @sectile/core/quantity-field |
| WI-002 | @sectile/core | `./radio-group` | `StableID declaration closure`, `RadioGroupEvent`, `RadioGroupPolicies` | @sectile/core/radio-group |
| WI-002 | @sectile/core | `./select` | `StableID declaration closure`, `SelectEvent`, `SelectCommand`, `createSelectState`, `tryCreateSelectState` | @sectile/core/select |
| WI-002 | @sectile/core | `./selection` | `StableID declaration closure` | @sectile/core/selection |
| WI-002 | @sectile/core | `./sequence` | `StableID declaration closure` | @sectile/core/sequence |
| WI-002 | @sectile/core | `./tabs` | `StableID declaration closure` | @sectile/core/tabs |
| WI-002 | @sectile/core | `./tags-input` | `StableID declaration closure`, `TagsInputCommand announce-tag`, `TagsInputCommand announce-tags`, `TagsInputEvent type`, `TagsInputEvent clear` | @sectile/core/tags-input |
| WI-002 | @sectile/core | `./text` | `StableID declaration closure`, `TextEvent composition-update`, `TextEvent composition-commit` | @sectile/core/text |
| WI-002 | @sectile/core | `./timer` | `StableID declaration closure`, `TimerPolicies.targetMs`, `TimerState.completed`, `invalid-timer-event`, `timer-running-invalid` | @sectile/core/timer |
| WI-002 | @sectile/core | `./toast` | `StableID declaration closure`, `createToastState`, `tryCreateToastState`, `ToastState.pauseReasons`, `ToastCommand announce-toast`, `ToastInput.description`, `reconcileToastProposal`, `reconcileToastState`, `areToastInputsEqual`, `toast error codes` | @sectile/core/toast |
| WI-002 | @sectile/core | `./toggle-button` | `StableID declaration closure`, `applyToggleButtonEvent`, `createToggleButtonController` | @sectile/core/toggle-button |
| WI-002 | @sectile/core | `./toggle-group` | `StableID declaration closure`, `ToggleGroupPolicies` | @sectile/core/toggle-group |
| WI-002 | @sectile/core | `./toolbar` | `StableID declaration closure`, `invoke` | @sectile/core/toolbar |
| WI-002 | @sectile/core | `./units` | `StableID declaration closure`, `createImperialUnitSystem`, `tryCreateImperialUnitSystem`, `UnitConversionOptions.precision` | @sectile/core/units |
| WI-002 | @sectile/core | `./switch` | `Result and machine-update declaration closure`, `createSwitchController` | @sectile/core/switch |
| WI-002 | @sectile/dom | `./switch` | `Core Result declaration closure`, `createSwitchController`, `SwitchController`, `SwitchControllerOptions`, `SwitchControllerCheckedChangeHandler` | @sectile/core/switch |
| WI-002 | @sectile/terminal | `./layer-stack` | `StableID declaration closure`, `TerminalLayerRegistration.close`, `TerminalLayerScope.dismissTop` | @sectile/terminal/layer-stack |
| WI-002 | @sectile/dom | `./toggle-button` | `Core Result declaration closure`, `createToggleButtonController`, `ToggleButtonController`, `ToggleButtonControllerOptions`, `ToggleButtonControllerPressedChangeHandler` | @sectile/core/toggle-button |
| WI-002 | @sectile/core | `./tooltip` | `Result and machine-update declaration closure`, `createTooltipController` | @sectile/core/tooltip |
| WI-002 | @sectile/terminal | `./tooltip` | `Core Result declaration closure`, `TooltipConnection`, `TooltipConnection.handleKeyboardInput`, `TooltipOptions.disabled` | @sectile/terminal/tooltip |
| WI-002 | @sectile/form | `./values` | `Core Result declaration closure` | @sectile/form/values |
| WI-003 | @sectile/temporal | `./year-picker` | `MAX_YEAR_PICKER_PAGE_SIZE`, `createYearPickerPage`, `tryCreateYearPickerPage`, `YearPickerEvent`, `TemporalErrorCode` | @sectile/temporal/year-picker |
| WI-003 | @sectile/dom | `./virtual` | `module side-effect import @sectile/virtual`, `VirtualizerOptions.root`, `VirtualizerOptions.scrollport`, `VirtualizerOptions.surface`, `VirtualizerOptions.viewportInsets`, `VirtualizerConnection.registerFrame`, `VirtualizerConnection.setViewportInsets`, `VirtualScrollport`, `VirtualViewportReader`, `VirtualScrollWriter`, `virtualContentStyle`, `virtualSurfaceStyle` | @sectile/dom/virtual |
| WI-003 | @sectile/vue | `./listbox` | `ListboxItemIndicator.forcePresent`, `ListboxItemProps.disabled` | @sectile/vue/listbox |
| WI-003 | @sectile/temporal | `./calendar` | `TemporalErrorCode` | @sectile/temporal/calendar |
| WI-003 | @sectile/temporal | `./date-field` | `TemporalErrorCode` | @sectile/temporal/date-field |
| WI-003 | @sectile/temporal | `./date-range-field` | `TemporalErrorCode` | @sectile/temporal/date-range-field |
| WI-003 | @sectile/temporal | `./date-time-field` | `TemporalErrorCode` | @sectile/temporal/date-time-field |
| WI-003 | @sectile/temporal | `./time-field` | `TemporalErrorCode` | @sectile/temporal/time-field |
| WI-003 | @sectile/temporal | `./time-range-field` | `TemporalErrorCode` | @sectile/temporal/time-range-field |
| WI-005 | @sectile/vue | `./accordion` | `AccordionContent.forcePresent`, `AccordionItemProps.disabled` | @sectile/vue/accordion |
| WI-005 | @sectile/vue | `./carousel` | `CarouselSlide.forcePresent`, `CarouselRoot announce`, `CarouselAnnounceHandler`, `CarouselPrevious disabled`, `CarouselNext disabled`, `CarouselViewport aria-live` | @sectile/vue/carousel |
| WI-005 | @sectile/dom | `./carousel` | `CarouselOptions.manageVisibility`, `CarouselOptions.onAnnounce`, `CarouselAnnounceHandler`, `CarouselScheduleHandler`, `getCarouselControlAttributes`, `CarouselControlAttributesOptions`, `getCarouselIndicatorLabel`, `getCarouselControlLabel` | @sectile/dom/carousel |
| WI-005 | @sectile/vue | `./disclosure` | `DisclosureContent.forcePresent` | @sectile/vue/disclosure |
| WI-005 | @sectile/vue | `./tabs` | `TabsContent.forcePresent`, `TabsTriggerProps.disabled`, `TabsRootProps.boundary` | @sectile/vue/tabs |
| WI-005 | @sectile/vue | `./tree-view` | `TreeViewGroup.forcePresent`, `TreeViewItem.disabled` | @sectile/vue/tree-view |
| WI-007 | @sectile/vue | `./tree-grid` | `TreeGridEditor.forcePresent`, `TreeGridRow rowIndex, level and expandable`, `TreeGridCell.columnIndex`, `TreeGridRowSlotProps`, `TreeGridRoot aria-rowcount`, `data-row-index`, `data-column-index` | @sectile/vue/tree-grid |
| WI-008 | @sectile/terminal | `./combobox` | `Combobox controller declaration closure`, `ComboboxControllerOptions.domain`, `ComboboxControllerOptions.labels`, `ComboboxController.domain`, `ComboboxController.labels`, `ComboboxConnectionOptions.onAccept`, `ComboboxConnectionAcceptHandler`, `ComboboxEffect close-popup` | @sectile/terminal/combobox |
| WI-008 | @sectile/core | `./rating` | `all runtime and type exports` | Rating only renamed radio-group events and added a clear command. Use @sectile/core/radio-group with ordered score IDs, and clear by creating a state with no selected value. |
| WI-008 | @sectile/core | `./stepper` | `all runtime and type exports` | Stepper only renamed tabs events under manual activation. Use @sectile/core/tabs with the default manual activation; express step gating through eligibility policies. |
| WI-008 | @sectile/dom | `./accordion` | `DOM keyboard declaration closure`, `connectAccordion`, `openIDs`, `defaultOpenIDs`, `onOpenChange`, `AccordionConnection.setRootAttributes`, `AccordionConnection.setHeaderAttributes`, `AccordionConnection.setTriggerAttributes`, `getAccordionTriggerAttributes`, `getAccordionPanelAttributes`, `AccordionTriggerAttributes`, `AccordionTriggerAttributesOptions.disabled`, `AccordionValueChangeDetails`, `AccordionHighlightChangeDetails`, `AccordionControllerValueChangeHandler`, `AccordionControllerHighlightedValueChangeHandler`, `AccordionOpenChangeHandler`, `AccordionUpdateHandler`, `open-changed effect` | @sectile/dom/accordion |
| WI-008 | @sectile/dom | `./cascade-list` | `CascadeListOptions`, `toCascadeListEvent`, `CascadeListConnection.setItemAttributes`, `CascadeListOptions.defaultPath` | @sectile/dom/cascade-list |
| WI-008 | @sectile/dom | `./checkbox-group` | `DOM keyboard declaration closure`, `CheckboxGroupOptions`, `CheckboxGroupConnection.setItemAttributes` | @sectile/dom/checkbox-group |
| WI-008 | @sectile/dom | `./color-picker` | `ColorPickerOptions`, `ColorPickerPolicies.allowAlpha`, `ColorPickerConnection.getAreaValue`, `ColorPickerConnection.getCoordinates`, `ColorPickerConnection.setNativeInputAttributes`, `ColorPickerConnection.setTextInputAttributes`, `ColorPickerConnection.setChannelInputAttributes`, `ColorPickerConnection.setCoordinateInputAttributes`, `ColorPickerConnection.setCoordinateSliderAttributes`, `ColorPickerConnection.setAreaAttributes`, `ColorPickerConnection.setAreaThumbAttributes`, `ColorPickerConnection.setHueInputAttributes`, `ColorPickerConnection.setAlphaInputAttributes`, `ColorPickerConnection.setSwatchAttributes`, `getColorPickerInputAttributes` | @sectile/dom/color-picker |
| WI-008 | @sectile/dom | `./disclosure` | `DisclosureContentAttributes`, `DisclosureOptions`, `getDisclosureContentAttributes`, `createDisclosureController`, `DisclosureController`, `DisclosureControllerOptions`, `DisclosureControllerOpenChangeHandler` | @sectile/dom/disclosure |
| WI-008 | @sectile/dom | `./editable` | `EditableConnection`, `EditableConnection.syncControlledValue`, `EditableOptions.disabled`, `EditableOptions.submitOnBlur` | @sectile/dom/editable |
| WI-008 | @sectile/dom | `./listbox` | `DOM keyboard declaration closure`, `connectListbox disabledItems`, `connectListbox onActivate`, `connectListbox typeahead`, `ListboxController`, `ListboxConnectionActivateHandler`, `ListboxTypeaheadOptions`, `ListboxTypeaheadTextValueResolver`, `ListboxTypeaheadNormalizer`, `ListboxTypeaheadClock`, `syncControlledValues`, `Enter` | @sectile/dom/listbox |
| WI-008 | @sectile/dom | `./meter-group` | `MeterGroupAttributes`, `getMeterGroupAttributes` | @sectile/dom/meter-group |
| WI-008 | @sectile/dom | `./meter` | `MeterRootAttributesOptions`, `getMeterRootAttributes` | @sectile/dom/meter |
| WI-008 | @sectile/dom | `./pagination` | `getPaginationItemLabel`, `PaginationControlledValues`, `PaginationView.range` | @sectile/dom/pagination |
| WI-008 | @sectile/dom | `./pin-input` | `PinInputRootAttributesOptions`, `PinInputInputAttributesOptions`, `getPinInputRootAttributes`, `getPinInputInputAttributes`, `PinInputConnection.syncControlledValue` | @sectile/dom/pin-input |
| WI-008 | @sectile/dom | `./progress` | `ProgressRootAttributesOptions`, `getProgressRootAttributes` | @sectile/dom/progress |
| WI-008 | @sectile/dom | `./quantity-field` | `QuantityFieldOptions`, `QuantityFieldOptions.onQuantityChange`, `StandardQuantityUnitSystem imperial`, `getQuantityFieldUnitSelectAttributes readOnly`, `submitted number` | @sectile/dom/quantity-field |
| WI-008 | @sectile/dom | `./radio-group` | `DOM keyboard declaration closure`, `RadioGroupConnection.setItemAttributes` | @sectile/dom/radio-group |
| WI-008 | @sectile/dom | `./rating` | `all runtime and type exports` | Rating only projected radio-group semantics with a clear command. Use @sectile/dom/radio-group with ordered score values, and clear by setting the controlled value to null. |
| WI-008 | @sectile/dom | `./multi-thumb-slider` | `MultiThumbSliderConnection`, `MultiThumbSliderConnection.getValues`, `MultiThumbSliderOptions.values`, `MultiThumbSliderOptions.defaultValues`, `MultiThumbSliderOptions.onValuesChange`, `MultiThumbSliderThumbAttributeOptions`, `getMultiThumbSliderThumbAttributes` | @sectile/dom/multi-thumb-slider |
| WI-008 | @sectile/dom | `./spin-button` | `SpinButtonInputAttributesOptions`, `getSpinButtonInputAttributes`, `toSpinButtonEvent`, `SpinButtonConnection.getText`, `SpinButtonConnection.getValue`, `SpinButtonOptions.onValueChange`, `SpinButtonOptions.onDraftChange` | @sectile/dom/spin-button |
| WI-008 | @sectile/dom | `./stepper` | `all runtime and type exports` | Stepper only projected tabs with a stepper role description. Use @sectile/dom/tabs with the default manual activation and set aria-roledescription on the tab list when needed. |
| WI-008 | @sectile/dom | `./tabs` | `DOM keyboard declaration closure`, `TabsConnection.setItemAttributes disabled`, `TabsPolicies.boundary default`, `TabsOptions.onActivate` | @sectile/dom/tabs |
| WI-008 | @sectile/dom | `./tags-input` | `DOM keyboard declaration closure`, `getTagsInputRemoveLabel`, `TagsInputOptions.onPaste`, `TagsInputPasteHandler`, `TagsInputConnection.setTagAttributes` | @sectile/dom/tags-input |
| WI-008 | @sectile/dom | `./timer` | `TimerConnection`, `TimerErrorCode`, `tryCreateTimer`, `getTimerRootAttributes` | @sectile/dom/timer |
| WI-008 | @sectile/dom | `./toast` | `ToastConnection`, `ToastConnection.syncItems`, `ToastConnection.setToastAttributes`, `ToastConnection.setCloseButtonAttributes`, `ToastOptions.initialToasts`, `ToastOptions.onItemsChange`, `ToastErrorCode`, `createToastState`, `dismissOnEscape`, `--sectile-toast-swipe-move-x`, `--sectile-toast-swipe-end-x` | @sectile/dom/toast |
| WI-008 | @sectile/dom | `./toggle-group` | `DOM keyboard declaration closure`, `ToggleGroupOptions`, `ToggleGroupConnection.setItemAttributes` | @sectile/dom/toggle-group |
| WI-008 | @sectile/dom | `./toolbar` | `DOM keyboard declaration closure`, `ToolbarEffect`, `ToolbarConnection.setItemAttributes`, `onInvoke` | @sectile/dom/toolbar |
| WI-008 | @sectile/dom | `./reorder` | `TreeReorderConnection`, `TreeReorderOptions`, `TreeReorderDropTarget`, `edgeScroll default` | @sectile/dom/reorder |
| WI-008 | @sectile/dom | `./menu` | `MenuControl declaration closure`, `MenuTypeaheadOptions`, `MenuOptions.open`, `MenuOptions.defaultOpen`, `MenuOptions.onOpenChange`, `MenuOptions.trigger`, `MenuOptions.layerHost`, `MenuConnection.syncControlledValue`, `MenuConnection.setItemAttributes`, `MenuConnection.setSubmenuAttributes`, `MenuConnection.getLayerOrder` | @sectile/dom/menu |
| WI-008 | @sectile/dom | `./menubar` | `MenuControl declaration closure`, `MenubarOptions.open`, `MenubarOptions.onOpenChange`, `MenubarConnection.syncControlledValue`, `MenubarConnection.setItemAttributes`, `MenubarConnection.setSubmenuAttributes` | @sectile/dom/menubar |
| WI-008 | @sectile/dom | `./navigation-menu` | `MenuControl declaration closure`, `NavigationMenuOptions.onOpenChange`, `NavigationMenuConnection.syncControlledValue`, `NavigationMenuConnection.setItemAttributes`, `NavigationMenuConnection.setSubmenuAttributes` | @sectile/dom/navigation-menu |
| WI-008 | @sectile/dom | `./slider` | `Slider controller declaration closure`, `SliderControllerOptions.range`, `SliderControllerOptions.value`, `createSliderControllerFromRange`, `SliderRangeControllerOptions`, `SliderConnectionOptions.onTransition`, `SliderConnection.getValue`, `SliderConnection.refreshAttributes`, `SliderConnection.handleKeyboardEvent`, `SliderAttributeOptions`, `toSliderEvent`, `toSliderEffect` | @sectile/dom/slider |
| WI-008 | @sectile/terminal | `./slider` | `Slider controller declaration closure`, `SliderOptions.range`, `createSliderController`, `connectSlider`, `SliderConnection.getValue`, `toSliderEvent`, `toSliderEffect`, `KeyboardInput` | @sectile/terminal/slider |
| WI-008 | @sectile/terminal | `./rating` | `all runtime and type exports` | Rating only translated radio-group input with a clear command. Use @sectile/terminal/radio-group with ordered score values, and clear by setting the controlled value to null. |
| WI-008 | @sectile/terminal | `./stepper` | `all runtime and type exports` | Stepper only translated tabs input under manual activation. Use @sectile/terminal/tabs with the default manual activation. |
| WI-008 | @sectile/dom | `./tree-grid` | `TreeGrid controller declaration closure`, `TreeGridConnectionOptions.getCellValue`, `TreeGridConnectionOptions.setCellValue`, `TreeGridConnectionOptions.disabled`, `TreeGridConnectionOptions.readOnly`, `TreeGridConnectionCellValueResolver`, `TreeGridConnectionCellValueSetter`, `TreeGridConnection.setGridAttributes`, `TreeGridConnection.setRowAttributes`, `TreeGridConnection.setCellAttributes`, `TreeGridRowAttributes`, `TreeGridCellAttributes` | @sectile/dom/tree-grid |
| WI-008 | @sectile/terminal | `./tree-grid` | `TreeGrid controller declaration closure`, `TreeGridConnectionOptions.getCellValue`, `TreeGridConnectionOptions.setCellValue`, `TreeGridConnectionOptions.disabled`, `TreeGridConnectionOptions.readOnly`, `TreeGridConnectionCellValueResolver`, `TreeGridConnectionCellValueSetter`, `edit during an edit` | @sectile/terminal/tree-grid |
| WI-008 | @sectile/dom | `./tree-view` | `TreeView controller declaration closure`, `TreeViewConnectionOptions.disabled`, `TreeViewConnectionOptions.readOnly`, `TreeViewConnectionOptions.disabledItems`, `TreeViewItemAttributes.disabled`, `TreeViewConnection.releaseItem` | @sectile/dom/tree-view |
| WI-008 | @sectile/terminal | `./tree-view` | `TreeView controller declaration closure`, `TreeViewConnectionOptions.disabled` | @sectile/terminal/tree-view |
| WI-008 | @sectile/vue | `./rating` | `all runtime and type exports` | Rating only aliased radio-group parts with a clear control. Use @sectile/vue/radio-group with ordered score values, and clear with an application button that sets v-model to an empty string. |
| WI-008 | @sectile/vue | `./stepper` | `all runtime and type exports` | Stepper only aliased tabs parts with manual activation and previous/next controls. Use @sectile/vue/tabs with activationMode="manual" and render application previous/next controls. |
| WI-008 | @sectile/dom | `./window-splitter` | `WindowSplitter controller declaration closure`, `WindowSplitterOptions.track`, `WindowSplitterConnection` | @sectile/dom/window-splitter |
| WI-008 | @sectile/terminal | `./window-splitter` | `WindowSplitter controller declaration closure`, `WindowSplitterConnection.getValue` | @sectile/terminal/window-splitter |
| WI-009 | @sectile/vue | `./cascade-list` | `stable item-domain reconciliation declaration closure`, `CascadeListItemIndicator.forcePresent`, `CascadeListItemProps.disabled` | @sectile/vue/cascade-list |
| WI-009 | @sectile/vue | `./cascade-select` | `stable item-domain reconciliation declaration closure`, `CascadeSelectRoot positioning props`, `automatic trigger-relative positioning`, `CascadeSelectItemIndicator.forcePresent`, `CascadeSelectItemProps.disabled` | @sectile/vue/cascade-select |
| WI-009 | @sectile/vue | `./checkbox-group` | `CheckboxGroupRootProps.items`, `CheckboxGroupIndicator.forcePresent`, `checked values without an item` | @sectile/vue/checkbox-group |
| WI-009 | @sectile/core | `./adapter-runtime` | `tryReconcileCollectionIdentities`, `ReconcileCollectionIdentitiesOptions`, `createHostAdapter`, `HostAdapter`, `HostAdapterOptions`, `HostInputDecoder`, `HostEffectProjector`, `createCollectionComponentController`, `CollectionComponentController`, `CollectionComponentControllerOptions`, `SemanticControllerOptions.interactionIntent`, `SemanticControllerOptions.reconcile`, `SemanticController.follow`, `createControlledComponentController`, `ControlledComponentController`, `ControlledComponentControllerOptions`, `order of callbacks`, `controller-busy`, `change-ceiling-exceeded`, `ReconciledCollectionIdentities.awaited`, `controlled-shape-mismatch` | @sectile/core/adapter-runtime |
| WI-009 | @sectile/form | `./error` | `FormErrorCode form-event-invalid`, `Core Result declaration closure` | @sectile/form/error |
| WI-009 | @sectile/form | `.` | `FormErrorCode form-event-invalid`, `typed field-state commands`, `local StandardSchema declaration closure` | @sectile/form |
| WI-009 | @sectile/terminal | `./calendar` | `Calendar declaration owner` | @sectile/terminal/calendar |
| WI-009 | @sectile/terminal | `./date-field` | `DateField declaration owner` | @sectile/terminal/date-field |
| WI-009 | @sectile/terminal | `./date-picker` | `DatePicker declaration owner`, `toDatePickerEvent declaration owner` | @sectile/terminal/date-picker |
| WI-009 | @sectile/terminal | `./date-range-field` | `DateRangeField declaration owner` | @sectile/terminal/date-range-field |
| WI-009 | @sectile/terminal | `./date-range-picker` | `DateRangePicker declaration owner` | @sectile/terminal/date-range-picker |
| WI-009 | @sectile/terminal | `./date-time-field` | `DateTimeField declaration owner` | @sectile/terminal/date-time-field |
| WI-009 | @sectile/terminal | `./date-time-picker` | `DateTimePicker declaration owner` | @sectile/terminal/date-time-picker |
| WI-009 | @sectile/terminal | `./date-time-range-picker` | `DateTimeRangePicker declaration owner` | @sectile/terminal/date-time-range-picker |
| WI-009 | @sectile/terminal | `./menu-button` | `MenuControl declaration owner` | @sectile/terminal/menu-button |
| WI-009 | @sectile/terminal | `./menu` | `MenuControl declaration owner`, `MenuTypeaheadOptions`, `MenuOptions.open`, `MenuOptions.defaultOpen`, `MenuOptions.onOpenChange`, `MenuConnection.syncControlledValue` | @sectile/terminal/menu |
| WI-009 | @sectile/terminal | `./menubar` | `MenuControl declaration owner`, `MenubarOptions.open`, `MenubarOptions.defaultOpen`, `MenubarOptions.onOpenChange`, `MenubarConnection.syncControlledValue` | @sectile/terminal/menubar |
| WI-009 | @sectile/terminal | `./navigation-menu` | `MenuControl declaration owner`, `NavigationMenuOptions.onOpenChange`, `NavigationMenuConnection.syncControlledValue` | @sectile/terminal/navigation-menu |
| WI-009 | @sectile/terminal | `./range-calendar` | `RangeCalendar declaration owner` | @sectile/terminal/range-calendar |
| WI-009 | @sectile/terminal | `./text` | `TextInput declaration owner`, `toTextEvent declaration owner` | @sectile/terminal/text |
| WI-009 | @sectile/terminal | `./time-field` | `TimeField declaration owner` | @sectile/terminal/time-field |
| WI-009 | @sectile/terminal | `./time-range-field` | `TimeRangeField declaration owner` | @sectile/terminal/time-range-field |
| WI-010 | @sectile/tabular | `./virtual` | `TabularVirtualErrorCode.extent-policy-failed`, `TabularRowSelection declaration closure`, `DataTableVirtualAdapterOptions.crossExtent`, `DataTable linear row crossExtent placeholder`, `TabularLeafRow.contextOnly declaration closure` | @sectile/tabular/virtual |
| WI-010 | @sectile/vue | `./number-field` | `NumberField native-field declaration closure`, `NumberFieldProps.native`, `NumberField exposed props` | @sectile/vue/number-field#NumberField |
| WI-013 | @sectile/terminal | `./checkbox` | `Checkbox controller declaration closure`, `CheckboxConnection`, `CheckboxOptions.onUpdate` | @sectile/terminal/checkbox |
| WI-013 | @sectile/terminal | `./switch` | `Switch controller declaration closure`, `SwitchConnection`, `SwitchOptions.readOnly` | @sectile/terminal/switch |
| WI-013 | @sectile/terminal | `./toggle-button` | `Toggle-button controller declaration closure`, `ToggleButtonConnection`, `ToggleButtonOptions.readOnly` | @sectile/terminal/toggle-button |
| WI-014 | @sectile/core | `./cascade-list` | `Tree declaration closure`, `CascadeListState.path`, `left` | @sectile/core/cascade-list |
| WI-014 | @sectile/core | `./cascade-select` | `Tree declaration closure`, `CascadeSelectEvent`, `createCascadeSelectState`, `tryCreateCascadeSelectState` | @sectile/core/cascade-select |
| WI-014 | @sectile/core | `./menu-button` | `Tree declaration closure`, `tryCreateMenuButtonState`, `applyMenuButtonEvent` | @sectile/core/menu-button |
| WI-014 | @sectile/core | `./menu` | `Tree declaration closure`, `tryCreateMenuState`, `applyMenuEvent`, `MenuEvent` | @sectile/core/menu |
| WI-014 | @sectile/core | `./menubar` | `Tree declaration closure`, `createMenubarState`, `tryCreateMenubarState`, `applyMenubarEvent` | @sectile/core/menubar |
| WI-014 | @sectile/tabular | `./model` | `TabularLimits.maxLiveRequestGenerations`, `TabularLimitErrorCode.live-request-generation-ceiling-exceeded`, `TabularLeafRow.contextOnly declaration closure` | @sectile/tabular/model |
| WI-014 | @sectile/core | `./navigation-menu` | `Tree declaration closure`, `createNavigationMenuState`, `tryCreateNavigationMenuState`, `applyNavigationMenuEvent` | @sectile/core/navigation-menu |
| WI-014 | @sectile/core | `./reorder` | `Grid declaration closure`, `SequenceReorderEvent`, `getSequenceReorderCohort`, `getTreeReorderCohort`, `canMoveTreeReorderNodes`, `stepSequenceReorder`, `stepTreeReorder`, `synchronizeTreeReorderState`, `TreeReorderState`, `TreeReorderCommand`, `invalid-reorder-event`, `invalid-reorder-policy`, `reorder-ids-duplicate` | @sectile/core/reorder |
| WI-014 | @sectile/tabular | `.` | `TabularLimits.maxLiveRequestGenerations`, `TabularLimitErrorCode.live-request-generation-ceiling-exceeded`, `TabularRowSelection declaration closure`, `TabularLeafRow.contextOnly declaration closure` | @sectile/tabular |
| WI-014 | @sectile/core | `.` | `Grid.domain`, `Tree.subtreeIntervalOf`, `TreeSubtreeInterval` | @sectile/core |
| WI-014 | @sectile/tabular | `./source` | `Partial<TabularLimits>.maxLiveRequestGenerations`, `TabularLeafRow.contextOnly declaration closure`, `answers for a page past the end` | @sectile/tabular/source |
| WI-014 | @sectile/core | `./tree` | `Tree.subtreeIntervalOf`, `TreeSubtreeInterval` | @sectile/core/tree |
| WI-014 | @sectile/core | `./tree-view` | `Tree declaration closure`, `applyTreeViewEvent`, `set-expanded`, `reconcileTreeViewState` | @sectile/core/tree-view |
| WI-017 | @sectile/dom | `./tabular` | `Tabular DOM activation declaration closure`, `DataTableSelectionControlOptions`, `DataGridRowSelectionControlOptions`, `DataTreeGridRowSelectionControlOptions` | @sectile/dom/tabular |
| WI-020 | @sectile/terminal | `./node` | `TerminalScreenWriter.render: TerminalFrame declaration closure` | @sectile/terminal/node#createTerminalScreenWriter |
| WI-020 | @sectile/terminal | `./screen` | `RenderTerminalScreenOptions.columns`, `RenderTerminalScreenOptions.rows`, `renderTerminalScreen` | @sectile/terminal/screen#renderTerminalScreen |
| WI-025 | @sectile/vue | `.` | `tabular, temporal, and virtual aggregate declaration closures`, `conditional presence component prop declaration closures`, `DOM popup move lifecycle declaration closure`, `Rating and Stepper root re-exports`, `InteractOutsideEvent`, `InteractOutsideHandler`, `DialogInteractOutsideHandler`, `closeRequest`, `interactOutside`, `usePopoverTriggers`, `useTooltipTriggers`, `PopupRootProps.describedBy null`, `DrawerPresentation`, `DrawerRootProps.presentation`, `data-presentation`, `DialogRootProps anchored options`, `AlertDialogRootProps anchored options`, `DrawerRootProps.anchor`, `CarouselAnnounceHandler`, `TagsInputPasteHandler`, `MenuOpenChangeHandler`, `MenubarOpenChangeHandler`, `NavigationMenuOpenChangeHandler` | @sectile/vue |
| WI-025 | @sectile/vue | `./tabular` | `all runtime and type exports` | Replaced by the checked data-table, data-grid, and data-tree-grid mapping in verification/entrypoint-migrations/WI-025.json. |
| WI-025 | @sectile/dom | `./temporal` | `all runtime and type exports` | Replaced by the complete checked @sectile/dom/temporal/* mapping in verification/entrypoint-migrations/WI-025.json. |
| WI-025 | @sectile/vue | `./temporal` | `all runtime and type exports` | Replaced by the complete checked @sectile/vue/temporal/* mapping in verification/entrypoint-migrations/WI-025.json. |
| WI-025 | @sectile/vue | `./virtual` | `all runtime and type exports` | Replaced by the complete checked core/list/grid/masonry/spatial mapping in verification/entrypoint-migrations/WI-025.json. |
| WI-030 | @sectile/dom | `./grid` | `GridEditMode`, `GridPolicies`, `GridState`, `GridEvent`, `GridConnection.setCellAttributes`, `GridCellAttributes`, `GridCellAttributesOptions.rootDisabled` | @sectile/dom/grid |
| WI-030 | @sectile/dom | `.` | `GridEditMode`, `GridPolicies`, `GridState`, `GridEvent`, `TextConnection.handleEvent`, `FacadeConnection<TextConnection>.send`, `GridConnection.setCellAttributes`, `DOMPopupConnection.prepareMove`, `DOMPopupConnection.completeMove`, `Rating and Stepper root re-exports`, `onInteractOutside`, `InteractOutsideEvent`, `InteractOutsideHandler`, `PopupCloseReason`, `data-swiping`, `data-sectile-drawer-swipe-ignore`, `--sectile-drawer-swipe-movement-x`, `connectAccordion`, `AccordionHighlightChangeDetails`, `AccordionTriggerAttributes`, `AccordionValueChangeDetails`, `AccordionControllerHighlightedValueChangeHandler`, `AccordionControllerValueChangeHandler`, `AccordionOpenChangeHandler`, `ToolbarEffect`, `CarouselAnnounceHandler`, `CarouselScheduleHandler`, `TagsInputPasteHandler`, `createSliderControllerFromRange`, `toSliderEvent`, `toSliderEffect`, `SliderEffect`, `SliderAttributeOptions`, `SliderRangeControllerOptions`, `SliderTransitionDetails`, `toSpinButtonEvent`, `ListboxConnectionActivateHandler`, `ListboxTypeaheadTextValueResolver`, `ListboxTypeaheadNormalizer`, `ListboxTypeaheadClock`, `createCheckboxController`, `createSwitchController`, `createToggleButtonController`, `createDisclosureController` | @sectile/dom |
| WI-030 | @sectile/core | `./grid` | `applyGridEvent`, `createGridState`, `tryCreateGridState`, `GridCommand`, `GridEditMode`, `GridEvent`, `GridPolicies`, `GridState`, `GridStateInput`, `GridUpdate` | @sectile/core/grid-control |
| WI-030 | @sectile/terminal | `./grid` | `GridEditMode`, `GridPolicies`, `GridState`, `GridEvent`, `GridConnection`, `Home and End`, `read-only select` | @sectile/terminal/grid |
| WI-030 | @sectile/terminal | `.` | `GridEditMode`, `GridPolicies`, `GridState`, `GridEvent`, `Rating and Stepper root re-exports`, `AccordionOpenChangeHandler`, `ToolbarEffect`, `CarouselAnnounceHandler`, `CarouselScheduleHandler`, `createSliderController`, `connectSlider`, `toSliderEvent`, `toSliderEffect`, `SliderKeyboardInput`, `toSpinButtonEvent`, `ListboxConnectionActivateHandler`, `ListboxTypeaheadTextValueResolver`, `ListboxTypeaheadNormalizer`, `ListboxTypeaheadClock`, `popup and checked connections` | @sectile/terminal |
| WI-030 | @sectile/core | `./tree-grid` | `GridControl declaration closure`, `Tree declaration closure`, `TreeGridCommand`, `TreeGridPolicies`, `set-expanded`, `createTreeGridModel`, `createTreeGridModelFromRows` | @sectile/core/grid-control |
| WI-031 | @sectile/core | `./meter-group` | `ExactRatio declaration closure` | @sectile/core/meter-group |
| WI-031 | @sectile/core | `./meter` | `ExactRatio declaration closure` | @sectile/core/meter |
| WI-031 | @sectile/core | `./multi-thumb-slider` | `QuantizedRange declaration closure`, `MultiThumbSliderState`, `MultiThumbSliderEvent`, `createMultiThumbSliderState`, `tryCreateMultiThumbSliderState` | @sectile/core/multi-thumb-slider |
| WI-031 | @sectile/core | `./progress` | `ExactRatio declaration closure` | @sectile/core/progress |
| WI-031 | @sectile/core | `./range` | `ExactRatio`, `QuantizedRange`, `maxCount` | @sectile/core/range |
| WI-031 | @sectile/core | `./slider` | `QuantizedRange declaration closure`, `SliderState`, `SliderCommand`, `createSliderState`, `tryCreateSliderState`, `applySliderEvent` | @sectile/core/slider |
| WI-031 | @sectile/core | `./spin-button` | `QuantizedRange declaration closure`, `SpinButtonCommand`, `getSpinButtonStepStart`, `invalid-spin-button-value` | @sectile/core/spin-button |
| WI-031 | @sectile/core | `./window-splitter` | `QuantizedRange declaration closure`, `WindowSplitterState`, `WindowSplitterCommand`, `createWindowSplitterState`, `tryCreateWindowSplitterState`, `applyWindowSplitterEvent` | @sectile/core/window-splitter |
| WI-032 | @sectile/tabular | `./data-grid` | `TabularRowSelection declaration closure`, `TabularLeafRow.contextOnly declaration closure` | @sectile/tabular/data-grid |
| WI-032 | @sectile/tabular | `./data-table` | `rowSelectionContains`, `TabularRowSelection declaration closure`, `TabularLeafRow.contextOnly declaration closure` | @sectile/tabular/data-table |
| WI-032 | @sectile/tabular | `./data-tree-grid` | `TabularRowSelection declaration closure`, `TabularLeafRow.contextOnly declaration closure` | @sectile/tabular/data-tree-grid |
| WI-034 | @sectile/virtual | `./layout` | `VirtualPoint, VirtualSize, VirtualRect, and VirtualInsets declaration closure` | @sectile/virtual/layout |
| WI-034 | @sectile/virtual | `./linear-layout` | `Virtual geometry declaration closure` | @sectile/virtual/linear-layout |
| WI-034 | @sectile/virtual | `./masonry-layout` | `Virtual geometry declaration closure` | @sectile/virtual/masonry-layout |
| WI-034 | @sectile/virtual | `.` | `VirtualPoint, VirtualSize, VirtualRect, and VirtualInsets declaration closure` | @sectile/virtual |
| WI-036 | @sectile/vue | `./alert-dialog` | `middleware`, `autoUpdate`, `positionChange`, `Floating UI-derived props` | @sectile/dom/position |
| WI-036 | @sectile/dom | `./alert-dialog` | `Floating UI declaration closure`, `PositionOptions`, `AlertDialogOptions.disabled` | @sectile/dom/position |
| WI-036 | @sectile/dom | `./cascade-select` | `CascadeSelectOptions positioning options`, `automatic trigger-relative positioning`, `CascadeSelectOptions.manageVisibility`, `CascadeSelectOptions.layerHost`, `CascadeSelectConnection.setItemAttributes` | @sectile/dom/cascade-select |
| WI-036 | @sectile/vue | `./combobox` | `ComboboxRoot positioning props`, `automatic input-relative positioning`, `ComboboxEmpty.forcePresent`, `ComboboxRootProps.renderedItems`, `ComboboxRootProps.defaultInputValue`, `ComboboxItemProps.disabled`, `ComboboxRootExpose.clear`, `search` | @sectile/vue/combobox |
| WI-036 | @sectile/vue | `./dialog` | `middleware`, `autoUpdate`, `positionChange`, `Floating UI-derived props` | @sectile/dom/position |
| WI-036 | @sectile/dom | `./dialog` | `Floating UI declaration closure`, `PositionOptions`, `DialogOptions.disabled` | @sectile/dom/position |
| WI-036 | @sectile/vue | `./drawer` | `middleware`, `autoUpdate`, `positionChange`, `Floating UI-derived props` | @sectile/dom/position |
| WI-036 | @sectile/dom | `./drawer` | `Floating UI declaration closure`, `PositionOptions`, `DrawerOptions.disabled` | @sectile/dom/position |
| WI-036 | @sectile/vue | `./menu-button` | `MenuButtonRoot positioning props`, `automatic trigger-relative positioning` | @sectile/vue/menu-button |
| WI-036 | @sectile/dom | `./menu-button` | `MenuButtonOptions positioning options`, `manual positioning opt-out`, `MenuButtonOptions.typeahead`, `MenuButtonConnection.setItemAttributes`, `MenuButtonConnection.setSubmenuAttributes` | @sectile/dom/menu-button |
| WI-036 | @sectile/vue | `./menu` | `MenuButtonRoot positioning props`, `automatic trigger-relative positioning`, `MenuRoot update:open`, `MenuOpenChangeHandler`, `MenubarOpenChangeHandler`, `NavigationMenuOpenChangeHandler` | @sectile/vue/menu |
| WI-036 | @sectile/vue | `./menubar` | `shared menu declaration closure`, `MenubarRoot update:open`, `MenubarOpenChangeHandler` | @sectile/vue/menubar |
| WI-036 | @sectile/vue | `./navigation-menu` | `shared menu declaration closure`, `NavigationMenuIndicator.forcePresent`, `NavigationMenuRoot update:open`, `NavigationMenuOpenChangeHandler` | @sectile/vue/navigation-menu |
| WI-036 | @sectile/vue | `./popover` | `middleware`, `autoUpdate`, `positionChange`, `Floating UI-derived props`, `PopoverRootProps.position`, `PopoverRootProps.flip`, `PopoverRootProps.shift`, `PopoverRootProps.disabled` | @sectile/dom/position |
| WI-036 | @sectile/dom | `./popover` | `middleware`, `autoUpdate`, `onPositionChange`, `Floating UI type re-exports`, `PopoverOptions.position`, `PositionOptions.flip`, `PositionOptions.shift`, `PopoverOptions.disabled`, `PopupTriggerGroup.syncTiming` | @sectile/dom/position |
| WI-036 | @sectile/vue | `./select` | `middleware`, `autoUpdate`, `positionChange`, `Floating UI-derived props`, `SelectItemIndicator.forcePresent`, `SelectItemProps.disabled`, `SelectRootProps.typeaheadTimeoutMs` | @sectile/dom/position |
| WI-036 | @sectile/dom | `./select` | `middleware`, `autoUpdate`, `onPositionChange`, `Floating UI declaration closure`, `SelectOptions.layerHost`, `SelectOptions.textValue`, `SelectOptions.typeaheadTimeoutMs`, `SelectConnection.setItemAttributes` | @sectile/dom/position |
| WI-036 | @sectile/vue | `./tooltip` | `middleware`, `autoUpdate`, `positionChange`, `Floating UI-derived props`, `TooltipRootProps.position`, `press outside` | @sectile/dom/position |
| WI-036 | @sectile/dom | `./tooltip` | `middleware`, `autoUpdate`, `onPositionChange`, `Floating UI type re-exports`, `TooltipOptions.position`, `press outside`, `PopupTriggerGroup.syncTiming` | @sectile/dom/position |
| WI-037 | @sectile/core | `./color-picker` | `ColorValue is the canonical Rgba8 declaration closure`, `ColorPickerState.area`, `ColorPickerStateInput.area`, `ColorAreaSelection`, `ColorPickerCommand`, `ColorPickerPolicies.allowAlpha`, `getColorAreaValue`, `getColorCoordinates`, `setColorCoordinate` | @sectile/core/color-picker |
| WI-038 | @sectile/form | `./schema` | `StandardSchemaV1 structural declaration` | @sectile/form/schema |
| WI-039 | @sectile/virtual | `./track-grid-layout` | `TrackGridLayoutState.regions readonly array`, `Virtual geometry declaration closure` | @sectile/virtual/track-grid-layout |
| WI-039 | @sectile/virtual | `./partitioned-track-grid-layout` | `PartitionedTrackGridLayoutState.rows and columns readonly arrays`, `Virtual geometry declaration closure` | @sectile/virtual/partitioned-track-grid-layout |
| WI-039 | @sectile/virtual | `./spatial-layout` | `SpatialLayoutState.items readonly array`, `SpatialLayoutInput.domain`, `Virtual geometry declaration closure` | @sectile/virtual/spatial-layout |
| WI-040 | @sectile/vue | `./color-picker` | `ColorPickerRoot allowAlpha`, `ColorPickerRoot modelValue`, `ColorPickerAreaSurface`, `ColorPickerHueSlider`, `ColorPickerAlphaSlider`, `Primitive declaration closure` | @sectile/vue/color-picker |
| WI-040 | @sectile/vue | `./editable` | `EditableInputExpose`, `EditableInput`, `EditableArea`, `Primitive declaration closure` | @sectile/vue/editable |
| WI-040 | @sectile/vue | `./feed` | `Primitive declaration closure`, `FeedRoot requestWindow`, `FeedRequestWindowHandler`, `FeedRootProps.requestGeneration`, `FeedRootProps.defaultHighlightedValue` | @sectile/vue/feed |
| WI-040 | @sectile/vue | `./grid` | `Primitive declaration closure`, `GridCell.disabled`, `GridRoot editStart`, `GridRoot editCommit`, `GridRoot editCancel` | @sectile/vue/grid |
| WI-040 | @sectile/vue | `./host-provider` | `HostProviderProps`, `HostLayerParent`, `HostPopupBinding`, `HostPortal`, `useHostLayer`, `useHostActive` | @sectile/vue/host-provider |
| WI-040 | @sectile/vue | `./meter-group` | `Primitive declaration closure` | @sectile/vue/meter-group |
| WI-040 | @sectile/vue | `./meter` | `Primitive declaration closure` | @sectile/vue/meter |
| WI-040 | @sectile/vue | `./multi-thumb-slider` | `Primitive declaration closure` | @sectile/vue/multi-thumb-slider |
| WI-040 | @sectile/vue | `./pagination` | `Primitive declaration closure`, `PaginationRootSlotProps.range` | @sectile/vue/pagination |
| WI-040 | @sectile/vue | `./pin-input` | `Primitive declaration closure`, `PinInputRoot modelValue`, `PinInputInput inputmode` | @sectile/vue/pin-input |
| WI-040 | @sectile/vue | `./primitive` | `Anchor`, `AnchorProps`, `AnchorSlots`, `AnchorExpose`, `renderPrimitive`, `Primitive`, `PrimitiveElementExpose` | @sectile/vue/primitive |
| WI-040 | @sectile/vue | `./progress` | `Primitive declaration closure` | @sectile/vue/progress |
| WI-040 | @sectile/vue | `./quantity-field` | `Primitive declaration closure`, `QuantityFieldRootSlotProps.setDisplayUnit`, `submitted number`, `QuantityFieldUnitSelect readonly` | @sectile/vue/quantity-field |
| WI-040 | @sectile/vue | `./reorder` | `SequenceReorderRoot`, `TreeReorderRoot`, `TreeReorderExpose`, `TreeReorderDropTarget`, `SequenceReorderHandle`, `TreeReorderHandle` | @sectile/vue/reorder |
| WI-040 | @sectile/vue | `./slider` | `Primitive declaration closure` | @sectile/vue/slider |
| WI-040 | @sectile/vue | `./spin-button` | `SpinButtonTriggerProps`, `Primitive declaration closure` | @sectile/vue/spin-button |
| WI-040 | @sectile/vue | `./switch` | `Primitive declaration closure` | @sectile/vue/switch |
| WI-040 | @sectile/vue | `./tags-input` | `TagsInputRootProps`, `TagsInputRemoveLabelResolver`, `TagsInputRoot paste`, `TagsInputPasteHandler`, `TagsInputClear`, `Primitive declaration closure` | @sectile/vue/tags-input |
| WI-040 | @sectile/vue | `./text` | `TextFieldExpose`, `TextFieldSnapshot`, `TextFieldQuery`, `TextFieldReplacement`, `TextFieldEditResult` | @sectile/vue/text |
| WI-040 | @sectile/vue | `./timer` | `TimerRootProps`, `TimerRoot`, `Primitive declaration closure` | @sectile/vue/timer |
| WI-040 | @sectile/vue | `./toast` | `Primitive declaration closure`, `ToastProvider dismissOnEscape`, `ToastProviderProps.initialToasts`, `ToastProvider update:toasts`, `ToastRoot and ToastClose outside a ToastViewport` | @sectile/vue/toast |
| WI-040 | @sectile/vue | `./toggle-button` | `Primitive declaration closure` | @sectile/vue/toggle-button |
| WI-040 | @sectile/vue | `./toggle-group` | `Primitive declaration closure`, `ToggleGroupRoot`, `ToggleGroupRootProps`, `ToggleGroupItemProps.disabled` | @sectile/vue/toggle-group |
| WI-040 | @sectile/vue | `./toolbar` | `Primitive declaration closure` | @sectile/vue/toolbar |
| WI-040 | @sectile/vue | `./window-splitter` | `Primitive declaration closure` | @sectile/vue/window-splitter |
| WI-046 | @sectile/dom | `./combobox` | `TextInput declaration closure`, `ComboboxConnectionOptions positioning options`, `automatic input-relative positioning`, `ComboboxOptions.manageVisibility`, `ComboboxConnectionOptions.layerHost`, `ComboboxControllerOptions.domain`, `ComboboxControllerOptions.labels`, `ComboboxController.domain`, `ComboboxController.labels`, `ComboboxConnection.domain`, `ComboboxConnection.labels`, `ComboboxConnectionOptions.isItemRendered`, `ComboboxConnectionItemRenderedPredicate`, `ComboboxConnectionOptions.onAccept`, `ComboboxConnectionAcceptHandler`, `ComboboxConnectionOptions.disabled`, `ComboboxConnectionOptions.readOnly`, `ComboboxItemAttributes.disabled`, `ComboboxEffect close-popup` | @sectile/dom/combobox |
| WI-046 | @sectile/dom | `./text` | `TextConnection.handleEvent`, `FacadeConnection<TextConnection>.send`, `remapTextState`, `TextInput composition events`, `TextOptions.onValueChange` | @sectile/dom/text |
| WI-047 | @sectile/form | `./state` | `FormEvent update-field`, `FormFieldInput.valid`, `getFormFieldIDsByIssueSource`, `FormState flat validation and submission fields`, `FormStateInput flat validation and submission fields`, `FormIssue`, `FormFieldState`, `FormEvent submit-failed` | @sectile/form/state |
| WI-047 | @sectile/dom | `./form` | `FormConnection.subscribe`, `FormConnection field mutation surface`, `FormValidationIssue`, `FormSubmitResult`, `FormSubmitErrorMapper`, `FormSubmitFailureResult`, `FormConnection.submitFailed`, `FormAnnounceSummaryHandler`, `FormOptions.manageSummaryVisibility` | @sectile/dom/form |
| WI-047 | @sectile/vue | `./form` | `FormRootSlotProps`, `FormRoot default slot`, `FormSummary default slot`, `FormReset default slot`, `FormSubmit default slot`, `FormSubmitSlotProps.submissionStatus`, `FormFieldSlotProps`, `FormIssueInput`, `FormSubmitResult`, `FormSubmitErrorMapper`, `FormMessage.forcePresent`, `FormSummary.forcePresent` | @sectile/vue/form |
| WI-254 | @sectile/dom | `./feed` | `FeedOptions`, `FeedConnection`, `FeedOptions.onRequestWindow`, `FeedWindow.requestGeneration`, `getFeedRootAttributes`, `FeedRootAttributesOptions.currentAvailable`, `clear-request` | @sectile/dom/feed |
