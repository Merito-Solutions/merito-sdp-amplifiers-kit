# Review Acceptance Criteria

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
pnpm --dir extensions/aviator-chip/review-acceptance-criteria test     # or pnpm test from the repo root
```

## Deploy to SDP

`.github/scripts/bundle-extensions.sh` packages this plugin as `bundles/aviator-chip-review-acceptance-criteria.zip`, and CI publishes
it in the `extension-bundles` artifact. A shared space admin deploys it as an SDP external action, which is
a technical preview. OpenText's [external actions documentation](https://admhelp.microfocus.com/valueedge/en/latest/Online/Content/AdminGuide/external-actions-overview.htm) has the current steps.

Want help deploying or tailoring this plugin? [Talk to Merito](https://www.merito.com/book-consultation?interest=opentext&utm_source=github&utm_medium=referral&utm_campaign=merito-sdp-amplifiers-kit&utm_content=plugin-readme).
