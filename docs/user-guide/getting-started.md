# Getting started

## 1. Create a project

Use the project-name field to create a starter project, or choose one of the six templates. Templates include realistic sample data and a first artefact, so you can explore the editor immediately. You can also import a previously exported NorthCharts project JSON file.

## 2. Edit the data

The Data Studio shows your dataset as a table. Rename a column, change cell values, add rows, or remove rows. Numeric columns are parsed as numbers; invalid values are marked and will not silently replace a valid chart preview.

Choose **Import data** to paste spreadsheet cells or upload a CSV/TSV file. The first row is treated as column names. Review the import preview and any warnings before creating the dataset.

## 3. Add and switch artefacts

The left panel contains the artefacts already in your project and the chart library. Choose a type and select **Add chart**. Artefacts can share a dataset but can use different field mappings and styling.

The current catalogue includes pie, donut, bar, lollipop, line, area, radar, funnel, waterfall, treemap, KPI cards, and table artefacts. Some types need more rows or non-negative values; the preview lists the exact issue when a dataset does not meet those requirements.

## 4. Style your result

Use the Properties panel to change chart type, title, category and measure fields, colour palette, legend, and value labels. The preview updates as you edit. Undo and redo are available for edits, chart changes, and data updates.

## 5. Save and create versions

Projects autosave a draft after a short pause. Use **Save** or `Ctrl/Cmd + S` for an immediate save. Name a version before a major change to create a milestone. Restoring a version preserves the previous current draft as `Before restore`.

If another tab changes the same project, NorthCharts reports a revision conflict rather than overwriting either version. Export your current changes as JSON before choosing **Reload latest** if you need to preserve them.

## 6. Export

Export the active artefact as SVG, PNG, or PDF. The PNG export is rendered at 2× resolution; SVG and PDF remain vector-based. Use **CSV** in the Data Studio to export the active dataset, or **JSON** in the toolbar to export the entire project.

## Keyboard shortcuts

- `Ctrl/Cmd + S`: save draft.
- `Ctrl/Cmd + Z`: undo.
- `Ctrl/Cmd + Shift + Z` or `Ctrl/Cmd + Y`: redo.
- `Ctrl/Cmd + K`: focus project search on the dashboard.
