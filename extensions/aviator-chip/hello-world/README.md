# Hello World

An Aviator chip for OpenText Core Software Delivery Platform (SDP), from the Merito SDP Amplifiers Kit. A
chip is a ready-made prompt in OpenText Software Delivery Aviator. This one appears on story details and
asks Aviator to review the story's acceptance criteria. Chips are configuration only, so there's no page
to build.

## Configure

`action-configuration.json` uses the keys OpenText documents for custom Aviator chips:

- `title` is the chip's label and `tooltip` its hover text.
- `entity_type` and `views` choose where the chip appears. `single_entity: true` is recommended.
- `url` names the prompt file in the bundle, [prompts/prompt.txt](prompts/prompt.txt). Edit the prompt
  there. For a short prompt, you can put it in `mode.prompt` (up to 1,500 characters) and remove `url`
  instead; use one or the other, not both.

The tests check the file against these rules with the SDK's `validateAviatorChip`, and check that the
prompt file exists:

```sh
pnpm --dir extensions/aviator-chip/hello-world test     # or pnpm test from the repo root
```

## Deploy to SDP

1. Run `.github/scripts/bundle-extensions.sh` from the repo root. It writes
   `bundles/aviator-chip-hello-world.zip`, which holds `action-configuration.json` and `prompts/`. CI also
   publishes it as the `extension-bundles` artifact.
2. In SDP, a shared space admin opens **Settings > Management > External action editor** and uploads the
   zip with **Upload Bundle**.

External actions are a technical preview in SDP. To hide SDP's built-in chips, a site admin can set
`AVIATOR_DISPLAY_OOTB_CHIPS` to `false`. For help with your own implementation, contact
[Merito](https://www.merito.com/?utm_source=github&utm_medium=referral&utm_campaign=merito-sdp-amplifiers-kit&utm_content=plugin-readme).
