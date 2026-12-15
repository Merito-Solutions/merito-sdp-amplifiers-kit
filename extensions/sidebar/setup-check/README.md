# Setup Check

A sidebar plugin that checks whether an OpenText Core Software Delivery Platform (SDP) tenant is ready for
Merito SDP Amplifiers. Upload it, open it next to a work item, and it shows what works.

| Check | What it proves |
|---|---|
| **Context** | SDP passes the URL tokens: shared space, workspace, selection, SDP URL and the XSRF token. Selecting another item updates the panel without a reload. |
| **Read (GET)** | The plugin can read the selected work item through REST with the user's session. |
| **Write with XSRF (PUT)** | A write with the `XSRF-HEADER` header succeeds, and `octane_refresh_entity` makes SDP show the new name. |
| **Write without XSRF (PUT)** | SDP rejects the same write without the header. It sends the unchanged name, so nothing changes. |
| **Undocumented events** | Sends `octane_select_entity` and `octane_report_error`, whose payloads OpenText doesn't fully document, so you can see whether SDP acts on them. |

Writes happen only when you click **Save with XSRF**, and change only the work item's name to what you
typed. Use a test item.

## Deploy to SDP

`.github/scripts/bundle-extensions.sh` packages this plugin as `bundles/sidebar-setup-check.zip`, and CI publishes
it in the `extension-bundles` artifact. A shared space admin deploys it as an SDP external action, which is
a technical preview. OpenText's [external actions documentation](https://admhelp.microfocus.com/valueedge/en/latest/Online/Content/AdminGuide/external-actions-overview.htm) has the current steps.

## Develop

```sh
pnpm --dir extensions/sidebar/setup-check test
pnpm --dir extensions/sidebar/setup-check bundle
```

Tests use the SDK's mocked SDP, so they need no tenant.

For help getting Amplifiers running in your own SDP, contact [Merito](https://www.merito.com/?utm_source=github&utm_medium=referral&utm_campaign=merito-sdp-amplifiers-kit&utm_content=setup-check-readme).
