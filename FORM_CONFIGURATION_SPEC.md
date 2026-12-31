# Perry Matilda — Form Configuration Specification

## Supported Field Types (30)
`text`, `textarea`, `email`, `tel`, `number`, `currency`, `date`, `time`, `datetime`, `select`, `searchable_select`, `radio`, `checkbox`, `multiselect`, `address`, `location`, `file`, `multi_file`, `image`, `video`, `product_selector`, `order_selector`, `quantity`, `dimensions`, `measurement`, `color_selector`, `material_selector`, `repeater`, `consent`, `custom`.

## Logical Condition Groups (`AND` / `OR`)
Every field and stage can define:
- `showWhen`: ConditionGroup — visible only when true.
- `hideWhen`: ConditionGroup — hidden when true.
- `requiredWhen`: ConditionGroup — dynamically required when true.
- `disabledWhen`: ConditionGroup — read-only/disabled when true.
- `populateFrom`: string — source field key or context hint (`user.name`, `user.email`, `product.sku`).
- `calculateFrom`: `{ formula: "area_l_x_w" | "sum_repeater_area" | "count_repeater"; sourceFields?: string[]; unit?: string }`.
- `repeatForEach`: string — repeatable source key.

## Configurable Stages (Steps 01–07)
1. `service_details` — Service Details
2. `project_details` — Product / Project Details
3. `files` — Images & Documents
4. `schedule` — Location & Scheduling
5. `contact` — Customer Information
6. `review` — Review & Confirmation
7. `success` — Submission Success

Services include only the stages they need. Hidden fields are excluded from required validation and submission summaries.

## Versioning
Published forms are immutable (`form_versions.status = 'PUBLISHED'`). Submissions store `formVersionId` alongside structured `answers`.
