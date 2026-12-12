# Tab Grouper

One click (or Alt+Shift+G): merge windows and group tabs by domain, sorted alphabetically.
Right-click the toolbar icon -> "Ungroup all tabs in this window". Options: merge windows, close
duplicates (off by default), minimum group size, Misc group, colours, collapse, ignored domains.

Permissions: `tabs` (read URLs to group by domain), `tabGroups`, `storage` (options),
`contextMenus` (ungroup item). See PRIVACY.md.

## Store listing

Single purpose: group the browser's tabs by website.
Permission justifications: `tabs` - read each tab's URL to choose its group; `tabGroups` - create and
name groups; `storage` - save the user's options; `contextMenus` - the "Ungroup" toolbar menu item.
Remote code: none. Data use: none collected; host the PRIVACY.md text at a public URL for the form.
Still needed by hand: store screenshots (1280x800), a 440x280 promo tile, a developer account.

Package: `zip -r tab-grouper.zip manifest.json settings.js background.js cluster.js options.js options.html nano.js offscreen.html icons`
