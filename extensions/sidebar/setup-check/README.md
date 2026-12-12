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

1. Run `.github/scripts/bundle-extensions.sh` from the repo root to get
   `bundles/sidebar-setup-check.zip`. CI also publishes it in the `extension-bundles` artifact.
2. In SDP, a shared space admin opens **Settings > Management > External action editor** and uploads the
   zip with **Upload Bundle**. External actions are a technical preview in SDP.
3. Open a work item's details in the Backlog module and open **Setup Check** from the sidebar.

## Develop

```sh
pnpm --dir extensions/sidebar/setup-check test
pnpm --dir extensions/sidebar/setup-check bundle
```

Tests use the SDK's mocked SDP, so they need no tenant.

For help getting Amplifiers running in your own SDP, contact [Merito](https://www.merito.com/?utm_source=github&utm_medium=referral&utm_campaign=merito-sdp-amplifiers-kit&utm_content=setup-check-readme).
