# Identity Provider Branding

This policy file documents how social authentication controls are governed by GDS consumers. It is the companion document to `THEME_GOVERNANCE.md` and `COMPLIANCE_TOOLKIT.md` for identity surfaces.

## Required rules

- Consumers use `ProviderIdentityButton` and `ProviderIdentityButtonGroup` for social authentication UIs.
- `SocialAuthButtons` is retained as a compatibility façade around the same governed contract.
- Provider IDs in code must be drawn from `compliance.identityProviderBranding.approvedProviders`.
- Provider control props and markup not listed as permitted by policy should be avoided unless the policy is updated and approved.
- Minimum tap target size is enforced through `compliance.identityProviderBranding.minTouchTargetPx`.
- Brand color authority is governed by `compliance.identityProviderBranding.colorAuthority` (default: `provider`).

## Canonical manifest fragment

```json
{
  "compliance": {
    "identityProviderBranding": {
      "approvedProviders": ["google", "apple", "github", "microsoft", "discord", "x", "email"],
      "forbiddenCustomizations": ["leftSection", "rightSection", "variant", "size"],
      "allowedVariants": ["solid", "outline", "neutral"],
      "colorAuthority": "provider",
      "minTouchTargetPx": 44,
      "policyDocument": "IDENTITY_PROVIDER_BRANDING.md"
    }
  }
}
```

## Operational behavior

- If unknown providers are found in `SocialAuthButtons`, `gds-compliance` returns an `identity.provider.unapproved-id` error.
- If forbidden customization props are used, `gds-compliance` returns an `identity.provider.forbidden-customization` error.
- `gds-compliance` emits `identity.provider.custom-controls.warn` at `path:line` of each hand-built provider control: a Mantine `Button`, `UnstyledButton` or `ActionIcon` whose own label, `aria-label` or `label` names a provider (a built-in provider or one in `approvedProviders`), whose child is a brand icon (`IconBrandGoogle`), whose label is an email sign-in ("Sign in with email"), or whose `href`/`onClick` starts a provider sign-in (`/api/auth/<provider>`, `signIn('<provider>')`). A provider word elsewhere in the file, such as an email field or a linked-accounts list, does not trigger it. A translated label such as `{t('linkGoogle')}` is not statically known and is not reported, and neither is a generic label inside a provider-titled card. Move a flagged control to `ProviderIdentityButton`, `ProviderIdentityButtonGroup`, or `SocialAuthButtons` as a shim.

This document should be linked from adopters whose authentication surfaces are externally visible.
