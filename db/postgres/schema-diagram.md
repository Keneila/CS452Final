# Database diagram

These diagrams match [schema.sql](schema.sql). Each user-data table is backed by one DAO interface in `src/dao/interfaces`.
`text_list` means a PostgreSQL `TEXT[]` column.

## User data

Every row belongs to an account. Deleting an account cascades to everything it owns.

```mermaid
erDiagram
    account ||--o| cycle_profile : "answers sign-up survey"
    account ||--o{ checkin : "logs one per day"
    checkin ||--o{ checkin_symptom : "lists"
    account ||--o{ habit_log : "logs one per day"
    account ||--o{ pain_entry : "logs one per half-hour"
    account ||--o{ pain_peak : "worst of the day (any-day mode)"
    habit_log ||--o{ habit_food : "lists"
    account ||--o{ reminder : "sets"
    account ||--o{ food_group_override : "corrects AI"
    account ||--o{ support_link : "owner (tracks cycle)"
    account ||--o{ support_link : "supporter"
    account }o--o| account : "viewing_id"
    account ||--o{ session : "signed in"

    account {
        text id PK
        text type "cycle or support"
        text username UK "signs in with this"
        text name "display name"
        text password_hash
        text password_salt
        date created_on
        char6 invite_code UK
        text viewing_id FK "whose cycle is shown"
        text[] shared_symptoms "what supporters may see; null = defaults"
        text pain_tracker "period, any, or null = off"
        text[] dismissed_flags "health-check cards closed on Today"
    }
    cycle_profile {
        text account_id PK, FK
        text age_range
        smallint cycle_length "NULL when unsure"
        boolean cycle_unsure
        smallint period_length "NULL when unsure"
        boolean period_unsure
        date last_period_start "prediction anchor"
        text usual_flow
        text usual_pain
        text_list usual_symptoms
        text birth_control
        text life_stage "Pregnant and Menopause pause predictions"
        text_list medications
        text_list diagnoses
        text_list goals
        text goal_other
        boolean calendar_connected
    }
    checkin {
        text account_id PK, FK
        date day PK
        boolean on_period "period starts come from these"
        text flow
        text note
        text_list ai_removed
        text_list picked
        smallint period_start_hour "about when it started; first day only"
    }
    checkin_symptom {
        text account_id PK, FK
        date day PK, FK
        smallint position PK
        text name
        text level "Mild, Moderate, Severe"
        boolean is_mood
    }
    habit_log {
        text account_id PK, FK
        date day PK
        text food_note
        text_list food_groups
        text_list foods_removed
        text_list medications
        text medication_other
        float sleep_hours
        text exercised
        float exercise_hours
        text_list exercise_types
    }
    habit_food {
        text account_id PK, FK
        date day PK, FK
        smallint position PK
        text name
        text_list food_groups
        boolean set_by_user
    }
    pain_entry {
        text account_id PK, FK
        date day PK
        smallint hour PK "0-23"
        smallint minute PK "0 or 30"
        smallint level "0-10"
        text_list took "what they took or tried"
        text pain_reliever "which one, optional"
    }
    pain_peak {
        text account_id PK, FK
        date day PK
        smallint level "0-10"
        text_list took "what they took or tried"
        text pain_reliever "which one, optional"
    }
    reminder {
        text account_id PK, FK
        date day PK
    }
    food_group_override {
        text account_id PK, FK
        text food_name PK "lowercase"
        text_list food_groups
    }
    session {
        text token_hash PK "SHA-256 of the cookie token"
        text account_id FK
        timestamptz created_at
        timestamptz expires_at
    }
    support_link {
        text owner_id PK, FK
        text supporter_id PK, FK
        text relationship "Partner, Parent, Friend..."
        text status "pending, approved, declined"
        date requested_on
        date answered_on
        boolean seen
        text[] shared_symptoms "chosen at approval"
    }
```

## Content (read-only, filled by seed-content.sql)

```mermaid
erDiagram
    source ||--o{ topic : "cited by"
    topic ||--o{ topic_point : "has"
    library_category ||--o{ article : "contains"
    article ||--o{ article_point : "has"
    article ||--o{ article_source : "cites"
    source ||--o{ article_source : "used in"
    topic ||--o{ stage : "feel_topic"
    stage ||--o{ stage_tip : "has"

    source {
        serial id PK
        text name
        text url UK
        text domain
    }
    topic {
        text id PK
        text title
        text intro
        text doctor
        int source_id FK
    }
    topic_point {
        text topic_id PK, FK
        smallint position PK
        text text
    }
    library_category {
        text id PK
        text name
        text description
        smallint position UK
    }
    article {
        text category_id PK, FK
        text id PK
        text title
        text summary
        text overview
        smallint position
    }
    article_point {
        text category_id PK, FK
        text article_id PK, FK
        smallint position PK
        text text
    }
    article_source {
        text category_id PK, FK
        text article_id PK, FK
        smallint position PK
        int source_id FK
    }
    stage {
        text id PK "p1 p2 fol ov early late"
        smallint energy "1 to 5"
        text why
        text feel_topic FK
    }
    stage_tip {
        text stage_id PK, FK
        text tip_key PK "feel, eat, help, supplies..."
        text kind PK "summary, explain_self, explain_supporter"
        text text
    }
    tip_link {
        text tip_key PK
        text path "library path, e.g. basics/products"
        text label
    }
```

## Design notes

- **Composite keys for daily records.** `(account_id, day)` is the key for `checkin` and `habit_log`, so there is at most one of each per person per day. Saving the same day again overwrites it, which is how the app already behaves. Hourly pain adds the time: `(account_id, day, hour, minute)`, with minute 0 or 30, so at most one entry per half-hour. A day's worst pain (`pain_peak`) is keyed by `(account_id, day)`.
- **Child tables for lists that have their own fields.** Logged symptoms have a level and a mood flag, and found foods have groups and a "set by you" flag, so they get their own tables. Plain lists of names (usual symptoms, medications, goals) are `TEXT[]` columns to keep the number of tables down.
- **`support_link` connects two accounts.** Its key is `(owner_id, supporter_id)`, so there is one connection per pair. `relationship` decides what the supporter sees, and `seen` drives the "your request was approved" banner.
- **Sessions store a hash, not the token.** The browser's HttpOnly cookie holds a random token; `session` keeps only its SHA-256, so a copy of the table can't be used to sign in.
- **Predictions are not stored.** They are recalculated from `cycle_profile` plus the `on_period` days in `checkin`. That keeps `CyclePredictor` free to change without migrating data.
- **Tips use one table instead of three.** `stage_tip` holds the short summary, the "Why" text for the person tracking, and the supporter's version, told apart by `kind`.

### Optional changes to consider

- **Look-up tables:** for a more normalized design, replace the `TEXT[]` columns with `symptom`, `medication` and `profile_symptom` style tables. That makes queries like "how many users report cramps" easy, at the cost of more joins and DAO code.
- **`tip_link` integrity:** `tip_link.path` is plain text, so the database can't check it. Splitting it into `category_id` + `article_id` with a foreign key to `article` would let the database catch broken "Read more" links.
